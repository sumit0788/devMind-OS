import { Request, Response, NextFunction } from 'express';
import { SecurityScanner } from '../enterprise/security/securityScanner.js';
import { CodeQualityEngine } from '../enterprise/quality/codeQualityEngine.js';
import { PerfAnalyzer } from '../enterprise/performance/perfAnalyzer.js';
import { DevOpsValidator } from '../enterprise/devops/devopsValidator.js';
import { LiveMonitor } from '../enterprise/monitoring/liveMonitor.js';
import { RefactorEngine } from '../enterprise/refactoring/refactorEngine.js';
import { EnterpriseAudit } from '../enterprise/audit/enterpriseAudit.js';

export class EnterpriseController {
  static async getSecurityReport(_req: Request, res: Response, next: NextFunction) {
    try {
      const report = SecurityScanner.scan(process.cwd());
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
      const report = CodeQualityEngine.analyze(process.cwd());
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
      const report = PerfAnalyzer.analyze(process.cwd());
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
      const report = DevOpsValidator.validate(process.cwd());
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
      const suggestions = RefactorEngine.suggest(process.cwd());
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
      const audit = EnterpriseAudit.generateConsolidatedAudit(process.cwd());
      res.status(200).json({
        success: true,
        data: audit,
      });
    } catch (error) {
      next(error);
    }
  }
}
