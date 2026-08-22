import { Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { GithubIngestionService } from '../services/githubIngestionService.js';

export class HistoryController {
  static async getHistory(req: Request, meUser?: any): Promise<Response> {
    try {
      const user = (req as any).user || meUser;
      let dbUser = null;
      if (user?.id) {
        dbUser = await prisma.user.findUnique({ where: { id: user.id } }).catch(() => null);
      }
      if (!dbUser) {
        dbUser = await prisma.user.findFirst().catch(() => null);
      }

      if (!dbUser) {
        return (req as any).res?.json ? (req as any).res.json({ success: true, data: [] }) : Response as any;
      }

      const history = await prisma.repositoryHistory.findMany({
        where: { userId: dbUser.id },
        orderBy: { scannedAt: 'desc' },
      });

      return (req as any).res?.json ? (req as any).res.json({ success: true, data: history }) : Response as any;
    } catch (err: any) {
      return (req as any).res?.status(500).json({ success: false, error: err.message });
    }
  }

  static async selectHistoryItem(req: Request, res: Response): Promise<Response> {
    try {
      const { id } = req.params;
      const historyItem = await prisma.repositoryHistory.findUnique({
        where: { id },
      });

      if (!historyItem) {
        return res.status(404).json({ success: false, error: 'History record not found' });
      }

      const analysisPayload = historyItem.analysisData;
      GithubIngestionService.setActiveRepositoryAnalysis(analysisPayload as any);

      return res.json({ success: true, data: analysisPayload });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  static async deleteHistoryItem(req: Request, res: Response): Promise<Response> {
    try {
      const { id } = req.params;
      await prisma.repositoryHistory.delete({
        where: { id },
      });
      return res.json({ success: true, message: 'History record deleted' });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  static async compareRepositories(req: Request, res: Response): Promise<Response> {
    try {
      const { repoIdA, repoIdB } = req.body;
      const historyA = await prisma.repositoryHistory.findUnique({ where: { id: repoIdA } });
      const historyB = await prisma.repositoryHistory.findUnique({ where: { id: repoIdB } });

      if (!historyA || !historyB) {
        return res.status(404).json({ success: false, error: 'One or both repository history snapshots not found' });
      }

      const dataA: any = historyA.analysisData;
      const dataB: any = historyB.analysisData;

      const scoreDelta = dataB.maintainabilityScore - dataA.maintainabilityScore;
      let verdict = `${historyB.fullName} maintains a similar architectural profile to ${historyA.fullName}.`;
      if (scoreDelta > 0) {
        verdict = `${historyB.fullName} shows superior maintainability (+${scoreDelta} pts higher than ${historyA.fullName}) with lower cyclomatic complexity.`;
      } else if (scoreDelta < 0) {
        verdict = `${historyA.fullName} exhibits cleaner modularity (+${Math.abs(scoreDelta)} pts higher maintainability than ${historyB.fullName}).`;
      }

      return res.json({
        success: true,
        data: {
          repoA: {
            id: historyA.id,
            fullName: historyA.fullName,
            maintainabilityScore: historyA.maintainabilityScore,
            healthGrade: historyA.healthGrade,
            totalFiles: historyA.totalFiles,
            totalLoc: historyA.totalLoc,
            primaryLanguage: historyA.primaryLanguage,
            scannedAt: historyA.scannedAt,
          },
          repoB: {
            id: historyB.id,
            fullName: historyB.fullName,
            maintainabilityScore: historyB.maintainabilityScore,
            healthGrade: historyB.healthGrade,
            totalFiles: historyB.totalFiles,
            totalLoc: historyB.totalLoc,
            primaryLanguage: historyB.primaryLanguage,
            scannedAt: historyB.scannedAt,
          },
          comparison: {
            scoreDelta,
            locDelta: historyB.totalLoc - historyA.totalLoc,
            fileCountDelta: historyB.totalFiles - historyA.totalFiles,
            verdict,
          },
        },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }
}
