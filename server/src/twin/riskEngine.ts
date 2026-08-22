import { ImpactAnalysisResult } from './impactAnalyzer.js';

export interface EvidenceFactor {
  label: string;
  points: number;
  measuredDetail: string;
  source: string;
}

export interface DeterministicRiskScore {
  score: number;
  category: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  impactSummary: {
    directCallersCount: number;
    transitiveDependentsCount: number;
    apiRoutesAffectedCount: number;
    testsAffectedCount: number;
    securityPathsAffectedCount: number;
    totalFilesAffected: number;
    maxDepth: number;
  };
  breakdown: {
    directCallersPoints: number;
    transitiveDependentsPoints: number;
    apiExposurePoints: number;
    testCoverageGapPoints: number;
    complexityPoints: number;
    securitySensitivityPoints: number;
  };
  factors: EvidenceFactor[];
  finalVerdict: 'APPROVE' | 'NEEDS REVIEW' | 'REQUEST CHANGES';
  testingRequirements: string[];
}

export class RiskEngine {
  static evaluateImpact(impact: ImpactAnalysisResult): DeterministicRiskScore {
    const { blastRadius, target } = impact;

    const directCallersCount = blastRadius.directImpactFiles.length;
    const transitiveDependentsCount = blastRadius.indirectImpactFiles.length;
    const apiRoutesAffectedCount = blastRadius.affectedApisCount;
    const testsAffectedCount = blastRadius.affectedTestsCount || 0;
    
    // Check if target or any dependents are security sensitive
    const isSecuritySensitive = 
      target.path.includes('auth') || 
      target.path.includes('middleware') || 
      target.path.includes('token') ||
      target.path.includes('key') ||
      target.path.includes('crypto') ||
      blastRadius.directImpactFiles.some((f) => f.includes('auth') || f.includes('middleware'));

    const securityPathsAffectedCount = isSecuritySensitive ? 1 : 0;

    // Calculate transparent evidence points
    const directCallersPoints = Math.min(25, directCallersCount * 5);
    const transitiveDependentsPoints = Math.min(20, transitiveDependentsCount * 3);
    const apiExposurePoints = Math.min(20, apiRoutesAffectedCount * 6);
    const testCoverageGapPoints = testsAffectedCount === 0 ? 15 : Math.max(0, 15 - testsAffectedCount * 4);
    const complexityPoints = Math.min(10, Math.round(target.complexity * 1.5));
    const securitySensitivityPoints = isSecuritySensitive ? 10 : 0;

    const rawScore = 
      directCallersPoints + 
      transitiveDependentsPoints + 
      apiExposurePoints + 
      testCoverageGapPoints + 
      complexityPoints + 
      securitySensitivityPoints;

    const score = Math.max(10, Math.min(100, rawScore));

    let category: DeterministicRiskScore['category'] = 'LOW';
    let finalVerdict: DeterministicRiskScore['finalVerdict'] = 'APPROVE';

    if (score >= 80) {
      category = 'CRITICAL';
      finalVerdict = 'REQUEST CHANGES';
    } else if (score >= 60) {
      category = 'HIGH';
      finalVerdict = 'REQUEST CHANGES';
    } else if (score >= 30) {
      category = 'MEDIUM';
      finalVerdict = 'NEEDS REVIEW';
    } else {
      category = 'LOW';
      finalVerdict = 'APPROVE';
    }

    const factors: EvidenceFactor[] = [
      {
        label: 'Direct Dependents',
        points: directCallersPoints,
        measuredDetail: `${directCallersCount} direct import callers`,
        source: 'AST Import Analysis',
      },
      {
        label: 'Transitive Dependents',
        points: transitiveDependentsPoints,
        measuredDetail: `${transitiveDependentsCount} multi-hop downstream callers`,
        source: 'BFS Graph Traversal',
      },
      {
        label: 'API Exposure',
        points: apiExposurePoints,
        measuredDetail: `${apiRoutesAffectedCount} affected REST route handlers`,
        source: 'Controller Route Scanner',
      },
      {
        label: 'Test Coverage Gap',
        points: testCoverageGapPoints,
        measuredDetail: testsAffectedCount > 0 ? `${testsAffectedCount} test suites detected` : 'No related unit/integration tests found',
        source: 'Test File Audit',
      },
      {
        label: 'Cyclomatic Complexity',
        points: complexityPoints,
        measuredDetail: `Complexity Score ${target.complexity}`,
        source: 'Babel AST Parser',
      },
    ];

    if (isSecuritySensitive) {
      factors.push({
        label: 'Security Sensitivity',
        points: 10,
        measuredDetail: 'Target crosses authentication/security middleware boundaries',
        source: 'Static Security Auditor',
      });
    }

    const testingRequirements: string[] = [];
    if (apiRoutesAffectedCount > 0) {
      testingRequirements.push(`Run integration regression tests across ${apiRoutesAffectedCount} affected API endpoint(s).`);
    }
    if (blastRadius.affectedFilesCount > 3) {
      testingRequirements.push(`Verify unit test coverage for ${blastRadius.affectedFilesCount} downstream dependent files.`);
    }
    if (isSecuritySensitive) {
      testingRequirements.push(`Execute security audit and token validation verification suite.`);
    }
    if (testingRequirements.length === 0) {
      testingRequirements.push(`Run standard smoke tests for modified module.`);
    }

    return {
      score,
      category,
      impactSummary: {
        directCallersCount,
        transitiveDependentsCount,
        apiRoutesAffectedCount,
        testsAffectedCount,
        securityPathsAffectedCount,
        totalFilesAffected: blastRadius.affectedFilesCount,
        maxDepth: blastRadius.maxDependencyDepth,
      },
      breakdown: {
        directCallersPoints,
        transitiveDependentsPoints,
        apiExposurePoints,
        testCoverageGapPoints,
        complexityPoints,
        securitySensitivityPoints,
      },
      factors,
      finalVerdict,
      testingRequirements,
    };
  }
}
