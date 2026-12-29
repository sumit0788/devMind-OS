import { ChangedEntity, CodeEdge, CodeEntity, Confidence, ImpactItem, Limitation, PathStep } from './types.js';
import { GraphStore, weakest } from './graphStore.js';
import { FailingFile } from './loadFailures.js';
import { RepositoryGraph, eventListeners, settingReaders } from './repositoryGraph.js';
import { label } from './changeDetector.js';

/** What travels along an edge: a difference in runtime behaviour, or only in compile-time shape. */
type Mode = 'value' | 'type';

interface Visit {
  entity: CodeEntity;
  depth: number;
  mode: Mode;
  /** Confidence of the whole path up to here. */
  confidence: Confidence;
  /** Upper bound for everything reached through this visit. */
  ceiling: Confidence;
  parent?: Visit;
  edge?: CodeEdge;
  seed: ChangedEntity;
}

export interface PropagationResult {
  items: ImpactItem[];
  limitations: Limitation[];
}

const OBJECT_KINDS = new Set(['variable', 'property', 'model', 'enum']);

/**
 * Breadth-first search from the changed entities to everything that depends on them. The first visit to an entity
 * is along its shortest path, which is kept as the explanation; each entity is visited once, so cycles terminate.
 *
 * `failures` are the files that can no longer be loaded. They are followed last, so that code which uses the changed
 * code is explained by that use and not by the file it is in.
 */
export function propagate(before: RepositoryGraph, after: RepositoryGraph | null, changes: ChangedEntity[], failures: FailingFile[] = []): PropagationResult {
  const store = before.store;
  const limitations: Limitation[] = [];
  const visited = new Map<string, Visit>();
  const queue: Visit[] = [];
  const mocked: Limitation['locations'] = [];
  let typeOnlyStops = 0;

  const seedIds = new Set<string>();
  for (const change of changes) {
    const members = change.change === 'added' ? withDescendants(after?.store || store, change.entity) : withMembers(store, change);
    for (const entity of members) seedIds.add(entity.id);
  }

  const reach = (from: Visit, edge: CodeEdge, options: { confidence?: Confidence } = {}) => {
    const entity = store.entities.get(edge.from) || after?.store.entities.get(edge.from);
    if (!entity || seedIds.has(entity.id) || visited.has(entity.id)) return;

    if (entity.isTest) {
      const mocks = store.mocks.get(entity.file);
      const replaced = mocks && pathOf(from).find((step) => mocks.has(step.entity.file));
      if (replaced) {
        mocked.push({ file: entity.file, line: entity.line, snippet: `${entity.name} mocks ${replaced.entity.file}` });
        return;
      }
    }

    const mode: Mode = from.mode === 'type' || (entity.typeOnly && edge.kind === 'TYPE_REF') ? 'type' : 'value';
    const visit: Visit = {
      entity,
      depth: from.depth + 1,
      mode,
      confidence: weakest(weakest(from.ceiling, edge.confidence), options.confidence || 'high'),
      ceiling: weakest(weakest(from.ceiling, edge.confidence), edge.resultDiscarded ? 'low' : 'high'),
      parent: from,
      edge,
      seed: from.seed,
    };
    visited.set(entity.id, visit);
    queue.push(visit);
  };

  const roots: Visit[] = [];
  for (const change of changes) {
    if (change.change === 'added') {
      linkAddedEntity(before, after, change, reach);
      continue;
    }
    if (change.change !== 'deleted') linkNewEvents(before, after, change, reach);
    for (const entity of withMembers(store, change)) {
      roots.push({ entity, depth: 0, mode: entity.typeOnly ? 'type' : 'value', confidence: 'high', ceiling: 'high', seed: { ...change, entity } });
    }
  }
  for (const root of roots) expand(root, true);
  // Entities at the same depth are processed in discovery order; the queue grows while it is being read.
  let next = 0;
  const drain = () => {
    while (next < queue.length) expand(queue[next++], false);
  };
  drain();
  followFailures();
  drain();

  function followFailures() {
    const visits = new Map<FailingFile, Visit>();
    for (const failure of failures) {
      const parent = failure.parent && visits.get(failure.parent);
      const seed = changes.find((change) => change.entity.id === failure.origin.id) || { entity: failure.origin, change: 'deleted' as const, details: [], contractChange: true, lines: [] };
      const start: Visit = parent || { entity: failure.origin, depth: 0, mode: 'value', confidence: 'high', ceiling: 'high', seed };
      if (!failure.edge) {
        visits.set(failure, start);
      } else {
        const entity = failure.loader || store.entities.get(`${failure.file}#<module>`)!;
        const edge: CodeEdge = { ...failure.edge, from: entity.id, to: start.entity.id };
        const visit: Visit = visited.get(entity.id) || { entity, depth: start.depth + 1, mode: 'value', confidence: 'high', ceiling: 'high', parent: start, edge, seed: start.seed };
        visits.set(failure, visit);
        if (!visited.has(entity.id) && !seedIds.has(entity.id)) {
          visited.set(entity.id, visit);
          if (failure.loader) queue.push(visit);
        }
      }
      if (failure.removed || failure.loader) continue;
      const from = visits.get(failure)!;
      for (const entity of store.entitiesByFile.get(failure.file) || []) {
        const isStart = ['route', 'ui_route', 'test'].includes(entity.kind);
        const usedWithoutImport = (store.incoming.get(entity.id) || []).some((edge) => store.entities.get(edge.from)!.file !== failure.file && (['MOUNTED_BY', 'HTTP_CALL'].includes(edge.kind) || (edge.kind === 'EVENT' && !visited.has(edge.from))));
        if (!isStart && !usedWithoutImport) continue;
        const description = `is defined in \`${failure.file}\`, which can no longer be loaded`;
        reach(from, { from: entity.id, to: from.entity.id, kind: 'DEFINED_IN', file: entity.file, line: entity.line, snippet: entity.snippet, description, confidence: 'high' });
      }
    }
  }

  function expand(visit: Visit, isSeed: boolean) {
    const { entity } = visit;
    if (!isSeed && entity.isTest) return;
    if (!isSeed && visit.mode === 'type' && !entity.typeOnly) {
      if ((store.incoming.get(entity.id)?.length || 0) > 0) typeOnlyStops++;
      return;
    }
    for (const edge of store.incoming.get(entity.id) || []) {
      if (follows(edge, visit, isSeed)) reach(visit, edge);
    }

    // Whoever takes the whole object also gets the member that changed.
    let container = entity.containerId ? store.entities.get(entity.containerId) : undefined;
    const isMember = ['property', 'field', 'method'].includes(entity.kind);
    while (isMember && container && OBJECT_KINDS.has(container.kind)) {
      for (const edge of store.incoming.get(container.id) || []) {
        const usesWhole = !edge.partial && ['READS', 'REFERENCES', 'QUERIES', 'CALLS', 'CONTEXT_VALUE', 'EXTENDS'].includes(edge.kind);
        if (usesWhole) {
          reach(visit, { ...edge, description: `${edge.description}, which includes \`${entity.name}\`` }, { confidence: 'medium' });
        }
      }
      container = container.containerId ? store.entities.get(container.containerId) : undefined;
    }
    if (container?.kind === 'module' && !isMember && entity.exported) {
      for (const edge of store.incoming.get(container.id) || []) {
        if ((edge.kind === 'READS' || edge.kind === 'REFERENCES') && !edge.partial) reach(visit, edge, { confidence: 'medium' });
      }
    }

    if (isSeed && entity.kind === 'statement' && container?.kind === 'module') {
      const mutatesOwnState = (store.incoming.get(entity.id) || []).some((edge) => edge.kind === 'MUTATED_BY');
      if (!mutatesOwnState) reachImporters(visit, container.id);
    }
    if (isSeed && entity.kind === 'module') reachImporters(visit, entity.id);
  }

  /** Importing a module runs its top-level code; a type-only import does not. */
  function reachImporters(visit: Visit, moduleId: string) {
    for (const edge of store.incoming.get(moduleId) || []) if (edge.kind === 'IMPORTS_MODULE' && !edge.partial) reach(visit, edge);
  }

  if (mocked.length > 0) {
    limitations.push({
      code: 'MOCKED_DEPENDENCY',
      open: false,
      message: 'These tests replace the changed code (or a module on the way to it) with a mock, so they cannot detect this change.',
      locations: uniqueLocations(mocked),
    });
  }
  if (typeOnlyStops > 0) {
    limitations.push({
      code: 'TYPE_ERASURE',
      open: false,
      message:
        'A type-only declaration changed. Types do not exist at runtime, so impact is reported for the code that uses the type but not for that code\'s callers.',
    });
  }

  const items = Array.from(visited.values())
    .filter((visit) => !isStructural(visit.entity))
    .map((visit) => toItem(visit))
    .sort((a, b) => a.depth - b.depth || a.file.localeCompare(b.file) || a.line - b.line);
  return { items, limitations };
}

/** describe() blocks only group tests and `{ login }` only re-exports; what they lead to is reported instead. */
function isStructural(entity: CodeEntity): boolean {
  return Boolean(entity.forwards) || (entity.isTest && entity.kind === 'statement');
}

/** Deleting or replacing a container also removes its members, which have dependents of their own. */
function withMembers(store: GraphStore, change: ChangedEntity): CodeEntity[] {
  const { entity } = change;
  const includesMembers =
    change.change === 'unspecified' ||
    (change.change === 'deleted' && ['class', 'interface', 'enum', 'model', 'variable', 'type', 'property', 'module'].includes(entity.kind));
  return includesMembers ? withDescendants(store, entity) : [entity];
}

function withDescendants(store: GraphStore, entity: CodeEntity): CodeEntity[] {
  const result: CodeEntity[] = [];
  const add = (current: CodeEntity) => {
    result.push(current);
    store.children(current.id).forEach(add);
  };
  add(entity);
  return result;
}

function follows(edge: CodeEdge, visit: Visit, isSeed: boolean): boolean {
  const { seed, mode } = visit;
  const removed = isSeed && (seed.change === 'deleted' || seed.change === 'renamed' || seed.change === 'unspecified');
  switch (edge.kind) {
    case 'WRITES':
      // Whoever assigns a value is not affected by a different value, only by a different contract.
      return mode === 'type' || (isSeed && seed.contractChange);
    case 'CAPTURES': {
      if (!isSeed) return false;
      if (seed.change === 'deleted') return false;
      const [from, to] = edge.capturedRange || [0, 0];
      return seed.change === 'unspecified' || seed.lines.some((line) => line.oldLine !== undefined && line.oldLine >= from && line.oldLine <= to);
    }
    case 'MUTATED_BY':
      return isSeed;
    case 'IMPORTS_MODULE':
      return false;
    case 'TYPE_REF':
      return mode === 'type' || removed || (isSeed && seed.contractChange);
    default:
      return true;
  }
}

/** Changed code can start to send an event that something already waits for. */
function linkNewEvents(before: RepositoryGraph, after: RepositoryGraph | null, change: ChangedEntity, reach: (from: Visit, edge: CodeEdge) => void) {
  const { entity } = change;
  const root: Visit = { entity, depth: 0, mode: 'value', confidence: 'high', ceiling: 'high', seed: change };
  for (const sender of after?.store.eventSites || []) {
    if (sender.entityId === entity.id) for (const edge of eventListeners(before.store, sender)) reach(root, edge);
  }
}

/** A new entity has dependents only if changed code already uses it, or an import was waiting for it. */
function linkAddedEntity(
  before: RepositoryGraph,
  after: RepositoryGraph | null,
  change: ChangedEntity,
  reach: (from: Visit, edge: CodeEdge, options?: { confidence?: Confidence }) => void
) {
  const { entity } = change;
  const root: Visit = { entity, depth: 0, mode: entity.typeOnly ? 'type' : 'value', confidence: 'high', ceiling: 'high', seed: change };
  for (const edge of after?.store.incoming.get(entity.id) || []) {
    if (edge.kind !== 'IMPORTS_MODULE') reach(root, edge);
  }
  for (const setter of after?.store.appSettings || []) {
    if (setter.direction !== 'set' || setter.entityId !== entity.id) continue;
    for (const edge of settingReaders(before.store, setter.name, entity.id)) reach(root, edge);
  }
  linkNewEvents(before, after, change, reach);
  for (const site of before.store.unresolvedImports) {
    if (site.name !== `${entity.file}#${entity.name}` || !site.entityId) continue;
    reach(root, {
      from: site.entityId,
      to: entity.id,
      kind: 'IMPORT_BINDING',
      file: site.file,
      line: site.line,
      snippet: site.snippet,
      description: `imports \`${entity.name}\`, which did not exist before`,
      confidence: 'high',
    });
  }
}

function pathOf(visit: Visit): Visit[] {
  const path: Visit[] = [];
  let current: Visit | undefined = visit;
  while (current) {
    path.push(current);
    current = current.parent;
  }
  return path;
}

function toItem(visit: Visit): ImpactItem {
  const { entity, seed } = visit;
  const chain = pathOf(visit);
  const path: PathStep[] = chain.map((step) => ({
    entityId: step.entity.id,
    name: step.entity.qualifiedName,
    kind: step.entity.kind,
    file: step.entity.file,
    line: step.entity.line,
    via: step.edge && {
      kind: step.edge.kind,
      description: step.edge.description,
      file: step.edge.file,
      line: step.edge.line,
      snippet: step.edge.snippet,
      confidence: step.edge.confidence,
    },
  }));

  const removed = seed.change === 'deleted' || seed.change === 'renamed';
  const refersByName = !['MUTATED_BY', 'IMPLEMENTED_BY', 'TEST_SETUP', 'MOUNTED_BY', 'CAPTURES', 'EVENT'].includes(visit.edge!.kind);
  const effect: ImpactItem['effect'] =
    // An element without its CSS rule still works; it only looks different.
    visit.depth === 1 && removed && refersByName && seed.entity.kind !== 'style' ? 'breaking' : visit.mode === 'type' ? 'type' : 'behavioral';

  const edge = visit.edge!;
  // "imports X, which can no longer be loaded at a.ts:3" would say the wrong thing.
  const at = /no longer be loaded/.test(edge.description) ? `(${edge.file}:${edge.line})` : `at ${edge.file}:${edge.line}`;
  const seedFailed = chain.some((step) => /no longer be loaded|would be removed/.test(step.edge?.description || ''));
  const reason =
    visit.depth === 1
      ? `${capitalize(label(entity))} ${edge.description} ${at}.`
      : `${capitalize(label(entity))} ${edge.description} ${at}; that is affected because ${seedFailed ? 'of the change to' : 'it depends on'} ${label(seed.entity)}${visit.depth > 2 ? `, ${visit.depth - 1} steps away` : ''}.`;

  return {
    entityId: entity.id,
    name: entity.name,
    qualifiedName: entity.qualifiedName,
    kind: entity.kind,
    file: entity.file,
    line: entity.line,
    endLine: entity.endLine,
    impact: visit.depth === 1 ? 'DIRECT' : 'INDIRECT',
    depth: visit.depth,
    effect,
    confidence: visit.confidence,
    isTest: entity.isTest,
    reason,
    path,
    routePaths: entity.routePaths,
    httpMethod: entity.httpMethod,
  };
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function uniqueLocations(locations: NonNullable<Limitation['locations']>): NonNullable<Limitation['locations']> {
  return Array.from(new Map(locations.map((item) => [`${item.file}:${item.line}`, item])).values());
}
