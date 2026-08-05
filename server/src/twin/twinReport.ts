import { ImpactAnalysisResult } from './impactAnalyzer.js';
import { RiskEvaluation } from './riskEngine.js';
import { DigitalTwinRecommendation } from './recommendationEngine.js';
import { TimelinePhase } from './timelineEngine.js';

export interface DigitalTwinFullReport {
  title: string;
  target: string;
  action: string;
  impact: ImpactAnalysisResult;
  risk: RiskEvaluation;
  recommendations: DigitalTwinRecommendation;
  timeline: TimelinePhase[];
  markdownReport: string;
  timestamp: string;
}

export class TwinReportGenerator {
  static generateReport(
    target: string,
    action: string,
    impact: ImpactAnalysisResult,
    risk: RiskEvaluation,
    recommendations: DigitalTwinRecommendation,
    timeline: TimelinePhase[]
  ): DigitalTwinFullReport {
    const title = `Software Digital Twin Simulation Report: ${action} on ${target}`;

    const markdownReport = `# ${title}
*Generated at: ${new Date().toISOString()}*

## Executive Risk Summary
- **Risk Score**: ${risk.riskScore} / 100 (${risk.complexity} Risk)
- **Breaking Changes Count**: ${risk.breakingChangesCount}
- **Estimated Refactoring Hours**: ${risk.estimatedRefactoringHours} hrs
- **Affected Files**: ${risk.estimatedFilesChanged}

## Impacted Artifacts
- **Direct Dependencies**: ${impact.directDependenciesCount}
- **Indirect Dependencies**: ${impact.indirectDependenciesCount}
- **Affected Files**:
${impact.affectedFiles.map((f) => `  - \`${f}\``).join('\n')}

## Migration Steps
${recommendations.migrationPlan.map((m) => `${m.step}. **${m.title}**: ${m.instruction}`).join('\n')}

## Rollback Plan
${recommendations.rollbackPlan.map((r) => `${r.step}. **${r.title}**: ${r.instruction}`).join('\n')}
`;

    return {
      title,
      target,
      action,
      impact,
      risk,
      recommendations,
      timeline,
      markdownReport,
      timestamp: new Date().toISOString(),
    };
  }
}
