import { ImpactAnalysisResult } from './impactAnalyzer.js';
import { ChangeImpactAnalysis } from './impact/types.js';

export interface EvidenceFactor {
  label: string;
  points: number;
  maxPoints: number;
  measuredDetail: string;
  source: string;
  /** Code locations that justify the points. */
  evidence: string[];
}

export interface RecommendedAction {
  kind: 'fix' | 'test' | 'review';
  text: string;
  file?: string;
  line?: number;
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
  factors: EvidenceFactor[];
  finalVerdict: 'APPROVE' | 'NEEDS REVIEW' | 'REQUEST CHANGES';
  testingRequirements: string[];
  recommendedActions: RecommendedAction[];
}

/** Identifiers and paths of code whose failure locks users out, leaks access or loses money. */
const CRITICAL_CODE =
  /auth(?!or(?:s|ed|ing)?\b)|login|logout|password|passwd|credential|jwt|oauth|session|permission|rbac|accesscontrol|encrypt|decrypt|crypto|hash|secret|(?:access|refresh|csrf|bearer)_?token|payment|billing|checkout|invoice|refund/i;
const MAX_EVIDENCE = 6;

/**
 * Turns an impact analysis into a score from 0 to 100. The score is the sum of the factors below and nothing else:
 * every factor is a measurement with a fixed weight and upper bound, so the same change always scores the same.
 */
export class RiskEngine {
  static evaluateImpact(impact: ImpactAnalysisResult): DeterministicRiskScore {
    const { analysis } = impact;
    const factors = analysis.semanticChange ? this.factors(analysis) : [];
    const score = Math.min(100, factors.reduce((sum, factor) => sum + factor.points, 0));
    const hasConfirmedBreakage = analysis.compilerFindings.length > 0;

    const category: DeterministicRiskScore['category'] = score >= 75 ? 'CRITICAL' : score >= 50 ? 'HIGH' : score >= 25 ? 'MEDIUM' : 'LOW';
    const finalVerdict: DeterministicRiskScore['finalVerdict'] =
      hasConfirmedBreakage || score >= 50 ? 'REQUEST CHANGES' : score >= 25 ? 'NEEDS REVIEW' : 'APPROVE';
    const actions = this.actions(analysis);

    return {
      score,
      category,
      impactSummary: {
        directCallersCount: analysis.direct.length,
        transitiveDependentsCount: analysis.indirect.length,
        apiRoutesAffectedCount: analysis.affectedApis.length,
        testsAffectedCount: analysis.affectedTests.length,
        securityPathsAffectedCount: criticalItems(analysis).length,
        totalFilesAffected: impact.blastRadius.affectedFilesCount,
        maxDepth: impact.blastRadius.maxDependencyDepth,
      },
      factors,
      finalVerdict,
      testingRequirements: actions.filter((action) => action.kind === 'test').map((action) => action.text),
      recommendedActions: actions,
    };
  }

  private static factors(analysis: ChangeImpactAnalysis): EvidenceFactor[] {
    const { changedEntities: changed, direct, indirect } = analysis;
    const items = [...direct, ...indirect];
    const source = items.filter((item) => !item.isTest);
    const at = (item: { qualifiedName: string; file: string; line: number }) => `${item.qualifiedName} (${item.file}:${item.line})`;
    const factors: EvidenceFactor[] = [];
    const add = (label: string, points: number, maxPoints: number, measuredDetail: string, sourceName: string, evidence: string[] = []) =>
      factors.push({ label, points: Math.min(maxPoints, Math.round(points)), maxPoints, measuredDetail, source: sourceName, evidence: evidence.slice(0, MAX_EVIDENCE) });

    const contract = changed.filter((item) => item.contractChange && item.change !== 'unspecified');
    const existing = changed.filter((item) => item.change !== 'added');
    const kindPoints = contract.length > 0 && direct.length > 0 ? 15 : existing.length > 0 ? 6 : 2;
    add(
      'Kind of change',
      kindPoints,
      15,
      contract.length > 0
        ? `${contract.length} contract change(s)${direct.length === 0 ? ', but nothing depends on them' : ''}`
        : existing.length > 0
          ? 'Behaviour changed, contract unchanged'
          : 'Only new code was added',
      'AST comparison',
      (contract.length > 0 ? contract : changed).map((item) => `${item.qualifiedName}: ${item.details[0]}`)
    );

    const stopped = analysis.loadFailures.filter((failure) => !failure.isTest);
    const starts = stopped.filter((failure) => failure.isEntry);
    add(
      'Files that stop loading',
      starts.length > 0 ? 20 : stopped.length * 5,
      20,
      stopped.length === 0
        ? 'Every file can still be loaded'
        : `${stopped.length} file(s) can no longer be loaded${starts.length > 0 ? `, including ${starts.slice(0, 2).map((failure) => failure.file).join(' and ')}, where a program or page starts` : ''}`,
      'Imports and code that runs while a file loads',
      stopped.map((failure) => `${failure.file}:${failure.line} ${failure.cause}`)
    );

    const breaking = items.filter((item) => item.effect === 'breaking' && !item.unreachable);
    add(
      'Broken references',
      breaking.length * 6 + (analysis.compilerFindings.length > 0 ? 6 : 0),
      25,
      breaking.length === 0 ? 'No dependent is expected to break' : `${breaking.length} dependent(s) break, ${analysis.compilerFindings.length} error(s) confirmed by the checker`,
      'Reference resolution and type check',
      [...analysis.compilerFindings.map((item) => `${item.file}:${item.line} ${item.code} ${item.message}`), ...breaking.map(at)]
    );

    const directSource = direct.filter((item) => !item.isTest);
    add('Direct dependents', directSource.length * 2, 10, `${directSource.length} ${directSource.length === 1 ? 'entity uses' : 'entities use'} the changed code directly`, 'Dependency graph', directSource.map(at));

    const files = analysis.affectedFiles.filter((file) => file.impact !== 'CHANGED');
    const depth = Math.max(0, ...source.map((item) => item.depth));
    add(
      'Reach',
      indirect.filter((item) => !item.isTest).length * 0.5 + files.length * 0.5 + depth * 0.5,
      12,
      `${indirect.length} indirect dependent(s) in ${files.length} other file(s), up to ${depth} step(s) away`,
      'Breadth-first traversal',
      files.map((file) => `${file.path} (depth ${file.depth})`)
    );

    const apis = analysis.affectedApis;
    const changedRoutes = changed.filter((item) => item.kind === 'route');
    add(
      'API surface',
      apis.length * 2 + changedRoutes.length * 4,
      12,
      apis.length + changedRoutes.length === 0 ? 'No endpoint reaches the changed code' : `${apis.length + changedRoutes.length} endpoint(s) reach the changed code`,
      'Route registrations',
      apis.map((item) => `${item.httpMethod} ${item.routePaths?.[0] || item.name}`)
    );

    const shared = existing.filter((item) => ['model', 'field', 'variable', 'property', 'enum', 'interface', 'type'].includes(item.kind));
    const sharedFiles = new Set(direct.filter((item) => shared.some((entity) => item.path[item.path.length - 1].entityId === entity.entityId)).map((item) => item.file));
    add(
      'Shared state or data model',
      shared.length === 0 ? 0 : Math.min(5, sharedFiles.size * 2) + (shared.some((item) => /\.prisma$/.test(item.file) || item.kind === 'model') ? 5 : 0),
      10,
      shared.length === 0 ? 'No shared variable, type or database field changed' : `${shared.map((item) => item.qualifiedName).slice(0, 3).join(', ')} used from ${sharedFiles.size} file(s)`,
      'AST comparison and dependency graph',
      Array.from(sharedFiles)
    );

    const changedCritical = changed.filter((item) => CRITICAL_CODE.test(`${item.file} ${item.qualifiedName}`));
    const reachedCritical = criticalItems(analysis);
    add(
      'Security or payment code',
      changedCritical.length > 0 ? 10 : reachedCritical.length > 0 ? 4 : 0,
      10,
      changedCritical.length > 0
        ? 'The changed code itself is security- or payment-related'
        : reachedCritical.length > 0
          ? `${reachedCritical.length} affected entities are security- or payment-related`
          : 'Neither changed nor affected code is security- or payment-related',
      'File and identifier names',
      (changedCritical.length > 0 ? changedCritical : reachedCritical).map(at)
    );

    const tests = analysis.affectedTests;
    const behaviourChanged = existing.some((item) => !['interface', 'type', 'style', 'module'].includes(item.kind));
    const directTests = tests.filter((item) => item.depth === 1);
    add(
      'Missing test coverage',
      !behaviourChanged || directTests.length > 0 ? 0 : tests.length > 0 ? 3 : 10,
      10,
      tests.length === 0
        ? behaviourChanged ? 'No test reaches the changed code' : 'Only types, styles or other files without logic changed'
        : directTests.length > 0 ? `${directTests.length} test(s) use the changed code directly` : `${tests.length} test(s) reach the changed code only indirectly`,
      'Test cases in the dependency graph',
      tests.map(at)
    );
    return factors;
  }

  private static actions(analysis: ChangeImpactAnalysis): RecommendedAction[] {
    if (!analysis.semanticChange) return [];
    const actions: RecommendedAction[] = [];
    const items = [...analysis.direct, ...analysis.indirect];
    const breaking = items.filter((item) => item.effect === 'breaking' && !item.isTest && !item.unreachable && item.kind !== 'module');

    const causes = analysis.loadFailures.filter((failure) => failure.kind !== 'imports-broken-file');
    for (const failure of causes.slice(0, 10)) {
      const dependents = analysis.loadFailures.filter((other) => other !== failure && other.chain.includes(failure.file)).length;
      const more = dependents > 0 ? ` ${dependents} more file(s) cannot be loaded because of it.` : '';
      actions.push({ kind: 'fix', text: `Fix ${failure.file} first, it can no longer be loaded: ${failure.cause}.${more}`, file: failure.file, line: failure.line });
    }

    for (const item of breaking.slice(0, 10)) {
      const location = item.path[0].via || item;
      actions.push({
        kind: 'fix',
        text: `Update ${item.qualifiedName}: ${item.compilerErrors?.[0] || item.reason}`,
        file: location.file,
        line: location.line,
      });
    }
    const reported = new Set(breaking.flatMap((item) => item.compilerErrors || []));
    for (const finding of analysis.compilerFindings) {
      const message = `${finding.code} at ${finding.file}:${finding.line}: ${finding.message}`;
      const isKnown = causes.some((failure) => failure.file === finding.file && failure.line === finding.line);
      if (!isKnown && !reported.has(message)) actions.push({ kind: 'fix', text: `Fix ${message}`, file: finding.file, line: finding.line });
    }

    const testFiles = new Map<string, string[]>();
    for (const test of analysis.affectedTests) testFiles.set(test.file, [...(testFiles.get(test.file) || []), test.name]);
    for (const [file, names] of testFiles) {
      actions.push({ kind: 'test', text: `Run ${file} (${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''})`, file });
    }
    if (testFiles.size === 0) {
      for (const entity of analysis.changedEntities.filter((item) => !['interface', 'type', 'import', 'style', 'module', 'package'].includes(item.kind)).slice(0, 3)) {
        actions.push({ kind: 'test', text: `Add a test for ${entity.qualifiedName}; none reaches it today`, file: entity.file, line: entity.line });
      }
    }
    for (const api of analysis.affectedApis.slice(0, 5)) {
      actions.push({ kind: 'test', text: `Call ${api.httpMethod} ${api.routePaths?.[0] || api.name} and check its response`, file: api.file, line: api.line });
    }

    const seen = new Set(breaking.map((item) => item.file));
    for (const item of analysis.direct) {
      if (item.isTest || seen.has(item.file)) continue;
      seen.add(item.file);
      actions.push({ kind: 'review', text: `Review ${item.file}: ${item.qualifiedName} ${item.path[0].via?.description || 'depends on the change'}`, file: item.file, line: item.path[0].via?.line || item.line });
    }
    for (const limitation of analysis.limitations) {
      if (!limitation.open || !limitation.locations?.length) continue;
      const [first] = limitation.locations;
      actions.push({ kind: 'review', text: `Decide by hand whether ${limitation.locations.length} place(s) reach the changed code, starting at ${first.file}:${first.line}`, file: first.file, line: first.line });
    }
    return actions.slice(0, 25);
  }
}

function criticalItems(analysis: ChangeImpactAnalysis) {
  return [...analysis.direct, ...analysis.indirect].filter((item) => !item.isTest && CRITICAL_CODE.test(`${item.file} ${item.qualifiedName}`));
}
