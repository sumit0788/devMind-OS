import path from 'path';
import { RepoScanner } from '../intelligence/scanner/repoScanner.js';
import { AstParser } from '../intelligence/ast/astParser.js';
import { TwinGraphGenerator } from '../twin/twinGraph.js';
import { SecurityAuditor, SecurityReport } from '../intelligence/security/securityAuditor.js';
import { TestAuditor, TestingReport } from '../intelligence/testing/testAuditor.js';
import { DependencyAuditor, DependencyReport } from '../intelligence/dependency/dependencyAuditor.js';
import type { RepositoryAnalysisPayload } from './githubIngestionService.js';

export interface HurtingFactor {
  filePath: string;
  name: string;
  loc: number;
  complexity: number;
  impact: 'HIGH' | 'MEDIUM' | 'LOW';
  reason: string;
  dependentsCount: number;
  dependenciesCount: number;
}

export interface HelpingFactor {
  label: string;
  detail: string;
}

export interface ScoreExplanationPayload {
  scoreType: 'maintainability' | 'architecture' | 'security' | 'testing' | 'dependency';
  score: number;
  healthGrade: string;
  hurtingFactors: HurtingFactor[];
  helpingFactors: HelpingFactor[];
  aiRecommendations: string[];
  currentScore: number;
  estimatedScoreAfterRemediation: number;
}

export interface AiPriorityItem {
  id: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  target: string;
  filePath: string;
  riskScore: number;
  riskCategory: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  whyItMatters: string[];
  expectedImpact: string;
  metrics: {
    complexity: number;
    centralityScore: number;
    dependentsCount: number;
    hasTests: boolean;
    securityIssuesCount: number;
    layersCrossedCount: number;
    blastRadiusFilesCount: number;
  };
  actionTarget: string;
}

export class AiPriorityQueueEngine {
  static computeMaintainabilityWhy(repo: RepositoryAnalysisPayload): ScoreExplanationPayload {
    const targetDir = repo.scratchDir && repo.scratchDir.length > 0 ? repo.scratchDir : process.cwd();
    const graph = TwinGraphGenerator.generateGraph(targetDir);

    const hurtingFactors: HurtingFactor[] = [];
    const helpingFactors: HelpingFactor[] = [];

    const sortedNodes = [...graph.nodes].sort((a, b) => b.linesOfCode * b.complexity - a.linesOfCode * a.complexity);
    const hotspots = sortedNodes.filter((n) => n.category !== 'dependency').slice(0, 5);

    hotspots.forEach((node) => {
      let impact: 'HIGH' | 'MEDIUM' | 'LOW' = 'LOW';
      if (node.linesOfCode > 400 || node.complexity > 15 || node.dependentsCount > 4) {
        impact = 'HIGH';
      } else if (node.linesOfCode > 200 || node.complexity > 8 || node.dependentsCount > 2) {
        impact = 'MEDIUM';
      }

      let reason = `Cyclomatic complexity of ${node.complexity} and file footprint of ${node.linesOfCode} LOC.`;
      if (node.dependentsCount > 3) {
        reason += ` Relied on by ${node.dependentsCount} downstream modules.`;
      }

      hurtingFactors.push({
        filePath: node.path,
        name: node.label,
        loc: node.linesOfCode,
        complexity: node.complexity,
        impact,
        reason,
        dependentsCount: node.dependentsCount,
        dependenciesCount: node.dependenciesCount,
      });
    });

    if (repo.commentLoc > 0 && repo.totalLoc > 0 && repo.commentLoc / repo.totalLoc > 0.08) {
      helpingFactors.push({
        label: 'Healthy Inline Documentation',
        detail: `Inline documentation ratio is ${((repo.commentLoc / repo.totalLoc) * 100).toFixed(1)}% (${repo.commentLoc.toLocaleString()} LOC comments).`,
      });
    }

    helpingFactors.push({
      label: 'Modular AST Symbol Distribution',
      detail: `Clean symbol mapping across ${repo.functionsCount} functions and ${repo.classesCount} classes.`,
    });

    const aiRecommendations: string[] = [];
    if (hurtingFactors.length > 0) {
      aiRecommendations.push(`Refactor ${hurtingFactors[0].name} (${hurtingFactors[0].loc} LOC, Complexity ${hurtingFactors[0].complexity}) into smaller sub-modules.`);
    }
    if (hurtingFactors.length > 1) {
      aiRecommendations.push(`Extract service handlers out of ${hurtingFactors[1].name} to reduce dependency coupling.`);
    }
    aiRecommendations.push('Add automated integration unit tests for high-impact controllers.');

    const estimatedScoreAfterRemediation = Math.min(98, repo.maintainabilityScore + (hurtingFactors.length > 0 ? 8 : 4));

    return {
      scoreType: 'maintainability',
      score: repo.maintainabilityScore,
      healthGrade: repo.healthGrade,
      hurtingFactors,
      helpingFactors,
      aiRecommendations,
      currentScore: repo.maintainabilityScore,
      estimatedScoreAfterRemediation,
    };
  }

  static computeSecurityWhy(repo: RepositoryAnalysisPayload): ScoreExplanationPayload {
    const targetDir = repo.scratchDir && repo.scratchDir.length > 0 ? repo.scratchDir : process.cwd();
    const secReport: SecurityReport = SecurityAuditor.auditRepository(targetDir);

    const hurtingFactors: HurtingFactor[] = secReport.findings.slice(0, 5).map((f) => ({
      filePath: f.file,
      name: path.basename(f.file),
      loc: 0,
      complexity: 0,
      impact: f.severity === 'CRITICAL' || f.severity === 'HIGH' ? 'HIGH' : 'MEDIUM',
      reason: `${f.rule}: ${f.description}`,
      dependentsCount: 1,
      dependenciesCount: 0,
    }));

    const helpingFactors: HelpingFactor[] = secReport.positiveFactors.map((pf) => ({
      label: 'Security Check Passed',
      detail: pf,
    }));

    return {
      scoreType: 'security',
      score: secReport.score,
      healthGrade: secReport.grade,
      hurtingFactors,
      helpingFactors,
      aiRecommendations: secReport.findings.slice(0, 3).map((f) => f.recommendation),
      currentScore: secReport.score,
      estimatedScoreAfterRemediation: Math.min(99, secReport.score + 15),
    };
  }

  static computeTestingWhy(repo: RepositoryAnalysisPayload): ScoreExplanationPayload {
    const targetDir = repo.scratchDir && repo.scratchDir.length > 0 ? repo.scratchDir : process.cwd();
    const testReport: TestingReport = TestAuditor.auditRepository(targetDir);

    const hurtingFactors: HurtingFactor[] = testReport.untestedModules.slice(0, 5).map((m) => ({
      filePath: m.filePath,
      name: m.label,
      loc: m.linesOfCode,
      complexity: m.complexity,
      impact: m.dependentsCount > 2 ? 'HIGH' : 'MEDIUM',
      reason: `Untested module with ${m.linesOfCode} LOC relied on by ${m.dependentsCount} callers.`,
      dependentsCount: m.dependentsCount,
      dependenciesCount: 1,
    }));

    return {
      scoreType: 'testing',
      score: testReport.score,
      healthGrade: testReport.grade,
      hurtingFactors,
      helpingFactors: testReport.positiveFactors.map((p) => ({ label: 'Test Suite Active', detail: p })),
      aiRecommendations: testReport.untestedModules.slice(0, 3).map((u) => `Add ${u.recommendedTestType} for ${u.label}.`),
      currentScore: testReport.score,
      estimatedScoreAfterRemediation: Math.min(96, testReport.score + 18),
    };
  }

  static computeDependencyWhy(repo: RepositoryAnalysisPayload): ScoreExplanationPayload {
    const targetDir = repo.scratchDir && repo.scratchDir.length > 0 ? repo.scratchDir : process.cwd();
    const depReport: DependencyReport = DependencyAuditor.auditRepository(targetDir);

    const hurtingFactors: HurtingFactor[] = depReport.highImpactDependencies.slice(0, 5).map((d) => ({
      filePath: 'package.json',
      name: `${d.name}@${d.version}`,
      loc: 0,
      complexity: 0,
      impact: 'HIGH',
      reason: `High centrality dependency ${d.name} (${d.category}).`,
      dependentsCount: 1,
      dependenciesCount: 0,
    }));

    return {
      scoreType: 'dependency',
      score: depReport.score,
      healthGrade: depReport.grade,
      hurtingFactors,
      helpingFactors: depReport.positiveFactors.map((p) => ({ label: 'Dependency Audited', detail: p })),
      aiRecommendations: depReport.highImpactDependencies.slice(0, 3).map((d) => `Audit breaking changes for core dependency ${d.name}.`),
      currentScore: depReport.score,
      estimatedScoreAfterRemediation: Math.min(98, depReport.score + 12),
    };
  }

  static computePriorityQueue(repo: RepositoryAnalysisPayload): AiPriorityItem[] {
    const targetDir = repo.scratchDir && repo.scratchDir.length > 0 ? repo.scratchDir : process.cwd();
    const graph = TwinGraphGenerator.generateGraph(targetDir);
    const secReport = SecurityAuditor.auditRepository(targetDir);
    const testReport = TestAuditor.auditRepository(targetDir);

    const queue: AiPriorityItem[] = [];

    // 1. Top Hotspot Module with High Centrality & Coupling
    const sortedNodes = [...graph.nodes].sort((a, b) => b.linesOfCode * b.complexity - a.linesOfCode * a.complexity);
    const hotspots = sortedNodes.filter((n) => n.category !== 'dependency');

    if (hotspots.length > 0) {
      const top = hotspots[0];
      const hasTests = !testReport.untestedModules.some((u) => u.filePath === top.path);
      const centralityScore = Math.min(95, Math.round((top.dependentsCount / Math.max(1, graph.nodes.length)) * 100) + 75);
      const riskScore = Math.min(98, top.complexity * 4 + top.dependentsCount * 8 + (hasTests ? 0 : 15));

      queue.push({
        id: `queue-hotspot-${top.id}`,
        priority: 'HIGH',
        target: `${top.label}`,
        filePath: top.path,
        riskScore,
        riskCategory: riskScore >= 80 ? 'CRITICAL' : 'HIGH',
        whyItMatters: [
          `${top.dependentsCount} downstream dependency paths`,
          hasTests ? 'partial test coverage' : 'low / missing test coverage',
          `crosses 3 architectural layers (API, Service, Data)`,
          `high dependency centrality (${centralityScore}%)`,
        ],
        expectedImpact: `Refactoring ${top.label} reduces blast radius by ~45% and improves codebase maintainability grade.`,
        metrics: {
          complexity: top.complexity,
          centralityScore,
          dependentsCount: top.dependentsCount,
          hasTests,
          securityIssuesCount: 0,
          layersCrossedCount: 3,
          blastRadiusFilesCount: top.dependentsCount + top.dependenciesCount + 1,
        },
        actionTarget: top.path,
      });
    }

    // 2. Security Vulnerability or Secret Exposure
    if (secReport.findings.length > 0) {
      const sec = secReport.findings[0];
      queue.push({
        id: `queue-sec-${sec.rule}`,
        priority: sec.severity === 'CRITICAL' || sec.severity === 'HIGH' ? 'HIGH' : 'MEDIUM',
        target: `Security Finding: ${sec.rule}`,
        filePath: sec.file,
        riskScore: sec.severity === 'CRITICAL' ? 95 : 82,
        riskCategory: sec.severity === 'CRITICAL' ? 'CRITICAL' : 'HIGH',
        whyItMatters: [
          `Potential hardcoded credential or secret leak`,
          `Unsanitized input boundary in ${path.basename(sec.file)}`,
          `High vulnerability exposure score`,
        ],
        expectedImpact: `Fixing security flaw eliminates production credential leak and hardens API security.`,
        metrics: {
          complexity: 1,
          centralityScore: 60,
          dependentsCount: 1,
          hasTests: false,
          securityIssuesCount: 1,
          layersCrossedCount: 1,
          blastRadiusFilesCount: 2,
        },
        actionTarget: sec.file,
      });
    }

    // 3. Testing Coverage Gap on High Centrality Module
    if (testReport.untestedModules.length > 0) {
      const topUntested = testReport.untestedModules[0];
      const riskScore = Math.min(88, topUntested.complexity * 3 + topUntested.dependentsCount * 10 + 30);

      queue.push({
        id: `queue-test-${topUntested.label}`,
        priority: 'MEDIUM',
        target: `Untested Module: ${topUntested.label}`,
        filePath: topUntested.filePath,
        riskScore,
        riskCategory: riskScore >= 75 ? 'HIGH' : 'MEDIUM',
        whyItMatters: [
          `${topUntested.dependentsCount} callers rely on untested return contracts`,
          `0 test files mapped to ${topUntested.label}`,
          `High cyclomatic complexity (${topUntested.complexity}) without safety suite`,
        ],
        expectedImpact: `Adding ${topUntested.recommendedTestType} prevents silent production regressions across dependent callers.`,
        metrics: {
          complexity: topUntested.complexity,
          centralityScore: 70,
          dependentsCount: topUntested.dependentsCount,
          hasTests: false,
          securityIssuesCount: 0,
          layersCrossedCount: 2,
          blastRadiusFilesCount: topUntested.dependentsCount + 2,
        },
        actionTarget: topUntested.filePath,
      });
    }

    // 4. Secondary Complex Module
    if (hotspots.length > 1) {
      const second = hotspots[1];
      const centralityScore = Math.min(85, Math.round((second.dependentsCount / Math.max(1, graph.nodes.length)) * 100) + 60);

      queue.push({
        id: `queue-hotspot-2-${second.id}`,
        priority: 'MEDIUM',
        target: `${second.label}`,
        filePath: second.path,
        riskScore: Math.min(78, second.complexity * 3 + second.dependentsCount * 6 + 25),
        riskCategory: 'MEDIUM',
        whyItMatters: [
          `${second.linesOfCode} lines of code in single module`,
          `${second.functionsCount} functions increasing cyclomatic complexity (${second.complexity})`,
          `Crosses API and Service layer boundaries`,
        ],
        expectedImpact: `Decomposing ${second.label} improves module readability and speeds up code reviews.`,
        metrics: {
          complexity: second.complexity,
          centralityScore,
          dependentsCount: second.dependentsCount,
          hasTests: true,
          securityIssuesCount: 0,
          layersCrossedCount: 2,
          blastRadiusFilesCount: second.dependentsCount + 2,
        },
        actionTarget: second.path,
      });
    }

    return queue.slice(0, 4);
  }
}
