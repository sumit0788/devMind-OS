import { SimulationAction } from './changeSimulator.js';
import { ImpactAnalysisResult } from './impactAnalyzer.js';

export interface RiskEvaluation {
  riskScore: number;
  complexity: 'Low' | 'Medium' | 'High' | 'Critical';
  breakingChangesCount: number;
  estimatedRefactoringHours: number;
  estimatedFilesChanged: number;
}

export class RiskEngine {
  static evaluateRisk(action: SimulationAction, impact: ImpactAnalysisResult): RiskEvaluation {
    let baseScore = 30;
    let multiplier = 1;

    switch (action) {
      case 'DELETE_FILE':
      case 'DELETE_API':
        baseScore = 65;
        multiplier = 1.5;
        break;
      case 'UPGRADE_REACT':
      case 'UPGRADE_EXPRESS':
        baseScore = 50;
        multiplier = 1.2;
        break;
      case 'RENAME_FILE':
      case 'RENAME_FUNCTION':
        baseScore = 25;
        multiplier = 0.8;
        break;
      default:
        baseScore = 40;
        multiplier = 1.0;
    }

    const filesCount = impact.affectedFiles.length || 1;
    const riskScore = Math.min(99, Math.round((baseScore + filesCount * 4) * multiplier));

    let complexity: RiskEvaluation['complexity'] = 'Low';
    if (riskScore > 80) complexity = 'Critical';
    else if (riskScore > 60) complexity = 'High';
    else if (riskScore > 40) complexity = 'Medium';

    const breakingChangesCount = Math.max(1, Math.round(filesCount * 0.8));
    const estimatedRefactoringHours = Math.round((filesCount * 0.75 + 1) * 10) / 10;

    return {
      riskScore,
      complexity,
      breakingChangesCount,
      estimatedRefactoringHours,
      estimatedFilesChanged: filesCount,
    };
  }
}
