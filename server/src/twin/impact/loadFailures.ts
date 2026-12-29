import { ChangedEntity, CodeEdge, CodeEntity, ImpactItem, LoadFailure } from './types.js';
import { FailureFinding } from './compilerCheck.js';
import { GraphStore } from './graphStore.js';
import { RepositoryGraph } from './repositoryGraph.js';
import { PYTHON_EXTENSIONS } from './sourceFiles.js';

/** A file that can no longer be loaded, and the reference through which the problem reaches it. */
export interface FailingFile extends LoadFailure {
  /** Set when the failing file is only loaded on demand from here: this code fails, the rest of its file does not. */
  loader?: CodeEntity;
  /** The next file on the way to the problem. */
  parent?: FailingFile;
  /** The changed entity the problem comes from. */
  origin: CodeEntity;
  /** Absent for a changed file whose problem is in the file itself. */
  edge?: Omit<CodeEdge, 'from' | 'to'>;
  /** The file was removed: there is nothing left that could fail, only its importers do. */
  removed?: boolean;
}

export interface SyntaxFailure {
  file: string;
  /** In the file as it is now, or in the edited text when `isNewLine` is set. */
  line: number;
  isNewLine: boolean;
  message: string;
  snippet: string;
}

interface Input {
  before: RepositoryGraph;
  after: RepositoryGraph;
  changes: ChangedEntity[];
  /** Removed and modified files. */
  removedFiles: string[];
  modifiedFiles: string[];
  syntaxErrors: SyntaxFailure[];
  findings: FailureFinding[];
}

/**
 * One undefined name at the top of a file stops the file, every file that imports it, and in the end the server or
 * page that starts there, whether or not they use the changed code. References alone do not show that.
 */
export function findFailingFiles(input: Input): FailingFile[] {
  const { before, after, changes } = input;
  const { store } = before;
  const failing = new Map<string, FailingFile>();
  const queue: FailingFile[] = [];
  const moduleOf = (file: string) => store.entities.get(`${file}#<module>`);
  const originIn = (file: string) => (changes.find((change) => change.entity.file === file) || changes[0])?.entity || moduleOf(file);

  const fail = (failure: Omit<FailingFile, 'chain' | 'isEntry' | 'isTest'>) => {
    if (failing.has(failure.file)) return;
    const complete: FailingFile = {
      ...failure,
      chain: [failure.file, ...(failure.parent?.chain || [])],
      isEntry: !isImported(store, failure.file),
      isTest: Boolean(moduleOf(failure.file)?.isTest),
    };
    failing.set(failure.file, complete);
    queue.push(complete);
  };

  for (const error of input.syntaxErrors) {
    const origin = originIn(error.file);
    if (origin) fail({ file: error.file, kind: 'syntax', cause: error.message, line: error.line, origin });
  }
  for (const file of input.removedFiles) {
    const origin = moduleOf(file);
    if (origin) fail({ file, kind: 'missing-file', cause: 'it would be removed', line: 1, origin, removed: true });
  }
  for (const { finding, kind, cause } of input.findings) {
    const origin = causeOf(finding.message, changes) || originIn(finding.file);
    if (!origin) continue;
    const isChanged = input.modifiedFiles.includes(finding.file);
    const edge = { kind: 'IMPORT_BINDING' as const, file: finding.file, line: finding.line, snippet: finding.snippet, description: `can no longer be loaded: ${cause}`, confidence: 'high' as const };
    fail({ file: finding.file, kind, cause, line: finding.line, origin, edge: isChanged ? undefined : edge });
  }
  for (const failure of brokenPythonImports(before, after, changes)) fail(failure);
  for (const { entity, change } of changes) {
    if (change !== 'deleted') continue;
    const packages = entity.kind === 'package' ? [entity] : entity.kind === 'module' ? store.children(entity.id).filter((child) => child.kind === 'package') : [];
    for (const target of packages) {
      for (const edge of store.incoming.get(target.id) || []) {
        if (!loadsAtStart(store, edge)) continue;
        const cause = `it imports the package \`${target.name}\`, which would no longer be installed`;
        fail({ file: edge.file, kind: 'missing-package', cause, line: edge.line, origin: target, edge: { ...edge, description: `can no longer be loaded: ${cause}` } });
      }
    }
  }

  const loaders = new Map<string, FailingFile>();
  for (let i = 0; i < queue.length; i++) {
    const broken = queue[i];
    const module = moduleOf(broken.file)!;
    for (const edge of store.incoming.get(module.id) || []) {
      const isAsset = edge.kind === 'READS' && (broken.removed || broken.kind === 'syntax') && loadsAtStart(store, edge);
      if (!isAsset && (edge.kind !== 'IMPORTS_MODULE' || edge.partial)) continue;
      if (failing.has(edge.file) || !stillImports(input, edge, broken)) continue;
      const mocks = store.mocks.get(edge.file);
      if (mocks && broken.chain.some((file) => mocks.has(file))) continue;
      const cause = `it imports \`${broken.file}\`, which ${broken.removed ? 'would be removed' : 'can no longer be loaded'}`;
      const failure = { file: edge.file, kind: broken.removed ? ('missing-file' as const) : ('imports-broken-file' as const), cause, line: edge.line, parent: broken, origin: broken.origin };
      if (!edge.lazy) {
        fail({ ...failure, edge: { ...edge, kind: 'IMPORTS_MODULE', description: `can no longer be loaded: ${cause}` } });
        continue;
      }
      const loader = before.builder.entityAt(edge.file, edge.line);
      if (loader && !loaders.has(loader.id)) {
        const description = `loads \`${broken.file}\` when it runs, and that ${broken.removed ? 'file would be removed' : 'file can no longer be loaded'}`;
        loaders.set(loader.id, { ...failure, loader, chain: [edge.file, ...broken.chain], isEntry: false, isTest: loader.isTest, edge: { ...edge, description } });
      }
    }
  }
  // Parents come before the files that fail because of them.
  return [...queue, ...Array.from(loaders.values()).filter((loader) => !failing.has(loader.file))];
}

/** The changed entity a message names, such as the function in "has no exported member 'login'". */
function causeOf(message: string, changes: ChangedEntity[]): CodeEntity | undefined {
  const names = new Set(Array.from(message.matchAll(/'([\w$]+)'/g), (match) => match[1]));
  return changes.find((change) => change.change !== 'added' && names.has(change.entity.name))?.entity;
}

/** An import at the top of a file, as opposed to a string or a call inside a function that loads something later. */
function loadsAtStart(store: GraphStore, edge: CodeEdge): boolean {
  const user = store.entities.get(edge.from);
  return user?.kind === 'import' && !/^import\s+type\b/.test(user.snippet);
}

function isImported(store: GraphStore, file: string): boolean {
  return (store.incoming.get(`${file}#<module>`) || []).some((edge) => edge.kind === 'IMPORTS_MODULE' && !edge.partial && !store.entities.get(edge.from)!.isTest && !/\.html?$/i.test(edge.file));
}

function stillImports(input: Input, edge: CodeEdge, broken: FailingFile): boolean {
  if (input.removedFiles.includes(edge.file)) return false;
  // `./x` may now find x.js where it found x.ts before.
  if (broken.removed && edge.specifier && input.after.project.resolveImport(edge.file, edge.specifier)) return false;
  if (!input.modifiedFiles.includes(edge.file)) return true;
  if (broken.removed) return input.after.store.unresolvedImports.some((site) => site.file === edge.file && site.name === edge.specifier);
  return (input.after.store.incoming.get(edge.to) || []).some((other) => other.kind === 'IMPORTS_MODULE' && other.file === edge.file && !other.partial);
}

/** `from users import find_user` fails as soon as it runs when `find_user` is gone. */
function brokenPythonImports(before: RepositoryGraph, after: RepositoryGraph, changes: ChangedEntity[]): Omit<FailingFile, 'chain' | 'isEntry' | 'isTest'>[] {
  const failures: Omit<FailingFile, 'chain' | 'isEntry' | 'isTest'>[] = [];
  for (const { entity, change } of changes) {
    if (!PYTHON_EXTENSIONS.test(entity.file) || (change !== 'deleted' && change !== 'renamed') || entity.containerId !== `${entity.file}#<module>`) continue;
    if ((after.store.entitiesByFile.get(entity.file) || []).some((other) => other.name === entity.name && other.containerId === entity.containerId)) continue;
    for (const edge of before.store.incoming.get(entity.containerId) || []) {
      if (edge.kind !== 'IMPORTS_MODULE') continue;
      for (const statement of before.store.entitiesByFile.get(edge.file) || []) {
        if (statement.kind !== 'import') continue;
        const text = (before.texts.get(edge.file) || '').split('\n').slice(statement.line - 1, statement.endLine).join(' ');
        const imported = text.match(/^\s*from\s+([.\w]+)\s+import\s+([^#]+)/);
        const stem = entity.file.replace(/(?:\/__init__)?\.py$/, '').split('/').pop();
        if (!imported || imported[1].split('.').pop() !== stem) continue;
        if (!imported[2].replace(/[()\\]/g, ' ').split(',').some((name) => name.trim().split(/\s+/)[0] === entity.name)) continue;
        const cause = `it imports \`${entity.name}\` from \`${entity.file}\`, which no longer defines it`;
        const description = `can no longer be loaded: ${cause}`;
        failures.push({
          file: edge.file, kind: 'missing-export', cause, line: statement.line, origin: entity,
          edge: { kind: 'IMPORT_BINDING', file: edge.file, line: statement.line, snippet: statement.snippet, description, confidence: 'high' },
        });
      }
    }
  }
  return failures;
}

/** Everything inside a file that cannot be loaded stops working, and so do the requests to endpoints that are gone with it. */
export function markUnreachable(store: GraphStore, items: ImpactItem[], failures: FailingFile[]): ImpactItem[] {
  if (failures.length === 0) return items;
  const files = new Map(failures.filter((failure) => !failure.loader && !failure.removed).map((failure) => [failure.file, failure]));
  const loaders = new Set(failures.map((failure) => failure.loader?.id));
  const deadRoutes = new Set<string>();
  for (const entity of store.entities.values()) {
    if (entity.kind !== 'route') continue;
    const mounts = (store.outgoing.get(entity.id) || []).filter((edge) => edge.kind === 'MOUNTED_BY');
    if (files.has(entity.file) || (mounts.length > 0 && mounts.every((edge) => files.has(edge.file)))) deadRoutes.add(entity.id);
  }
  return items.map((item) => {
    const own = files.get(item.file);
    if (item.kind === 'module' && own) return { ...item, effect: 'breaking' as const, unreachable: own.kind === 'imports-broken-file' };
    const why = loaders.has(item.entityId)
      ? ''
      : own
        ? ` \`${item.file}\` can no longer be loaded, so this stops working.`
        : deadRoutes.has(item.entityId)
          ? ' The file that makes this endpoint available can no longer be loaded, so the endpoint stops answering.'
          : item.path[0].via?.kind === 'HTTP_CALL' && deadRoutes.has(item.path[1].entityId)
            ? ' That endpoint stops answering, so the request fails.'
            : undefined;
    if (why === undefined || item.effect === 'breaking') return item;
    return { ...item, effect: 'breaking' as const, unreachable: true, reason: `${item.reason}${why}` };
  });
}
