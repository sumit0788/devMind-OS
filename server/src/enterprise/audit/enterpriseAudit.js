import { SecurityScanner } from '../security/securityScanner.js';
import { CodeQualityEngine } from '../quality/codeQualityEngine.js';
import { PerfAnalyzer } from '../performance/perfAnalyzer.js';
import { DevOpsValidator } from '../devops/devopsValidator.js';
import { RepoSummarizer } from '../../intelligence/summary/repoSummarizer.js';

export class EnterpriseAudit {
  static generateConsolidatedAudit(targetDir = process.cwd()) {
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
