import { ImpactAnalysisResult } from './impactAnalyzer.js';
import { DeterministicRiskScore } from './riskEngine.js';
import { DigitalTwinRecommendation } from './recommendationEngine.js';
import { TimelinePhase } from './timelineEngine.js';

export interface DigitalTwinFullReport {
  title: string;
  target: string;
  action: string;
  impact: ImpactAnalysisResult;
  risk: DeterministicRiskScore;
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
    risk: DeterministicRiskScore,
    recommendations: DigitalTwinRecommendation,
    timeline: TimelinePhase[]
  ): DigitalTwinFullReport {
    const title = `Software Digital Twin Simulation Report: ${action} on ${target}`;

    const markdownReport = `# ${title}
*Generated at: ${new Date().toISOString()}*

## Executive Risk Summary
- **Risk Score**: ${risk.score} / 100 (${risk.category} Risk)
- **Final Verdict**: ${risk.finalVerdict}
- **Affected Files Count**: ${impact.blastRadius.affectedFilesCount}
- **Affected APIs Count**: ${impact.blastRadius.affectedApisCount}

## Impacted Artifacts
- **Direct Dependencies**: ${impact.blastRadius.directImpactFiles.length}
- **Indirect Dependencies**: ${impact.blastRadius.indirectImpactFiles.length}
- **Affected Files**:
${impact.blastRadius.directImpactFiles.concat(impact.blastRadius.indirectImpactFiles).map((f) => `  - \`${f}\``).join('\n')}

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
