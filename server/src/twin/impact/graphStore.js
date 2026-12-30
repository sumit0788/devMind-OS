import path from 'path';
import { isTestFile } from './sourceFiles.js';

const CONFIDENCE_ORDER = { low: 0, medium: 1, high: 2 };

export function weakest(a, b) {
  return CONFIDENCE_ORDER[a] <= CONFIDENCE_ORDER[b] ? a : b;
}

export const WILDCARD = '\u0001';

/** Mutable graph under construction. */
export class GraphStore {
  entities = new Map();
  incoming = new Map();
  outgoing = new Map();
  entitiesByFile = new Map();
  parseErrors = [];
  unresolvedCalls = [];
  unresolvedImports = [];
  dynamicAccesses = [];
  dynamicImports = [];
  eventSites = [];
  appSettings = [];
  unmountedRoutes = [];
  /** Imports of packages from node_modules; `name` is the module specifier. */
  packageImports = [];
  /** CSS class name -> rules that style it. */
  styleClasses = new Map();
  /** Rules that apply without a class name. */
  globalStyles = [];
  /** Custom properties and keyframes that a rule defines and uses. */
  styleSymbols = [];
  unmatchedHttpCalls = [];
  mocks = new Map();
  httpCalls = [];

  edgeIndex = new Map();
  lineCache = new Map();

  setSource(file, text) {
    this.lineCache.set(file, text.split('\n'));
  }

  snippet(file, line) {
    return (this.lineCache.get(file)?.[line - 1] || '').trim().slice(0, 200);
  }

  addEntity(input) {
    const qualifiedName =
      input.container && input.container.kind !== 'module' ? `${input.container.qualifiedName}.${input.name}` : input.name;
    const baseId = `${input.file}#${input.kind === 'module' ? '<module>' : qualifiedName}`;
    let id = baseId;
    for (let n = 2; this.entities.has(id); n++) id = `${baseId}~${n}`;
    const entity = {
      id,
      kind: input.kind,
      name: input.name,
      qualifiedName,
      file: input.file,
      line: input.line,
      endLine: input.endLine,
      exported: Boolean(input.exported),
      isTest: isTestFile(input.file),
      containerId: input.container?.id,
      snippet: this.snippet(input.file, input.line),
      typeOnly: Boolean(input.typeOnly),
      httpMethod: input.httpMethod,
    };
    this.entities.set(id, entity);
    const siblings = this.entitiesByFile.get(input.file);
    if (siblings) siblings.push(entity);
    else this.entitiesByFile.set(input.file, [entity]);
    return entity;
  }

  addModule(file, lineCount) {
    return this.addEntity({ kind: 'module', name: path.posix.basename(file), file, line: 1, endLine: lineCount });
  }

  addEdge(edge) {
    if (edge.from === edge.to || !this.entities.has(edge.from) || !this.entities.has(edge.to)) return;
    const key = `${edge.from}|${edge.to}|${edge.kind}`;
    const existing = this.edgeIndex.get(key);
    if (existing) {
      // One strong use is enough: a second, weaker use must not hide it.
      if (edge.kind === 'IMPORTS_MODULE' && ((existing.partial && !edge.partial) || (existing.lazy && !edge.lazy && !edge.partial))) {
        Object.assign(existing, { file: edge.file, line: edge.line, snippet: edge.snippet ?? this.snippet(edge.file, edge.line), specifier: edge.specifier, lazy: edge.lazy });
      }
      existing.partial = existing.partial && edge.partial;
      existing.resultDiscarded = existing.resultDiscarded && edge.resultDiscarded;
      if (CONFIDENCE_ORDER[edge.confidence] > CONFIDENCE_ORDER[existing.confidence]) existing.confidence = edge.confidence;
      if (edge.capturedRange && existing.capturedRange) {
        existing.capturedRange = [
          Math.min(existing.capturedRange[0], edge.capturedRange[0]),
          Math.max(existing.capturedRange[1], edge.capturedRange[1]),
        ];
      }
      return;
    }
    const stored = { ...edge, snippet: edge.snippet ?? this.snippet(edge.file, edge.line) };
    this.edgeIndex.set(key, stored);
    push(this.incoming, edge.to, stored);
    push(this.outgoing, edge.from, stored);
  }

  get edgeCount() {
    return this.edgeIndex.size;
  }

  children(entityId) {
    const entity = this.entities.get(entityId);
    if (!entity) return [];
    return (this.entitiesByFile.get(entity.file) || []).filter((candidate) => candidate.containerId === entityId);
  }
}

function push(map, key, value) {
  const list = map.get(key);
  if (list) list.push(value);
  else map.set(key, [value]);
}
