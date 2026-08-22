import { Request, Response, NextFunction } from 'express';
import { SecurityScanner } from '../enterprise/security/securityScanner.js';
import { CodeQualityEngine } from '../enterprise/quality/codeQualityEngine.js';
import { PerfAnalyzer } from '../enterprise/performance/perfAnalyzer.js';
import { DevOpsValidator } from '../enterprise/devops/devopsValidator.js';
import { LiveMonitor } from '../enterprise/monitoring/liveMonitor.js';
import { RefactorEngine } from '../enterprise/refactoring/refactorEngine.js';
import { EnterpriseAudit } from '../enterprise/audit/enterpriseAudit.js';
import { GithubIngestionService } from '../services/githubIngestionService.js';
import path from 'path';
import fs from 'fs';

export class EnterpriseController {
  private static getActiveRepoPath(): string {
    const active = GithubIngestionService.getActiveAnalysis();
    if (active && active.repositoryId) {
      const scratchDir = path.resolve(process.cwd(), 'scratch', 'repos', active.repositoryId);
      if (fs.existsSync(scratchDir)) {
        return scratchDir;
      }
    }
    return process.cwd();
  }

  static async getSecurityReport(_req: Request, res: Response, next: NextFunction) {
    try {
      const targetDir = EnterpriseController.getActiveRepoPath();
      const report = SecurityScanner.scan(targetDir);
      res.status(200).json({
        success: true,
        data: report,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getQualityReport(_req: Request, res: Response, next: NextFunction) {
    try {
      const targetDir = EnterpriseController.getActiveRepoPath();
      const report = CodeQualityEngine.analyze(targetDir);
      res.status(200).json({
        success: true,
        data: report,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getPerformanceReport(_req: Request, res: Response, next: NextFunction) {
    try {
      const targetDir = EnterpriseController.getActiveRepoPath();
      const report = PerfAnalyzer.analyze(targetDir);
      res.status(200).json({
        success: true,
        data: report,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getDevOpsReport(_req: Request, res: Response, next: NextFunction) {
    try {
      const targetDir = EnterpriseController.getActiveRepoPath();
      const report = DevOpsValidator.validate(targetDir);
      res.status(200).json({
        success: true,
        data: report,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getMonitoringStatus(_req: Request, res: Response, next: NextFunction) {
    try {
      const status = await LiveMonitor.getStatus();
      res.status(200).json({
        success: true,
        data: status,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getRefactorSuggestions(_req: Request, res: Response, next: NextFunction) {
    try {
      const targetDir = EnterpriseController.getActiveRepoPath();
      const suggestions = RefactorEngine.suggest(targetDir);
      res.status(200).json({
        success: true,
        data: suggestions,
      });
    } catch (error) {
      next(error);
    }
  }

  static async getConsolidatedAudit(_req: Request, res: Response, next: NextFunction) {
    try {
      const targetDir = EnterpriseController.getActiveRepoPath();
      const audit = EnterpriseAudit.generateConsolidatedAudit(targetDir);
      res.status(200).json({
        success: true,
        data: audit,
      });
    } catch (error) {
      next(error);
    }
  }
}
