import path from 'path';
import { CodeEntity, EntityKind, FileChange } from './types.js';
import { RepositoryGraph } from './repositoryGraph.js';
import { toPosix } from './sourceFiles.js';

export interface DescribedChangeInput {
  /** Repository path, unique file name, or an entity id. Authoritative: it is never replaced by a guess. */
  targetId?: string;
  fileName?: string;
  symbol?: string;
  description: string;
  operation: string;
  /** Name the description explicitly points at, e.g. `X` in "rename X to Y". */
  targetText?: string;
  newName?: string;
  wantsFile: boolean;
}

export interface TargetCandidate {
  type: string;
  name: string;
  filePath: string;
  line: number;
  confidence: number;
  reason: string;
}

export type DescribedTarget =
  | { type: 'symbol' | 'route' | 'dependency'; entities: CodeEntity[]; name: string; reason: string; confidence: number }
  | { type: 'file'; file: string; name: string; reason: string; confidence: number }
  | { type: 'unresolved'; reason: string; candidates: TargetCandidate[] };

const NAMEABLE = new Set<EntityKind>(['function', 'component', 'hook', 'class', 'method', 'variable', 'interface', 'type', 'enum', 'model']);
const MEMBERS = new Set<EntityKind>(['property', 'field', 'package', 'style']);
/** Words of the request itself. They only count as a name when quoted. */
const STOP_WORDS = new Set(
  ('add change changes changing delete deleted remove removed rename renamed replace modify update refactor extract split simulate ' +
    'function class component service route endpoint file module dependency package library database response contract payload api app ' +
    'auth authentication from to the this that these with without and or of in on for by at is are be it its what which will affected ' +
    'show see new old name value type return returned returns line method hook symbol variable field model schema page code use used using').split(' ')
);

export function resolveDescribedChange(graph: RepositoryGraph, input: DescribedChangeInput): DescribedTarget {
  const explicit = (input.fileName || input.targetId || '').trim();
  let scope: string | undefined;
  if (explicit) {
    const resolved = resolveExplicit(graph, explicit);
    if (typeof resolved !== 'string') return resolved;
    scope = resolved;
  }

  const entities = scope ? graph.store.entitiesByFile.get(scope) || [] : Array.from(graph.store.entities.values());
  const description = scope ? input.description.split(scope).join(' ').split(path.posix.basename(scope)).join(' ') : input.description;

  if (input.symbol) {
    const wanted = input.symbol.trim();
    const matches = entities.filter((entity) => isNamed(entity) && (entity.name === wanted || entity.qualifiedName === wanted));
    return single(matches, `named \`${wanted}\``) || unresolved(graph, `No declaration named "${wanted}" exists${scope ? ` in ${scope}` : ' in the repository'}.`, [wanted]);
  }

  const lineTarget = matchSourceLine(graph, entities, description, scope);
  if (lineTarget) return lineTarget;

  const routes = matchRoutes(entities, description);
  if (routes) return routes;

  const quoted = Array.from(description.matchAll(/[`'"“”]([^`'"“”]+)[`'"“”]/g), (match) => match[1].trim());
  const words = description.match(/[A-Za-z_$][\w$]*(?:[.-][\w$]+)*/g) || [];
  const pointed = input.targetText && !STOP_WORDS.has(input.targetText.toLowerCase()) ? input.targetText : undefined;
  const names = pointed ? [pointed] : Array.from(new Set([...quoted, ...words.filter((word) => !STOP_WORDS.has(word.toLowerCase()))]));

  for (const exact of [true, false]) {
    for (const name of names) {
      const same = (value: string) => (exact ? value === name : value.toLowerCase() === name.toLowerCase());
      const matches = entities.filter(
        (entity) => (NAMEABLE.has(entity.kind) || ((scope || name === pointed) && MEMBERS.has(entity.kind))) && (same(entity.name) || same(entity.qualifiedName) || (entity.kind === 'style' && same(entity.name.replace(/^\./, ''))))
      );
      const target = single(matches, `named \`${name}\``);
      if (target) return target;
    }
  }

  const imports = entities.filter((entity) => entity.kind === 'import');
  for (const name of names) {
    // `cookieParser` in this file, or the package `cookie-parser` anywhere.
    const packageImports = imports.filter((entity) => entity.name.replace(/^(import|require|from)\s+/, '').split(/\s/)[0] === name);
    if (packageImports.length > 0) return { type: 'dependency', entities: packageImports, name, confidence: 1, reason: `${packageImports.length} file(s) import \`${name}\`.` };
    const binding = scope && imports.find((entity) => bindsName(graph, entity, name));
    if (binding) return { type: 'symbol', entities: [binding], name: binding.name, confidence: 1, reason: `\`${name}\` is imported at ${binding.file}:${binding.line}.` };
  }

  // `loginUser` is clearly meant as a name, so falling back to the whole file would answer a different question.
  const missing = names.filter((name) => quoted.includes(name) || /^[a-z_$][a-z\d$]*[A-Z_]/.test(name));
  if (scope && !pointed && (missing.length === 0 || /\b(add|create|introduce)\b/i.test(description))) {
    return { type: 'file', file: scope, name: path.posix.basename(scope), confidence: 0.5, reason: `The request names no declaration in ${scope}, so the whole file is treated as changed.` };
  }
  if (scope && input.wantsFile) return { type: 'file', file: scope, name: path.posix.basename(scope), confidence: 1, reason: `Exact file ${scope}.` };
  if (!scope && input.wantsFile && pointed) {
    const resolved = resolveExplicit(graph, pointed);
    return typeof resolved === 'string'
      ? { type: 'file', file: resolved, name: path.posix.basename(resolved), confidence: 1, reason: `Exact file ${resolved}.` }
      : resolved;
  }
  return unresolved(
    graph,
    names.length > 0
      ? `Nothing named ${names.map((name) => `"${name}"`).join(', ')} exists ${scope ? `in ${scope}` : 'in the repository'}. No substitute was chosen.`
      : 'The request does not name a file, function, route or package.',
    names
  );
}

function isNamed(entity: CodeEntity): boolean {
  return NAMEABLE.has(entity.kind) || MEMBERS.has(entity.kind);
}

function bindsName(graph: RepositoryGraph, entity: CodeEntity, name: string): boolean {
  const lines = (graph.project.sourceFile(entity.file)?.text || graph.texts.get(entity.file) || '').split('\n').slice(entity.line - 1, entity.endLine);
  const clause = lines.join(' ').replace(/(from\s+['"].*|require\s*\(.*)$/, '');
  return new RegExp(`(^|[^\\w$])${name.replace(/[$]/g, '\\$&').replace(/[.-]/g, '\\$&')}([^\\w$]|$)`).test(clause);
}

function resolveExplicit(graph: RepositoryGraph, target: string): string | DescribedTarget {
  const normalized = toPosix(target).replace(/^\.\//, '');
  const entity = graph.store.entities.get(normalized) || legacyTarget(graph, normalized);
  if (entity) {
    const type = entity.kind === 'route' ? 'route' : 'symbol';
    return { type, entities: [entity], name: entity.qualifiedName, confidence: 1, reason: 'Exact target id.' };
  }
  if (normalized.startsWith('pkg:')) {
    const name = normalized.slice(4);
    const imports = Array.from(graph.store.entities.values()).filter(
      (item) => item.kind === 'import' && (item.name === `import ${name}` || item.name.startsWith(`import ${name}/`) || item.name === `require ${name}`)
    );
    return imports.length > 0
      ? { type: 'dependency', entities: imports, name, confidence: 1, reason: `${imports.length} file(s) import \`${name}\`.` }
      : unresolved(graph, `No source file imports the package "${name}".`, []);
  }
  if (graph.files.includes(normalized)) return normalized;
  const base = path.posix.basename(normalized).toLowerCase();
  const matches = graph.files.filter((file) => path.posix.basename(file).toLowerCase() === base && file.toLowerCase().endsWith(normalized.toLowerCase()));
  if (matches.length === 1) return matches[0];
  return {
    type: 'unresolved',
    reason:
      matches.length > 1
        ? `"${target}" matches ${matches.length} files. Use the full path of the one you mean.`
        : `The file "${target}" does not exist in the repository. No substitute was chosen.`,
    candidates: matches.slice(0, 20).map((file) => ({ type: 'file', name: path.posix.basename(file), filePath: file, line: 1, confidence: 0, reason: 'Same file name' })),
  };
}

/** Node ids produced by the architecture graph: `symbol:<file>:<name>:<line>` and `route:<file>:<line>:<method>:<path>`. */
function legacyTarget(graph: RepositoryGraph, id: string): CodeEntity | undefined {
  const symbol = id.match(/^symbol:(.+):([^:]+):(\d+)$/);
  if (symbol) {
    const matches = (graph.store.entitiesByFile.get(symbol[1]) || []).filter((entity) => entity.name === symbol[2]);
    return matches.find((entity) => entity.line === Number(symbol[3])) || matches[0];
  }
  const route = id.match(/^route:(.+?):(\d+):/);
  return route
    ? (graph.store.entitiesByFile.get(route[1]) || []).find((entity) => ['route', 'middleware', 'ui_route'].includes(entity.kind) && entity.line === Number(route[2]))
    : undefined;
}

function single(matches: CodeEntity[], what: string): DescribedTarget | undefined {
  const source = matches.filter((entity) => !entity.isTest);
  const pool = source.length > 0 ? source : matches;
  if (pool.length === 0) return undefined;
  if (pool.length === 1) {
    return { type: 'symbol', entities: pool, name: pool[0].qualifiedName, confidence: 1, reason: `The only declaration ${what} (${pool[0].file}:${pool[0].line}).` };
  }
  return {
    type: 'unresolved',
    reason: `${pool.length} declarations are ${what}. Choose the file that contains the one you mean.`,
    candidates: pool.slice(0, 20).map((entity) => ({
      type: entity.kind,
      name: entity.qualifiedName,
      filePath: entity.file,
      line: entity.line,
      confidence: 0,
      reason: 'Same name',
    })),
  };
}

function matchSourceLine(graph: RepositoryGraph, entities: CodeEntity[], description: string, scope?: string): DescribedTarget | undefined {
  const numbered = scope && description.match(/\bline\s+(\d+)\b/i);
  const locate = (file: string, line: number, reason: string): DescribedTarget | undefined => {
    const inner = entities
      .filter((entity) => entity.file === file && entity.kind !== 'module' && entity.line <= line && entity.endLine >= line)
      .sort((a, b) => a.endLine - a.line - (b.endLine - b.line))[0];
    return inner && { type: inner.kind === 'route' ? 'route' : 'symbol', entities: [inner], name: inner.qualifiedName, confidence: 1, reason };
  };
  if (numbered) {
    const target = locate(scope!, Number(numbered[1]), `Line ${numbered[1]} of ${scope} belongs to it.`);
    if (target) return target;
  }

  const normalize = (text: string) => text.replace(/\s+/g, ' ').trim();
  const request = normalize(description);
  if (!/[=(){};]/.test(request)) return undefined;
  const hits: { file: string; line: number }[] = [];
  for (const file of scope ? [scope] : graph.files) {
    const text = graph.project.sourceFile(file)?.text || graph.texts.get(file);
    text?.split('\n').forEach((line, index) => {
      const source = normalize(line);
      if (source.length >= 12 && /[=(){};]/.test(source) && request.includes(source)) hits.push({ file, line: index + 1 });
    });
  }
  if (hits.length === 1) return locate(hits[0].file, hits[0].line, `The quoted source line is ${hits[0].file}:${hits[0].line}.`);
  if (hits.length < 2) return undefined;
  return {
    type: 'unresolved',
    reason: `The quoted source line occurs ${hits.length} times. Choose the file that contains the one you mean.`,
    candidates: hits.slice(0, 20).map((hit) => ({ type: 'line', name: `line ${hit.line}`, filePath: hit.file, line: hit.line, confidence: 0, reason: 'Same source line' })),
  };
}

function matchRoutes(entities: CodeEntity[], description: string): DescribedTarget | undefined {
  const routePath = description.match(/(?:^|\s)[`'"]?(\/[\w/:.{}<>*-]*)/)?.[1]?.replace(/(.)\/$/, '$1');
  if (!routePath) return undefined;
  const method = description.match(/\b(GET|POST|PUT|PATCH|DELETE)\b/)?.[1];
  const all = entities.filter((entity) => entity.kind === 'route' && (!method || entity.httpMethod === method));
  const exact = all.filter((entity) => entity.routePaths?.includes(routePath));
  const matches = exact.length > 0 ? exact : all.filter((entity) => entity.routePaths?.some((item) => item.endsWith(routePath)));
  if (matches.length === 0) return undefined;
  if (matches.length === 1) return { type: 'route', entities: matches, name: matches[0].name, confidence: 1, reason: `The only route at ${routePath}.` };
  return {
    type: 'unresolved',
    reason: `${matches.length} routes match "${routePath}". Name the HTTP method or the full path.`,
    candidates: matches.slice(0, 20).map((entity) => ({
      type: 'route',
      name: `${entity.httpMethod} ${entity.routePaths?.[0]}`,
      filePath: entity.file,
      line: entity.line,
      confidence: 0,
      reason: 'Route path matches',
    })),
  };
}

function unresolved(graph: RepositoryGraph, reason: string, names: string[]): DescribedTarget {
  const candidates: TargetCandidate[] = [];
  for (const name of names) {
    const wanted = name.toLowerCase();
    if (wanted.length < 4) continue;
    for (const entity of graph.store.entities.values()) {
      if (candidates.length >= 8) break;
      const own = entity.name.toLowerCase();
      if (NAMEABLE.has(entity.kind) && !entity.isTest && own.length >= 4 && (own.includes(wanted) || wanted.includes(own))) {
        candidates.push({ type: entity.kind, name: entity.qualifiedName, filePath: entity.file, line: entity.line, confidence: 0, reason: 'Similar name' });
      }
    }
  }
  return { type: 'unresolved', reason, candidates };
}

/** Turns "rename X to Y" and "remove X" into the edit itself, so the real comparison and type check apply. */
export function synthesizeEdit(graph: RepositoryGraph, target: DescribedTarget, input: DescribedChangeInput): FileChange | undefined {
  if (target.type === 'file') {
    if (input.operation !== 'remove' || !input.wantsFile) return undefined;
    return { path: target.file, before: textOf(graph, target.file), after: null };
  }
  if (target.type === 'unresolved' || target.entities.length !== 1) return undefined;
  const [entity] = target.entities;
  const before = textOf(graph, entity.file);
  const lines = before.split('\n');

  if (input.operation === 'rename' && input.newName && isNamed(entity) && /^[\w$]+$/.test(input.newName)) {
    const pattern = new RegExp(`(^|[^\\w$])${entity.name.replace(/\$/g, '\\$')}(?![\\w$])`);
    for (let index = entity.line - 1; index < entity.endLine; index++) {
      if (!pattern.test(lines[index])) continue;
      lines[index] = lines[index].replace(pattern, (_, lead) => `${lead}${input.newName}`);
      return { path: entity.file, before, after: lines.join('\n') };
    }
    return undefined;
  }
  if (input.operation === 'remove') {
    lines.splice(entity.line - 1, entity.endLine - entity.line + 1);
    return { path: entity.file, before, after: lines.join('\n') };
  }
  return undefined;
}

function textOf(graph: RepositoryGraph, file: string): string {
  return graph.project.sourceFile(file)?.text ?? graph.texts.get(file) ?? graph.resources.get(file) ?? '';
}
