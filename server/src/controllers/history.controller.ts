import { Request, Response } from 'express';
import { prisma } from '../config/database.js';
import { forgetOpenProject, setOpenProject } from '../services/activeProject.js';
import { overviewOf } from '../services/overviewService.js';
import { RepositoryAnalysisPayload, toPublicAnalysis } from '../services/repositoryAnalysis.js';
import { ApiError } from '../middleware/error.middleware.js';

/** What a list needs. The analysis itself can be several MB. */
const LISTED = {
  id: true, repoName: true, owner: true, fullName: true, repoUrl: true, defaultBranch: true, provider: true, healthGrade: true,
  maintainabilityScore: true, totalFiles: true, totalLoc: true, primaryLanguage: true, framework: true, techStack: true, scannedAt: true,
};

export class HistoryController {
  /** The signed-in person's own scans. Nobody signed in means there is no history to show. */
  static async getHistory(req: Request, res: Response): Promise<Response> {
    try {
      if (!req.user) return res.json({ success: true, data: [] });

      const history = await prisma.repositoryHistory.findMany({
        where: { userId: req.user.id },
        orderBy: { scannedAt: 'desc' },
        select: LISTED,
      });
      return res.json({ success: true, data: history });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  static async selectHistoryItem(req: Request, res: Response): Promise<Response> {
    try {
      const historyItem = await prisma.repositoryHistory.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
      });

      if (!historyItem) {
        return res.status(404).json({ success: false, error: 'History record not found' });
      }

      const analysis = historyItem.analysisData as unknown as RepositoryAnalysisPayload;
      setOpenProject(req.user!.id, historyItem.id, analysis);

      return res.json({ success: true, data: { ...toPublicAnalysis(analysis), historyId: historyItem.id } });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  static async deleteHistoryItem(req: Request, res: Response): Promise<Response> {
    try {
      const { count } = await prisma.repositoryHistory.deleteMany({
        where: { id: req.params.id, userId: req.user!.id },
      });
      if (count === 0) {
        return res.status(404).json({ success: false, error: 'History record not found' });
      }
      forgetOpenProject(req.user!.id, req.params.id);
      return res.json({ success: true, message: 'History record deleted' });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err.message });
    }
  }

  static async compareRepositories(req: Request, res: Response): Promise<Response> {
    try {
      const { repoIdA, repoIdB } = req.body;
      const historyA = await prisma.repositoryHistory.findFirst({ where: { id: repoIdA, userId: req.user!.id } });
      const historyB = await prisma.repositoryHistory.findFirst({ where: { id: repoIdB, userId: req.user!.id } });

      if (!historyA || !historyB) {
        return res.status(404).json({ success: false, error: 'One or both repository history snapshots not found' });
      }

      // Both scores have to come from the same formula, so older projects get the current report first.
      const describe = async (row: typeof historyA) => {
        const analysis = row.analysisData as unknown as RepositoryAnalysisPayload;
        const { health } = await overviewOf({ historyId: row.id, analysis });
        return {
          id: row.id,
          fullName: row.fullName,
          maintainabilityScore: health.score,
          healthGrade: health.grade,
          checks: health.checks,
          totalFiles: row.totalFiles,
          totalLoc: row.totalLoc,
          primaryLanguage: row.primaryLanguage,
          scannedAt: row.scannedAt,
        };
      };
      const [repoA, repoB] = [await describe(historyA), await describe(historyB)];
      const comparable = repoA.maintainabilityScore !== null && repoB.maintainabilityScore !== null;
      const scoreDelta = comparable ? repoB.maintainabilityScore! - repoA.maintainabilityScore! : null;
      const [better, other] = (scoreDelta ?? 0) >= 0 ? [repoB, repoA] : [repoA, repoB];
      const reasons = comparable
        ? better.checks.filter((check, index) => check.status !== 'none' && other.checks[index].status !== 'none' && check.points > other.checks[index].points).sort((a, b) => b.points - a.points).map((check) => check.label.toLowerCase())
        : [];
      const verdict = !comparable
        ? 'At least one of these projects has no code that can be scored.'
        : scoreDelta === 0
        ? 'Both projects have the same health score.'
        : `${better.fullName} scores ${Math.abs(scoreDelta!)} points higher than ${other.fullName}. It does better on: ${reasons.join(', ')}.`;

      return res.json({
        success: true,
        data: {
          repoA,
          repoB,
          comparison: {
            scoreDelta,
            locDelta: historyB.totalLoc - historyA.totalLoc,
            fileCountDelta: historyB.totalFiles - historyA.totalFiles,
            verdict,
          },
        },
      });
    } catch (err: any) {
      return res.status(err instanceof ApiError ? err.statusCode : 500).json({ success: false, error: err.message });
    }
  }
}
