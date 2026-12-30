import path from 'path';
import {
  categoryForPath,
  parseChangeRequest,
} from './repositoryIndex.js';
import { analyzeFileChanges, analyzeUnspecifiedChange, declarationsOfFile } from './impact/changeImpact.js';
import { resolveDescribedChange, synthesizeEdit } from './impact/describedChange.js';
import { getRepositoryGraph } from './impact/repositoryGraph.js';

export class TargetResolutionError extends Error {
  failure;

  constructor(failure) {
    super(failure.reason);
    this.name = 'TargetResolutionError';
    this.failure = failure;
  }
}

const FUNCTION_KINDS = new Set(['function', 'method', 'component', 'hook']);

/** Entry point of the change simulator. The analysis itself lives in ./impact. */
export class ImpactAnalyzer {
  /** A change given as text: "rename function X to Y", "remove cookieParser", a file, a route or a package. */
  static analyzeChangeRequest(input, targetDir = process.cwd()) {
    const root = path.resolve(targetDir);
    const change = parseChangeRequest(input);
    const { graph } = getRepositoryGraph(root);
    const described = {
      targetId: input.targetId,
      fileName: input.fileName,
      symbol: input.symbol,
      description: input.changeDescription || '',
      operation: change.operation,
      targetText: change.targetText,
      newName: change.requestedValue,
      wantsFile: change.targetKind === 'file',
    };
    const target = resolveDescribedChange(graph, described);
    if (target.type === 'unresolved') {
      throw new TargetResolutionError({ unresolved: true, code: 'TARGET_NOT_RESOLVED', reason: target.reason, candidates: target.candidates });
    }

    const edit = synthesizeEdit(graph, target, described);
    const analysis = edit
      ? analyzeFileChanges(root, [edit], 'described')
      : analyzeUnspecifiedChange(
          root,
          target.type === 'file' ? declarationsOfFile(graph, target.file) : target.entities.map((entity) => entity.id),
          change.operation === 'remove' && target.type === 'dependency'
        );
    return toResult(graph, analysis, change, input.changeDescription, target);
  }

  static analyzeTarget(targetId, targetDir = process.cwd()) {
    return this.analyzeChangeRequest({ targetId }, targetDir);
  }

  /** A concrete change: the source before and after. */
  static analyzeFileChanges(changes, targetDir, mode = 'edit') {
    const root = path.resolve(targetDir);
    const analysis = analyzeFileChanges(root, changes, mode);
    const { graph } = getRepositoryGraph(root);
    const files = changes.map((change) => change.path);
    const change = { raw: '', operation: 'change', targetKind: 'file', targetText: files[0], searchedTerms: [] };
    const request = `Edit ${files.slice(0, 3).join(', ')}${files.length > 3 ? ` and ${files.length - 3} more` : ''}`;
    return toResult(graph, analysis, change, request);
  }
}

function toResult(
  graph,
  analysis,
  change,
  request,
  target
) {
  const items = [...analysis.direct, ...analysis.indirect];
  const first = analysis.changedEntities[0];
  const file = first?.file || analysis.changedFiles[0]?.path || (target?.type === 'file' ? target.file : '');
  const isWholeFile = target?.type === 'file' || !first;
  const isDependency = target?.type === 'dependency';
  const line = first && !isWholeFile ? first.lines[0]?.oldLine ?? first.lines[0]?.newLine ?? first.line : analysis.changedFiles[0]?.lines[0]?.oldLine ?? 1;
  const text = graph.project.sourceFile(file)?.text ?? graph.texts.get(file) ?? '';
  const lines = text.split('\n');

  const changedFiles = new Set(isDependency ? [] : [...analysis.changedFiles.map((item) => item.path), ...analysis.changedEntities.map((item) => item.file)]);
  const inOtherFiles = (list, exclude) => Array.from(new Set(list.map((item) => item.file))).filter((item) => !exclude.has(item));
  const directFiles = isDependency
    ? Array.from(new Set(analysis.changedEntities.map((item) => item.file)))
    : inOtherFiles(analysis.direct, changedFiles);
  const indirectFiles = inOtherFiles(analysis.indirect, new Set([...changedFiles, ...directFiles]));
  const affectedFiles = new Set([...changedFiles, ...directFiles, ...indirectFiles]);

  const describe = (item) => `${item.qualifiedName} (${item.file}:${item.line})`;
  const apis = analysis.affectedApis.map((item) => `${item.httpMethod} ${item.routePaths?.[0] || item.name} (${item.file}:${item.line})`);
  const components = items.filter((item) => item.kind === 'component').map(describe);
  const services = Array.from(affectedFiles).filter((item) => categoryForPath(item) === 'service');
  const models = Array.from(
    new Set([...analysis.changedEntities, ...items].filter((item) => item.kind === 'model' || (item.kind === 'field' && /\.prisma$/.test(item.file))).map((item) => item.qualifiedName.split('.')[0]))
  );
  const testFiles = Array.from(new Set(analysis.affectedTests.map((item) => item.file)));

  const evidenceOf = (item) => ({
    file: item.path[0].via?.file || item.file,
    line: item.path[0].via?.line || item.line,
    snippet: item.path[0].via?.snippet || '',
    relationship: `${item.qualifiedName} ${item.path[0].via?.description || ''}`.trim(),
    symbol: item.qualifiedName,
  });
  const paths = items.map((item) => ({
    chain: item.path.map((step) => `${step.name} (${step.file})`),
    depth: item.depth,
    evidence: item.path
      .filter((step) => step.via)
      .map((step) => ({ file: step.via.file, line: step.via.line, snippet: step.via.snippet, relationship: `${step.name} ${step.via.description}`, symbol: step.name })),
  }));
  const directReferences = analysis.direct.map(evidenceOf);
  const layers = layersOf([...analysis.changedEntities, ...items].map((item) => ({ file: item.file, kind: item.kind })));
  const category = (isDependency ? 'dependency' : categoryForPath(file));
  const name = target && target.type !== 'unresolved' ? target.name : first?.qualifiedName || path.posix.basename(file);

  return {
    request,
    change,
    analysis,
    resolvedTarget: {
      type: target && target.type !== 'unresolved' ? target.type : first?.kind === 'route' ? 'route' : first ? 'symbol' : 'file',
      confidence: target && target.type !== 'unresolved' ? target.confidence : 1,
      reason: target && target.type !== 'unresolved' ? target.reason : 'Taken from the lines that differ between the two versions.',
      evidence: analysis.changedEntities.slice(0, 10).map((item) => ({
        file: item.file,
        line: item.line,
        snippet: graph.store.snippet(item.file, item.line),
        relationship: item.details[0] || 'changed',
        symbol: item.qualifiedName,
      })),
    },
    target: {
      id: isWholeFile ? file : first.entityId,
      name,
      path: isDependency ? name : file,
      category,
      linesOfCode: lines.length,
      complexity: complexityOf(first && !isWholeFile ? lines.slice(first.line - 1, first.endLine) : lines),
      line,
      codeSnippet: lines.slice(Math.max(0, line - 4), line + 4).join('\n'),
    },
    blastRadius: {
      directImpactFiles: directFiles,
      indirectImpactFiles: indirectFiles,
      affectedFilesCount: affectedFiles.size,
      affectedFunctionsCount: items.filter((item) => FUNCTION_KINDS.has(item.kind)).length,
      affectedApisCount: apis.length,
      affectedComponentsCount: components.length,
      affectedServicesCount: services.length,
      affectedDatabaseModelsCount: models.length,
      affectedTestsCount: testFiles.length,
      affectedApis: apis,
      affectedComponents: components,
      affectedServices: services,
      affectedDatabaseModels: models,
      affectedTests: testFiles,
      maxDependencyDepth: Math.max(0, ...items.map((item) => item.depth)),
      dependencyCentralityScore: Math.round((Math.max(0, affectedFiles.size - changedFiles.size) / Math.max(1, analysis.stats.filesAnalyzed)) * 100),
    },
    directDependencies: importsOf(graph, file),
    downstreamCallers: directReferences,
    traversalPaths: paths,
    impactedNodes: items.map((item) => ({
      id: item.entityId,
      label: item.qualifiedName,
      category: categoryForPath(item.file),
      impactType: item.impact,
      riskLevel: item.effect === 'breaking' ? 'CRITICAL' : item.confidence === 'low' ? 'LOW' : item.impact === 'DIRECT' ? 'HIGH' : 'MEDIUM',
      line: item.path[0].via?.line || item.line,
      snippet: item.path[0].via?.snippet,
    })),
    evidenceTrail: {
      target: { file, symbol: isWholeFile ? undefined : name, line, layer: category, snippet: graph.store.snippet(file, line) },
      directReferences,
      affectedRoutes: analysis.affectedApis.map((item) => ({ ...evidenceOf(item), relationship: `${item.httpMethod} ${item.routePaths?.[0] || item.name}: ${item.reason}` })),
      transitivePaths: paths.filter((item) => item.depth > 1),
      affectedLayers: layers,
      testRelationships: analysis.affectedTests.map((item) => ({
        testFile: item.file,
        type: /e2e|cypress/i.test(item.file) ? 'E2E' : item.path.some((step) => step.via?.kind === 'HTTP_CALL') || /integration/i.test(item.file) ? 'INTEGRATION' : 'UNIT',
        status: 'REQUIRED',
        line: item.line,
        snippet: item.name,
      })),
      summary: { astRelationshipsCount: analysis.graph.edges.length, dependencyPathsCount: paths.length, architecturalLayersCount: layers.length },
    },
  };
}

function importsOf(graph, file) {
  const imports = (graph.store.entitiesByFile.get(file) || []).filter((entity) => entity.kind === 'import');
  return Array.from(
    new Set(
      imports.map((entity) => {
        const specifier = entity.name.replace(/^(import|require|from)\s+/, '').split(/\s/)[0];
        return graph.project.resolveImport(file, specifier) || specifier;
      })
    )
  );
}

function layersOf(items) {
  const layers = new Set();
  for (const { file, kind } of items) {
    const category = categoryForPath(file);
    if (kind === 'route' || category === 'api') layers.add('API');
    else if (category === 'test') layers.add('Tests');
    else if (category === 'service') layers.add('Services');
    else if (kind === 'model' || category === 'db_table') layers.add('Data');
    else if (/\.[jt]sx$/.test(file)) layers.add('UI');
    else layers.add('Source');
  }
  return Array.from(layers);
}

/** Cyclomatic complexity: one plus the number of branch points. */
function complexityOf(lines) {
  const code = lines.join('\n').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|(['"])(?:\\.|(?!\1)[^\\\n])*\1/g, ' ');
  return 1 + (code.match(/\b(if|for|while|case|catch|elif|except)\b|&&|\|\||\?\?|\?(?![.:?])/g) || []).length;
}
