import fs from 'fs';
import path from 'path';
import {
  ChangeImpactAnalysis,
  ChangedEntity,
  CodeEntity,
  CompilerFinding,
  FileChange,
  ImpactItem,
  Limitation,
  LineChange,
} from './types.js';
import { detectEntityChanges, label } from './changeDetector.js';
import { CompilerCheck, findNewCompilerErrors } from './compilerCheck.js';
import { diffLines, lineNumbersBefore, normalizeNewlines } from './lineDiff.js';
import { FailingFile, SyntaxFailure, findFailingFiles, markUnreachable } from './loadFailures.js';
import { collectLimitations } from './openQuestions.js';
import { propagate } from './propagation.js';
import { RepositoryGraph, buildRepositoryGraph, getRepositoryGraph, isAnalyzable, isResource } from './repositoryGraph.js';
import { UNSUPPORTED_EXTENSIONS, decodeText, git, gitBuffer, isGitRoot, readText, toPosix } from './sourceFiles.js';

/** Type-checking the users of the changed code takes a moment per file; this is the most a request may spend on it. */
const TYPE_CHECK_TIME_MS = 25_000;
const MAX_FAILURE_DETAILS = 200;

export class ChangeInputError extends Error {}

/** Analyses concrete edits: the graph is built for both versions and compared. */
export function analyzeFileChanges(root: string, inputs: FileChange[], mode: ChangeImpactAnalysis['mode'] = 'edit'): ChangeImpactAnalysis {
  const startedAt = Date.now();
  const changes = inputs
    .map((input) => ({
      path: toPosix(input.path),
      before: input.before === null ? null : normalizeNewlines(input.before),
      after: input.after === null ? null : normalizeNewlines(input.after),
    }))
    .filter((change) => change.before !== change.after);

  const { graph: disk, reused } = getRepositoryGraph(root);
  const before = graphWith(disk, changes.map((change) => [change.path, change.before]));
  const changedPaths = changes.map((change) => change.path);
  const after =
    changes.length === 0
      ? before
      : buildRepositoryGraph(root, {
          files: before.files,
          overlay: new Map(changes.map((change) => [change.path, change.after])),
          previous: before,
          edgesFrom: changedPaths,
        });

  const limitations: Limitation[] = [];
  const changedFiles: ChangeImpactAnalysis['changedFiles'] = [];
  const entities: ChangedEntity[] = [];
  const seeds: ChangedEntity[] = [];
  const syntaxErrors: SyntaxFailure[] = [];
  for (const change of changes) {
    const lines = diffLines(change.before ?? '', change.after ?? '');
    changedFiles.push({ path: change.path, status: change.before === null ? 'added' : change.after === null ? 'deleted' : 'modified', lines });
    if (UNSUPPORTED_EXTENSIONS.test(change.path)) {
      limitations.push({
        code: 'UNSUPPORTED_LANGUAGE',
        open: true,
        message: `${change.path} is written in a language whose code is not read. The file is treated as one unit, and only imports of it by JavaScript or TypeScript are known.`,
      });
    }

    const error = after.store.parseErrors.find((item) => item.file === change.path);
    const wasBroken = before.store.parseErrors.some((item) => item.file === change.path);
    if (error && change.after !== null && change.before !== null && !wasBroken) {
      // Nothing in the file runs any more, so what the parser makes of the rest of it says nothing.
      const line = lineNumbersBefore(lines)(error.line);
      syntaxErrors.push({ file: change.path, line: line ?? error.line, isNewLine: line === undefined, message: error.message, snippet: after.store.snippet(change.path, error.line) });
      const where = line === undefined ? `line ${error.line} of the edited text` : `line ${line}`;
      entities.push(...entitiesAt(before, change.path, lines, `The file has a syntax error after this change, at ${where}: ${error.message}`));
      seeds.push(...declarationsOfFile(before, change.path).map((id) => asDeleted(before.store.entities.get(id)!)));
      continue;
    }
    if (error && change.after !== null) {
      limitations.push({
        code: 'PARSE_ERROR',
        open: true,
        message: `${change.path} has a syntax error (${error.message}), also without this change. What comes after it in the file may be read wrongly.`,
        locations: [{ file: change.path, line: error.line, snippet: after.store.snippet(change.path, error.line) }],
      });
    }
    const detected = detectEntityChanges(before, after, change.path, lines);
    entities.push(...detected);
    seeds.push(...detected);
  }

  return assemble({ mode, startedAt, reused, before, after, changedFiles, entities, seeds, syntaxErrors, limitations });
}

/** Analyses a change that is only described ("change login"): everything that depends on the target could be affected. */
export function analyzeUnspecifiedChange(root: string, targetIds: string[], removed = false): ChangeImpactAnalysis {
  const startedAt = Date.now();
  const { graph, reused } = getRepositoryGraph(root);
  const entities = targetIds
    .map((id) => graph.store.entities.get(id))
    .filter((entity): entity is CodeEntity => Boolean(entity))
    .map<ChangedEntity>((entity) => ({
      entity,
      change: removed ? 'deleted' : 'unspecified',
      details: [removed ? `${label(entity)} would be removed` : `${label(entity)} would change in an unspecified way`],
      contractChange: true,
      lines: [],
    }));
  const limitations: Limitation[] = removed
    ? []
    : [
        {
          code: 'UNSPECIFIED_CHANGE',
          open: true,
          message:
            'The request does not say which lines change, so everything that depends on the target is listed. Edit the source instead to get results for the exact change.',
        },
      ];
  return assemble({ mode: 'described', startedAt, reused, before: graph, after: null, changedFiles: [], entities, seeds: entities, syntaxErrors: [], limitations });
}

/** Every top-level declaration of a file, for requests that name only the file. */
export function declarationsOfFile(graph: RepositoryGraph, file: string): string[] {
  const declarations = (graph.store.entitiesByFile.get(file) || [])
    .filter((entity) => entity.kind !== 'import' && entity.kind !== 'module' && entity.containerId === `${file}#<module>`)
    .map((entity) => entity.id);
  return isResource(file) ? [`${file}#<module>`] : declarations;
}

/** Files that differ from `base` in the working tree, with both versions. */
export function readGitChanges(root: string, options: { files?: string[]; base?: string } = {}): FileChange[] {
  if (!isGitRoot(root)) throw new ChangeInputError('This repository has no git history to compare with. Edit a file in the simulator instead.');
  const base = options.base || 'HEAD';
  if (!/^[\w./~^@-]+$/.test(base) || base.startsWith('-')) throw new ChangeInputError(`Invalid git revision "${base}".`);
  const resolved = git(root, ['rev-parse', '--verify', '--quiet', `${base}^{commit}`])?.trim();
  if (!resolved) throw new ChangeInputError(`Git revision "${base}" does not exist in this repository.`);

  const tracked = (git(root, ['diff', '--name-only', '--no-renames', '-z', resolved, '--']) || '').split('\0');
  const untracked = (git(root, ['ls-files', '--others', '--exclude-standard', '-z']) || '').split('\0');
  const wanted = options.files && new Set(options.files.map(toPosix));
  const files = Array.from(new Set([...tracked, ...untracked])).filter((file) => file && isAnalyzable(file) && (!wanted || wanted.has(file)));

  return files.map((file) => {
    const absolute = path.join(root, file);
    const committed = gitBuffer(root, ['show', `${resolved}:${file}`]);
    return {
      path: file,
      before: committed && decodeText(committed),
      after: fs.existsSync(absolute) ? readText(absolute) : null,
    };
  });
}

/** Returns `graph` itself when the given versions are what is on disk, otherwise a graph with them swapped in. */
function graphWith(graph: RepositoryGraph, versions: [string, string | null][]): RepositoryGraph {
  const differing = versions.filter(([file, text]) => {
    const absolute = path.join(graph.root, file);
    const onDisk = fs.existsSync(absolute) ? normalizeNewlines(readText(absolute)) : null;
    return onDisk !== text;
  });
  if (differing.length === 0) return graph;
  return buildRepositoryGraph(graph.root, { files: graph.files, overlay: new Map(differing), previous: graph });
}

interface AssembleInput {
  mode: ChangeImpactAnalysis['mode'];
  startedAt: number;
  reused: boolean;
  before: RepositoryGraph;
  after: RepositoryGraph | null;
  changedFiles: ChangeImpactAnalysis['changedFiles'];
  /** What is reported as changed. */
  entities: ChangedEntity[];
  /** What dependents are searched for: the same, or everything in a file that no longer parses. */
  seeds: ChangedEntity[];
  syntaxErrors: SyntaxFailure[];
  limitations: Limitation[];
}

function assemble(input: AssembleInput): ChangeImpactAnalysis {
  const { before, after, syntaxErrors } = input;
  let { entities, seeds } = input;
  let result = propagate(before, after, seeds);
  const limitations = [...input.limitations];

  let check: CompilerCheck = { findings: [], failures: [], unchecked: [] };
  let failures: FailingFile[] = [];
  if (after && after !== before) {
    const unreadable = new Set(syntaxErrors.map((error) => error.file));
    const paths = input.changedFiles.map((file) => file.path);
    const toCheck = filesToTypeCheck(before, paths, entities.length > 0 ? result.items : []).filter((file) => !unreadable.has(file));
    // Once a file does not parse, errors in the files that import it only repeat that.
    const checked = unreadable.size > 0 ? toCheck.filter((file) => paths.includes(file)) : toCheck;
    check = findNewCompilerErrors(before, after, checked, new Map(input.changedFiles.map((file) => [file.path, file.lines])), TYPE_CHECK_TIME_MS);
    if (check.unchecked.length > 0) {
      limitations.push({
        code: 'COMPILER_CHECK_SKIPPED',
        open: true,
        message: `The type check took too long, so ${check.unchecked.length} of ${checked.length} files that use the changed code were not checked for errors.`,
        locations: check.unchecked.slice(0, 12).map((file) => ({ file, line: 1 })),
      });
    }
    if (entities.length === 0 && check.findings.length > 0) {
      // Moving a declaration or removing a `@ts-ignore` changes no code, and can still break the file.
      const files = new Set(check.findings.map((finding) => finding.file));
      entities = input.changedFiles.filter((file) => files.has(file.path)).flatMap((file) => entitiesAt(before, file.path, file.lines, 'The code is the same, but its new order or the removed comment causes an error'));
      seeds = entities;
      result = propagate(before, after, seeds);
    }
    failures = findFailingFiles({
      before,
      after,
      changes: entities,
      removedFiles: input.changedFiles.filter((file) => file.status === 'deleted').map((file) => file.path),
      modifiedFiles: input.changedFiles.filter((file) => file.status === 'modified').map((file) => file.path),
      syntaxErrors,
      findings: check.failures,
    });
    if (failures.length > 0) result = propagate(before, after, seeds, failures);
  }
  limitations.push(...result.limitations);
  const compilerFindings: CompilerFinding[] = [
    ...syntaxErrors.map(({ file, line, isNewLine, message, snippet }) => ({ file, line, ...(isNewLine ? { isNewLine } : {}), code: 'Syntax error', message, snippet })),
    ...check.findings,
  ];
  let items = attachCompilerFindings(before, result.items, check.findings, entities);
  items = markBrokenConsumers(before, items, entities);
  items = withoutRepeatedFiles(markUnreachable(before.store, items, failures), failures);
  limitations.push(...collectLimitations(before, Boolean(after), entities, items));

  const direct = items.filter((item) => item.impact === 'DIRECT');
  const indirect = items.filter((item) => item.impact === 'INDIRECT');
  const testFilesWithCases = new Set(items.filter((item) => item.kind === 'test').map((item) => item.file));
  const affectedTests = items.filter((item) => item.isTest && (item.kind === 'test' || !testFilesWithCases.has(item.file)));
  const semanticChange = entities.length > 0;
  return {
    mode: input.mode,
    status: limitations.some((limitation) => limitation.open) ? 'partial' : 'complete',
    semanticChange,
    summary: summarize(input, entities, direct, indirect, compilerFindings, failures),
    changedFiles: input.changedFiles,
    changedEntities: entities.map(({ entity, change, newName, details, contractChange, lines }) => ({
      entityId: entity.id,
      name: entity.name,
      qualifiedName: entity.qualifiedName,
      kind: entity.kind,
      file: entity.file,
      line: entity.line,
      endLine: entity.endLine,
      exported: entity.exported,
      change,
      newName,
      details,
      contractChange,
      lines,
    })),
    direct,
    indirect,
    affectedFiles: groupByFile(input.changedFiles, entities, items),
    affectedApis: items.filter((item) => item.kind === 'route'),
    affectedTests,
    compilerFindings,
    loadFailures: describeFailures(failures),
    graph: buildResultGraph(entities, items),
    limitations,
    stats: {
      filesAnalyzed: before.files.filter(isAnalyzable).length,
      entities: before.store.entities.size,
      edges: before.store.edgeCount,
      graphBuildMs: before.buildMs,
      graphReused: input.reused,
      analysisMs: Date.now() - input.startedAt,
    },
  };
}

/** The innermost old entities the changed lines belong to. */
function entitiesAt(graph: RepositoryGraph, file: string, lines: LineChange[], detail: string): ChangedEntity[] {
  const found = new Map<string, ChangedEntity>();
  let previous = 1;
  for (const line of lines) {
    // An inserted line belongs to whatever surrounds it.
    const at = line.oldLine ?? previous;
    previous = at;
    const entity = graph.builder.entityAt(file, at) || graph.store.entities.get(`${file}#<module>`);
    if (!entity) continue;
    const known = found.get(entity.id) || { entity, change: 'body' as const, details: [detail], contractChange: true, lines: [] };
    known.lines.push(line);
    found.set(entity.id, known);
  }
  return Array.from(found.values());
}

function asDeleted(entity: CodeEntity): ChangedEntity {
  return { entity, change: 'deleted', details: [], contractChange: true, lines: [] };
}

/** A file that cannot be loaded is only an item of its own when nothing in it is listed. */
function withoutRepeatedFiles(items: ImpactItem[], failures: FailingFile[]): ImpactItem[] {
  const failing = new Set(failures.map((failure) => failure.file));
  const described = new Set(items.filter((item) => item.kind !== 'module').map((item) => item.file));
  return items.filter((item) => item.kind !== 'module' || !failing.has(item.file) || !described.has(item.file));
}

function describeFailures(failures: FailingFile[]): ChangeImpactAnalysis['loadFailures'] {
  return failures
    .filter((failure) => !failure.loader && !failure.removed)
    .slice(0, MAX_FAILURE_DETAILS)
    .map(({ file, kind, cause, line, chain, isEntry, isTest }) => ({ file, kind, cause, line, chain, isEntry, isTest }));
}

function filesToTypeCheck(graph: RepositoryGraph, changed: string[], items: ImpactItem[]): string[] {
  const files = new Set(changed);
  for (const item of items) if (item.depth === 1) files.add(item.file);
  // Importers can break without a resolvable reference, e.g. when an export disappears.
  for (const file of changed) {
    for (const edge of graph.store.incoming.get(`${file}#<module>`) || []) if (edge.kind === 'IMPORTS_MODULE') files.add(edge.file);
  }
  return Array.from(files);
}

function attachCompilerFindings(graph: RepositoryGraph, items: ImpactItem[], findings: CompilerFinding[], changes: ChangedEntity[]): ImpactItem[] {
  const byId = new Map(items.map((item) => [item.entityId, { ...item }]));
  const changedIds = new Set(changes.map((change) => change.entity.id));
  const changedFiles = new Set(changes.map((change) => change.entity.file));
  for (const finding of findings) {
    if (!finding.entityId || changedIds.has(finding.entityId)) continue;
    const message = `${finding.code} at ${finding.file}:${finding.line}: ${finding.message}`;
    const known = byId.get(finding.entityId);
    if (known) {
      known.effect = 'breaking';
      known.compilerErrors = [...(known.compilerErrors || []), message];
      continue;
    }
    const entity = graph.store.entities.get(finding.entityId);
    // Import statements are reported through the file; the code using them has its own error or item.
    if (!entity || entity.kind === 'import' || entity.kind === 'module') continue;
    const cause = changes.find((change) => change.entity.file === finding.file) || changes.find((change) => change.contractChange) || changes[0];
    const step = { entityId: entity.id, name: entity.qualifiedName, kind: entity.kind, file: entity.file, line: entity.line };
    byId.set(entity.id, {
      ...step,
      name: entity.name,
      qualifiedName: entity.qualifiedName,
      endLine: entity.endLine,
      impact: 'DIRECT',
      depth: 1,
      effect: 'breaking',
      confidence: changedFiles.size === 1 ? 'high' : 'medium',
      isTest: entity.isTest,
      reason: `${label(entity)} no longer type-checks at ${finding.file}:${finding.line}: ${finding.message}`,
      path: [
        {
          ...step,
          via: {
            kind: 'TYPE_REF',
            description: `fails to type-check after the change (${finding.code})`,
            file: finding.file,
            line: finding.line,
            snippet: finding.snippet,
            confidence: 'high',
          },
        },
        { entityId: cause.entity.id, name: cause.entity.qualifiedName, kind: cause.entity.kind, file: cause.entity.file, line: cause.entity.line },
      ],
      routePaths: entity.routePaths,
      httpMethod: entity.httpMethod,
      compilerErrors: [message],
    });
  }
  return Array.from(byId.values()).sort((a, b) => a.depth - b.depth || a.file.localeCompare(b.file) || a.line - b.line);
}

/**
 * JSON crossing the network is untyped, so a removed response field cannot be proven to break a client. A client
 * that names the removed field is flagged, everything else stays "behavioral".
 */
function markBrokenConsumers(graph: RepositoryGraph, items: ImpactItem[], changes: ChangedEntity[]): ImpactItem[] {
  const removed = new Map<string, string[]>();
  for (const change of changes) {
    const detail = change.details.find((text) => text.startsWith('Response no longer contains'));
    if (detail) removed.set(change.entity.id, Array.from(detail.matchAll(/`([^`]+)`/g), (match) => match[1].split('.').pop()!));
  }
  return items.map((item) => {
    const keys = removed.get(item.path[item.path.length - 1].entityId);
    // Only the code that makes the request holds the response; its callers may use the same name for something else.
    if (!keys || item.path[0].via?.kind !== 'HTTP_CALL') return item;
    for (const key of keys) {
      const line = findPropertyUse(graph, item, key);
      if (!line) continue;
      const evidence = `reads \`${key}\`, which the response no longer contains, at ${item.file}:${line} (matched by field name)`;
      return { ...item, effect: 'breaking' as const, reason: `${item.reason} It ${evidence}.` };
    }
    return item;
  });
}

function findPropertyUse(graph: RepositoryGraph, item: ImpactItem, key: string): number | undefined {
  const name = key.replace(/[^\w$]/g, '');
  if (!name) return undefined;
  const use = new RegExp(`[.]\\s*${name}\\b|[{,]\\s*${name}\\s*[,:}=]|['"\`]${name}['"\`]`);
  for (let line = item.line; line <= item.endLine; line++) if (use.test(graph.store.snippet(item.file, line))) return line;
  return undefined;
}

function groupByFile(changedFiles: ChangeImpactAnalysis['changedFiles'], changes: ChangedEntity[], items: ImpactItem[]): ChangeImpactAnalysis['affectedFiles'] {
  const files = new Map<string, ChangeImpactAnalysis['affectedFiles'][number]>();
  for (const file of changedFiles) files.set(file.path, { path: file.path, depth: 0, impact: 'CHANGED', entities: [], reason: 'Contains the change.' });
  for (const { entity } of changes) {
    const file = files.get(entity.file) || { path: entity.file, depth: 0, impact: 'CHANGED' as const, entities: [], reason: 'Contains the change.' };
    file.entities.push(entity.qualifiedName);
    files.set(entity.file, file);
  }
  for (const item of items) {
    const file = files.get(item.file) || { path: item.file, depth: item.depth, impact: item.impact, entities: [], reason: item.reason };
    file.entities.push(item.qualifiedName);
    files.set(item.file, file);
  }
  return Array.from(files.values()).sort((a, b) => a.depth - b.depth || a.path.localeCompare(b.path));
}

function buildResultGraph(changes: ChangedEntity[], items: ImpactItem[]): ChangeImpactAnalysis['graph'] {
  const nodes = new Map<string, ChangeImpactAnalysis['graph']['nodes'][number]>();
  for (const { entity } of changes) nodes.set(entity.id, { id: entity.id, role: 'CHANGED', depth: 0 });
  const edges = new Map<string, ChangeImpactAnalysis['graph']['edges'][number]>();
  for (const item of items) {
    nodes.set(item.entityId, { id: item.entityId, role: item.impact, depth: item.depth });
    for (let i = 0; i + 1 < item.path.length; i++) {
      const from = item.path[i];
      const to = item.path[i + 1];
      // A deleted class is shown as one node although its members have dependents of their own.
      if (!nodes.has(to.entityId) && i + 2 === item.path.length) nodes.set(to.entityId, { id: to.entityId, role: 'CHANGED', depth: 0 });
      // So is a file on the way that is not listed itself because the code in it is.
      const depth = item.depth - i - 1;
      if (!nodes.has(to.entityId)) nodes.set(to.entityId, { id: to.entityId, role: depth === 1 ? 'DIRECT' : 'INDIRECT', depth });
      if (from.via) edges.set(`${from.entityId}|${to.entityId}`, { from: from.entityId, to: to.entityId, ...from.via });
    }
  }
  const known = (id: string) => nodes.has(id);
  return { nodes: Array.from(nodes.values()), edges: Array.from(edges.values()).filter((edge) => known(edge.from) && known(edge.to)) };
}

function summarize(input: AssembleInput, changes: ChangedEntity[], direct: ImpactItem[], indirect: ImpactItem[], findings: CompilerFinding[], failures: FailingFile[]): string {
  if (changes.length === 0) {
    if (input.mode === 'described' && input.changedFiles.length === 0) return 'The target contains no code that this engine can analyse, so nothing is known about its dependents.';
    return input.changedFiles.some((file) => file.lines.length > 0)
      ? 'Only comments, formatting or the order of declarations changed. No code entity behaves differently, so nothing is affected.'
      : 'The two versions are identical.';
  }
  const names = changes.slice(0, 3).map((change) => label(change.entity));
  const removedFiles = input.changedFiles.filter((file) => file.status === 'deleted');
  const isWholeFile = removedFiles.length === 1 && input.changedFiles.length === 1;
  const what = isWholeFile ? `file \`${removedFiles[0].path}\`` : `${names.join(', ')}${changes.length > 3 ? ` and ${changes.length - 3} more` : ''}`;
  const verb = changes.every((change) => change.change === 'deleted') ? 'removed' : changes.every((change) => change.change === 'added') ? 'added' : 'changed';
  const reportedErrors = findings.length > 0 ? ` The checker reports ${count(findings.length, 'new error', 'new errors')}.` : '';
  const stopped = describeStops(failures);
  if (direct.length + indirect.length === 0) return `${capitalize(what)} ${verb}. No other code in the repository depends on it.${reportedErrors}${stopped}`;
  const breaking = [...direct, ...indirect].filter((item) => item.effect === 'breaking').length;
  return (
    `${capitalize(what)} ${verb}. ${count(direct.length, 'entity depends', 'entities depend')} on it directly and ${indirect.length} indirectly.` +
    (breaking > 0 ? ` ${count(breaking, 'dependent is', 'dependents are')} expected to break.` : '') +
    reportedErrors +
    stopped
  );
}

/** "3 files can no longer be loaded, including server.ts, where the program starts." */
function describeStops(failures: FailingFile[]): string {
  const files = failures.filter((failure) => !failure.loader && !failure.removed);
  if (files.length === 0) return '';
  const starts = files.filter((failure) => failure.isEntry && !failure.isTest).map((failure) => `\`${failure.file}\``);
  const shown = `${starts.slice(0, 2).join(' and ')}${starts.length > 2 ? ` and ${starts.length - 2} more` : ''}`;
  return ` ${count(files.length, 'file can', 'files can')} no longer be loaded${starts.length > 0 ? `, including ${shown}, which nothing imports: that is where a program or page starts` : ''}.`;
}

function count(value: number, singular: string, plural: string): string {
  return `${value} ${value === 1 ? singular : plural}`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
