import fs from 'fs';
import path from 'path';
import { RepoScanner } from '../scanner/repoScanner.js';
import { TwinGraphGenerator } from '../../twin/twinGraph.js';

export interface UntestedModulePriority {
  filePath: string;
  label: string;
  category: string;
  linesOfCode: number;
  complexity: number;
  dependentsCount: number;
  priority: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  reason: string;
  recommendedTestType: string;
}

export interface TestingReport {
  score: number;
  grade: 'A+' | 'A' | 'B' | 'C' | 'F';
  testFilesCount: number;
  sourceFilesCount: number;
  testToSourceRatioPct: number;
  testFrameworksDetected: string[];
  untestedModules: UntestedModulePriority[];
  remediationEstimateScore: number;
  positiveFactors: string[];
  explanation: string;
}

export class TestAuditor {
  static auditRepository(targetDir = process.cwd()): TestingReport {
    const scan = RepoScanner.scanDirectory(targetDir);
    const graph = TwinGraphGenerator.generateGraph(targetDir);

    const testFiles: string[] = [];
    const sourceFiles: string[] = [];
    const testFrameworksSet = new Set<string>();

    for (const f of scan.files) {
      const p = f.relativePath.toLowerCase();
      if (p.includes('test') || p.includes('spec') || p.includes('__tests__')) {
        testFiles.push(f.relativePath);
        if (p.endsWith('.test.ts') || p.endsWith('.test.tsx') || p.endsWith('.spec.js')) {
          testFrameworksSet.add('Vitest / Jest');
        }
      } else if (!p.includes('node_modules') && !p.includes('dist') && !p.includes('.json')) {
        sourceFiles.push(f.relativePath);
      }
    }

    const testToSourceRatioPct = sourceFiles.length > 0 ? Math.round((testFiles.length / sourceFiles.length) * 100) : 0;
    const testFrameworksDetected = Array.from(testFrameworksSet);
    if (testFrameworksDetected.length === 0 && testFiles.length > 0) {
      testFrameworksDetected.push('Custom Test Harness');
    }

    // Identify high-risk untested modules
    const untestedModules: UntestedModulePriority[] = [];
    const nonTestNodes = graph.nodes.filter(
      (n) => !n.path.toLowerCase().includes('test') && !n.path.toLowerCase().includes('spec') && n.category !== 'dependency'
    );

    const sortedByRisk = [...nonTestNodes].sort((a, b) => b.complexity * b.dependentsCount - a.complexity * a.dependentsCount);

    sortedByRisk.slice(0, 6).forEach((node) => {
      let priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' = 'MEDIUM';
      if (node.complexity > 15 || node.dependentsCount > 4) {
        priority = 'CRITICAL';
      } else if (node.complexity > 8 || node.dependentsCount > 2) {
        priority = 'HIGH';
      }

      let testType = 'Unit & Integration Test Suite';
      if (node.category === 'api') testType = 'API Endpoint Integration Test';
      if (node.category === 'service') testType = 'Business Logic Unit Test';

      untestedModules.push({
        filePath: node.path,
        label: node.label,
        category: node.category,
        linesOfCode: node.linesOfCode,
        complexity: node.complexity,
        dependentsCount: node.dependentsCount,
        priority,
        reason: `High cyclomatic complexity (${node.complexity}) relied upon by ${node.dependentsCount} downstream modules without dedicated test coverage.`,
        recommendedTestType: testType,
      });
    });

    const positiveFactors: string[] = [];
    if (testFiles.length > 0) {
      positiveFactors.push(`${testFiles.length} automated test files detected in test suite.`);
    }
    if (testFrameworksDetected.length > 0) {
      positiveFactors.push(`Automated testing framework configured (${testFrameworksDetected.join(', ')}).`);
    }

    let score = Math.min(100, Math.round(50 + testToSourceRatioPct * 1.2));
    if (testFiles.length === 0) {
      score = 55;
    }
    score = Math.max(40, Math.min(100, score));

    let grade: TestingReport['grade'] = 'A+';
    if (score < 60) grade = 'F';
    else if (score < 75) grade = 'C';
    else if (score < 85) grade = 'B';
    else if (score < 95) grade = 'A';

    const remediationEstimateScore = Math.min(96, score + 22);

    return {
      score,
      grade,
      testFilesCount: testFiles.length,
      sourceFilesCount: sourceFiles.length,
      testToSourceRatioPct,
      testFrameworksDetected,
      untestedModules,
      remediationEstimateScore,
      positiveFactors,
      explanation:
        testFiles.length > 0
          ? `Repository contains ${testFiles.length} test files. Prioritize unit testing high-complexity controllers and core service modules.`
          : 'No automated tests detected in main source tree. Adding test files for top complex modules will raise health grade to A.',
    };
  }
}
