import { SecurityScanner, SecurityReport } from '../security/securityScanner.js';
import { CodeQualityEngine, CodeQualityReport } from '../quality/codeQualityEngine.js';
import { PerfAnalyzer, PerformanceReport } from '../performance/perfAnalyzer.js';
import { DevOpsValidator, DevOpsValidationReport } from '../devops/devopsValidator.js';
import { RepoSummarizer, RepositorySummaryResult } from '../../intelligence/summary/repoSummarizer.js';

export interface ConsolidatedEnterpriseAudit {
  overallHealthScore: number;
  security: SecurityReport;
  codeQuality: CodeQualityReport;
  performance: PerformanceReport;
  devOps: DevOpsValidationReport;
  summary: RepositorySummaryResult;
  timestamp: string;
}

export class EnterpriseAudit {
  static generateConsolidatedAudit(targetDir = process.cwd()): ConsolidatedEnterpriseAudit {
    const security = SecurityScanner.scan(targetDir);
    const codeQuality = CodeQualityEngine.analyze(targetDir);
    const performance = PerfAnalyzer.analyze(targetDir);
    const devOps = DevOpsValidator.validate(targetDir);
    const summary = RepoSummarizer.summarize(targetDir);

    const overallHealthScore = Math.round(
      (security.score * 0.3 + codeQuality.maintainabilityScore * 0.25 + performance.performanceScore * 0.25 + devOps.deploymentReadinessScore * 0.2)
    );

    return {
      overallHealthScore,
      security,
      codeQuality,
      performance,
      devOps,
      summary,
      timestamp: new Date().toISOString(),
    };
  }
}
