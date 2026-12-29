import { ChangedEntity, CodeEntity, EntityChangeType, EntityDetail, EntityKind, LineChange } from './types.js';
import { RepositoryGraph, describeEntity, isResource } from './repositoryGraph.js';
import { PYTHON_EXTENSIONS } from './sourceFiles.js';

/** Entities whose name is derived from their code, so editing them also changes their id. */
const UNNAMED_KINDS = new Set<EntityKind>(['statement', 'import', 'route', 'middleware', 'test', 'ui_route']);
const RENAME_SIMILARITY = 0.6;
/** Below this many tokens similarity is meaningless: `id: string` resembles every other string field. */
const SMALL_ENTITY_TOKENS = 12;

/**
 * Compares two versions of a file entity by entity. Because tokens are compared rather than text, moving a
 * function, reformatting it or editing a comment is not reported as a change.
 */
export function detectEntityChanges(
  before: RepositoryGraph,
  after: RepositoryGraph,
  file: string,
  lines: LineChange[]
): ChangedEntity[] {
  const oldEntities = before.store.entitiesByFile.get(file) || [];
  const newEntities = after.store.entitiesByFile.get(file) || [];
  const newById = new Map(newEntities.map((entity) => [entity.id, entity]));
  const details = new Map<CodeEntity, EntityDetail>();
  const detail = (graph: RepositoryGraph, entity: CodeEntity) => {
    let result = details.get(entity);
    if (!result) details.set(entity, (result = describeEntity(graph, entity)));
    return result;
  };

  const pairs = new Map<CodeEntity, CodeEntity>();
  for (const entity of oldEntities) {
    const match = newById.get(entity.id);
    if (match) pairs.set(entity, match);
  }
  const taken = new Set(pairs.values());
  const isModifiedPair = (a: CodeEntity, b: CodeEntity) =>
    lines.some((line) => line.type === 'modified' && within(a, line.oldLine) && within(b, line.newLine));

  // Outer entities come first, so children of a renamed class are matched through the renamed parent.
  for (const entity of oldEntities) {
    if (pairs.has(entity)) continue;
    const container = entity.containerId ? before.store.entities.get(entity.containerId) : undefined;
    const newContainer = container && pairs.get(container);
    if (!newContainer) continue;
    const candidates = newEntities.filter(
      (candidate) => !taken.has(candidate) && candidate.containerId === newContainer.id && sameKindFamily(candidate.kind, entity.kind)
    );
    let best: { candidate: CodeEntity; score: number } | undefined;
    for (const candidate of candidates) {
      if (candidate.name === entity.name) {
        best = { candidate, score: 2 };
        break;
      }
      const a = withoutName(detail(before, entity), entity);
      const b = withoutName(detail(after, candidate), candidate);
      const aligned = isModifiedPair(entity, candidate);
      const score = similarity(a, b) + (aligned ? 0.1 : 0);
      const accepted = UNNAMED_KINDS.has(entity.kind)
        ? aligned
        : Math.max(a.length, b.length) < SMALL_ENTITY_TOKENS
          ? aligned && similarity(a, b) >= RENAME_SIMILARITY
          : similarity(a, b) >= RENAME_SIMILARITY;
      if (accepted && (!best || score > best.score)) best = { candidate, score };
    }
    if (best) {
      pairs.set(entity, best.candidate);
      taken.add(best.candidate);
    }
  }

  const changes: ChangedEntity[] = [];
  const deleted = new Set<string>();
  for (const entity of oldEntities) {
    const match = pairs.get(entity);
    if (match) {
      const change = compare(entity, match, detail(before, entity), detail(after, match), before);
      if (change) changes.push(change);
    } else if (entity.kind !== 'module' || isResource(entity.file)) {
      deleted.add(entity.id);
      // Members of a deleted container disappear with it.
      if (entity.containerId && deleted.has(entity.containerId)) continue;
      changes.push(changeOf(entity, 'deleted', [`${label(entity)} was deleted`], !['statement', 'style'].includes(entity.kind)));
    }
  }
  const added = new Set<string>();
  for (const entity of newEntities) {
    if (taken.has(entity) || entity.kind === 'module') continue;
    added.add(entity.id);
    if (entity.containerId && added.has(entity.containerId)) continue;
    // The imports of a new file say nothing about the change that its declarations do not.
    if (oldEntities.length === 0 && entity.kind === 'import') continue;
    changes.push(changeOf(entity, 'added', [`${label(entity)} was added`], false));
  }

  assignLines(changes, lines, new Map(Array.from(pairs, ([a, b]) => [a.id, b])));
  return changes;
}

function changeOf(entity: CodeEntity, change: EntityChangeType, details: string[], contractChange: boolean, newName?: string): ChangedEntity {
  return { entity, change, details, contractChange, newName, lines: [] };
}

function compare(
  entity: CodeEntity,
  match: CodeEntity,
  oldDetail: EntityDetail,
  newDetail: EntityDetail,
  graph: RepositoryGraph
): ChangedEntity | undefined {
  const renamed = !UNNAMED_KINDS.has(entity.kind) && entity.name !== match.name;
  if (!renamed && oldDetail.tokens.join('\u0000') === newDetail.tokens.join('\u0000')) return undefined;

  const details: string[] = [];
  let contractChange = false;
  let change: EntityChangeType = 'body';

  if (entity.exported && !match.exported) {
    details.push(`\`${entity.name}\` is no longer exported`);
    contractChange = true;
  }

  if (entity.kind === 'route') {
    if (entity.name !== match.name) {
      details.push(`Route contract changed from ${entity.name} to ${match.name}`);
      return changeOf(entity, 'renamed', details, true, match.name);
    }
  } else if (entity.kind === 'middleware' && entity.name !== match.name) {
    details.push(`Registration changed from \`${entity.name}\` to \`${match.name}\``);
    contractChange = true;
  } else if (oldDetail.signature && newDetail.signature) {
    const signature = compareSignatures(entity, oldDetail, newDetail);
    details.push(...signature.details);
    contractChange ||= signature.contractChange;
    if (signature.details.length > 0) change = 'signature';
  } else if (entity.typeOnly || entity.kind === 'model' || entity.kind === 'field') {
    change = 'type';
    contractChange = true;
    if (oldDetail.valueType && newDetail.valueType && oldDetail.valueType !== newDetail.valueType && !renamed) {
      details.push(`Type changed from \`${clip(oldDetail.valueType)}\` to \`${clip(newDetail.valueType)}\``);
    }
  } else if (['variable', 'property', 'enum'].includes(entity.kind)) {
    change = 'value';
    // The type of an object changes whenever a member does; the member itself reports that.
    const isLeaf = graph.store.children(entity.id).length === 0;
    if (isLeaf && oldDetail.valueType && newDetail.valueType && oldDetail.valueType !== newDetail.valueType) {
      details.push(`Type changed from \`${clip(oldDetail.valueType)}\` to \`${clip(newDetail.valueType)}\``);
      contractChange = true;
    } else if (!renamed) {
      details.push(`Value of \`${entity.qualifiedName}\` changed`);
    }
  }

  if (entity.kind === 'package') {
    change = 'value';
    if (!renamed) details.push(`Version changed from \`${oldDetail.valueType}\` to \`${newDetail.valueType}\``);
  } else if (entity.kind === 'style' && !renamed) details.push(`The declarations of \`${entity.name}\` changed`);
  else if (entity.kind === 'module') details.push(`The contents of \`${entity.file}\` changed`);

  const removedKeys = oldDetail.responseKeys.filter((key) => !newDetail.responseKeys.includes(key));
  const addedKeys = newDetail.responseKeys.filter((key) => !oldDetail.responseKeys.includes(key));
  if (removedKeys.length > 0) {
    details.push(`Response no longer contains ${removedKeys.map((key) => `\`${key}\``).join(', ')}`);
    contractChange = true;
  }
  if (addedKeys.length > 0) details.push(`Response now contains ${addedKeys.map((key) => `\`${key}\``).join(', ')}`);

  if (renamed) {
    details.unshift(`Renamed from \`${entity.name}\` to \`${match.name}\``);
    return changeOf(entity, 'renamed', details, true, match.name);
  }
  if (details.length === 0) {
    details.push(entity.kind === 'import' ? `Import changed to \`${match.snippet}\`` : `The code of ${label(entity)} changed; its signature did not`);
  }
  return changeOf(entity, change, details, contractChange);
}

function compareSignatures(entity: CodeEntity, oldDetail: EntityDetail, newDetail: EntityDetail): { details: string[]; contractChange: boolean } {
  const before = oldDetail.signature!;
  const after = newDetail.signature!;
  const details: string[] = [];
  let contractChange = false;
  const keywordCalls = PYTHON_EXTENSIONS.test(entity.file);

  for (let i = 0; i < Math.max(before.params.length, after.params.length); i++) {
    const a = before.params[i];
    const b = after.params[i];
    if (a && !b) {
      details.push(`Parameter \`${a.name}\` was removed`);
      contractChange = true;
    } else if (!a && b) {
      details.push(`${b.optional ? 'Optional' : 'Required'} parameter \`${b.name}\` was added`);
      contractChange ||= !b.optional;
    } else if (a && b) {
      if (a.destructuredKeys && b.destructuredKeys) {
        const removed = a.destructuredKeys.filter((key) => !b.destructuredKeys!.includes(key));
        const added = b.destructuredKeys.filter((key) => !a.destructuredKeys!.includes(key));
        if (removed.length > 0) {
          details.push(`No longer reads ${removed.map((key) => `\`${key}\``).join(', ')} from its options object`);
          contractChange = true;
        }
        if (added.length > 0) {
          details.push(`Now reads ${added.map((key) => `\`${key}\``).join(', ')} from its options object`);
          contractChange = true;
        }
      } else if (a.name !== b.name) {
        details.push(
          `Parameter \`${a.name}\` was renamed to \`${b.name}\`${keywordCalls ? '; keyword arguments using the old name break' : ' (callers pass it by position)'}`
        );
        contractChange ||= keywordCalls;
      }
      if (a.type !== b.type) {
        details.push(`Type of parameter \`${b.name}\` changed from \`${clip(a.type)}\` to \`${clip(b.type)}\``);
        contractChange = true;
      }
      if (a.optional && !b.optional) {
        details.push(`Parameter \`${b.name}\` became required`);
        contractChange = true;
      }
    }
  }
  if (before.returnType !== after.returnType) {
    details.push(`Return type changed from \`${clip(before.returnType)}\` to \`${clip(after.returnType)}\``);
    contractChange = true;
  }
  return { details, contractChange };
}

/** Gives each changed line to the innermost changed entity that contains it. */
function assignLines(changes: ChangedEntity[], lines: LineChange[], newVersions: Map<string, CodeEntity>) {
  for (const line of lines) {
    let owner: ChangedEntity | undefined;
    let size = Infinity;
    for (const change of changes) {
      const isAdded = change.change === 'added';
      const current = isAdded ? change.entity : newVersions.get(change.entity.id);
      const matches = (!isAdded && within(change.entity, line.oldLine)) || (current && within(current, line.newLine));
      const length = change.entity.endLine - change.entity.line;
      if (matches && length < size) {
        owner = change;
        size = length;
      }
    }
    owner?.lines.push(line);
  }
}

function within(entity: CodeEntity, line: number | undefined): boolean {
  return line !== undefined && entity.line <= line && entity.endLine >= line;
}

function sameKindFamily(a: EntityKind, b: EntityKind): boolean {
  const family = (kind: EntityKind) => (['function', 'component', 'hook', 'method'].includes(kind) ? 'function' : kind);
  return family(a) === family(b);
}

function withoutName(detail: EntityDetail, entity: CodeEntity): string[] {
  return detail.tokens.filter((token) => token !== entity.name);
}

/** Dice coefficient over token counts. */
function similarity(a: string[], b: string[]): number {
  if (a.length + b.length === 0) return 1;
  const counts = new Map<string, number>();
  for (const token of a) counts.set(token, (counts.get(token) || 0) + 1);
  let shared = 0;
  for (const token of b) {
    const left = counts.get(token) || 0;
    if (left > 0) {
      shared++;
      counts.set(token, left - 1);
    }
  }
  return (2 * shared) / (a.length + b.length);
}

function clip(text: string): string {
  return text.length > 160 ? `${text.slice(0, 157)}...` : text;
}

export function label(entity: CodeEntity): string {
  if (entity.kind === 'import') return `\`${entity.qualifiedName}\``;
  if (entity.kind === 'module') return `file \`${entity.file}\``;
  const kind = entity.kind.replace('ui_route', 'page route').replace('style', 'CSS rule').replace('_', ' ');
  return `${kind} \`${entity.qualifiedName}\``;
}
