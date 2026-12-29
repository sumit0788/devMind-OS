import fs from 'fs';
import path from 'path';
import { CodeEdge, CodeEntity, EntityDetail } from './types.js';
import { GraphStore } from './graphStore.js';
import { collectResources, linkResources, resourceDetail } from './resourceGraph.js';
import { linkHttpCalls } from './httpRoutes.js';
import { normalizeNewlines } from './lineDiff.js';
import { collectPrismaSchema, prismaDetail } from './prismaGraph.js';
import { PythonGraphBuilder, pythonDetail } from './pythonGraph.js';
import { PRISMA_EXTENSIONS, PYTHON_EXTENSIONS, TS_EXTENSIONS, UNSUPPORTED_EXTENSIONS, isSecretFile, listProjectFiles, readText } from './sourceFiles.js';
import { describeTsEntity } from './tsDetail.js';
import { DataModel, TsGraphBuilder } from './tsGraph.js';
import { TsProject, createTsProject } from './tsProject.js';

export interface RepositoryGraph {
  root: string;
  files: string[];
  store: GraphStore;
  project: TsProject;
  builder: TsGraphBuilder;
  /** Text of Python and Prisma sources, which are not held by the TypeScript program. */
  texts: Map<string, string>;
  /** Text of everything that is not source code: stylesheets, manifests, JSON, HTML, ... */
  resources: Map<string, string>;
  unsupportedFiles: string[];
  buildMs: number;
}

interface BuildOptions {
  /** Replacement contents; null removes the file. */
  overlay?: Map<string, string | null>;
  previous?: RepositoryGraph;
  /** Only extract edges that start in these files. Entities are always collected for the whole repository. */
  edgesFrom?: string[];
  files?: string[];
}

export function buildRepositoryGraph(root: string, options: BuildOptions = {}): RepositoryGraph {
  const startedAt = Date.now();
  const overlay = options.overlay || new Map<string, string | null>();
  const known = new Set(options.files || listProjectFiles(root));
  for (const [file, text] of overlay) {
    if (text === null) known.delete(file);
    else known.add(file);
  }
  const files = Array.from(known).sort();
  const read = (file: string) => normalizeNewlines(overlay.get(file) ?? readText(path.join(root, file)));

  const store = new GraphStore();
  const texts = new Map<string, string>();
  const prismaModels = new Map<string, DataModel>();
  const pythonSources = new Map<string, string>();
  for (const file of files) {
    if (PRISMA_EXTENSIONS.test(file)) {
      texts.set(file, read(file));
      collectPrismaSchema(store, file, texts.get(file)!, prismaModels);
    } else if (PYTHON_EXTENSIONS.test(file)) {
      texts.set(file, read(file));
      pythonSources.set(file, texts.get(file)!);
    }
  }

  const resources = new Map(files.filter((file) => isResource(file) && !isSecretFile(file)).map((file) => [file, read(file)]));
  collectResources(store, resources);

  const python = new PythonGraphBuilder(store);
  python.collectEntities(pythonSources);

  const project = createTsProject(root, files, overlay, options.previous?.project);
  const builder = new TsGraphBuilder(project, store, prismaModels, known);
  builder.collectEntities();

  const scope = options.edgesFrom;
  builder.collectEdges(scope?.filter((file) => TS_EXTENSIONS.test(file)));
  python.collectEdges(scope?.filter((file) => PYTHON_EXTENSIONS.test(file)));
  linkResources(store, resources, files);
  linkHttpCalls(store, store.httpCalls);
  for (const setter of store.appSettings.filter((site) => site.direction === 'set')) {
    for (const edge of settingReaders(store, setter.name, setter.entityId!)) store.addEdge(edge);
  }
  for (const sender of store.eventSites) for (const edge of eventListeners(store, sender)) store.addEdge(edge);

  return {
    root,
    files,
    store,
    project,
    builder,
    texts,
    resources,
    unsupportedFiles: files.filter((file) => UNSUPPORTED_EXTENSIONS.test(file)),
    buildMs: Date.now() - startedAt,
  };
}

/** Edges from every `app.get('key')` to the statement that sets that key. */
export function settingReaders(store: GraphStore, key: string, setterId: string): CodeEdge[] {
  return store.appSettings
    .filter((site) => site.direction === 'get' && site.name === key && site.entityId && site.entityId !== setterId)
    .map((site) => ({
      from: site.entityId!,
      to: setterId,
      kind: 'READS',
      file: site.file,
      line: site.line,
      snippet: site.snippet,
      description: `reads the app setting \`${key}\``,
      confidence: 'high',
    }));
}

/** Names that Node streams, servers and socket libraries use themselves: a listener for one of them is rarely for an event of this repository. */
const BUILT_IN_EVENTS =
  /^(?:error|close|data|end|finish|exit|open|drain|readable|message|connect|connection|disconnect|disconnecting|reconnect|connect_error|listening|request|response|upgrade|change|ready|abort|timeout|uncaughtException|unhandledRejection|SIG[A-Z]+)$/;
const SOCKET = /socket|\bio\b|\bws\b|\bwss\b/i;

/** Edges from the code that listens for the event `sender` sends to the code that sends it. */
export function eventListeners(store: GraphStore, sender: GraphStore['eventSites'][number]): CodeEdge[] {
  if (sender.direction !== 'emit' || !sender.entityId) return [];
  return store.eventSites
    .filter((site) => site.direction === 'on' && site.name === sender.name && site.entityId && site.entityId !== sender.entityId)
    .filter((site) => !BUILT_IN_EVENTS.test(site.name) || site.receiver === sender.receiver || (SOCKET.test(site.receiver) && SOCKET.test(sender.receiver)))
    .map((site) => ({
      from: site.entityId!,
      to: sender.entityId!,
      kind: 'EVENT',
      file: site.file,
      line: site.line,
      snippet: site.snippet,
      description: `listens for the event \`${site.name}\``,
      confidence: 'medium',
    }));
}

export function describeEntity(graph: RepositoryGraph, entity: CodeEntity): EntityDetail {
  if (PYTHON_EXTENSIONS.test(entity.file)) return pythonDetail(graph.store, entity, graph.texts.get(entity.file) || '');
  if (PRISMA_EXTENSIONS.test(entity.file)) return prismaDetail(graph.store, entity, graph.texts.get(entity.file) || '');
  if (isResource(entity.file)) return resourceDetail(graph.store, entity, graph.resources.get(entity.file) || '');
  return describeTsEntity(graph.builder, graph.project.checker, entity);
}

export function isAnalyzable(file: string): boolean {
  return !isSecretFile(file);
}

/** Anything other than source code. It has no logic of its own, but source code can depend on it. */
export function isResource(file: string): boolean {
  return !TS_EXTENSIONS.test(file) && !PYTHON_EXTENSIONS.test(file) && !PRISMA_EXTENSIONS.test(file);
}

const MAX_CACHED_REPOSITORIES = 2;
const cache = new Map<string, { fingerprint: string; graph: RepositoryGraph }>();

function fingerprintOf(root: string, files: string[]): string {
  return files
    .map((file) => {
      const stat = fs.statSync(path.join(root, file));
      return `${file}:${stat.size}:${stat.mtimeMs}`;
    })
    .join('|');
}

/**
 * Graph of the files as they are on disk. Any added, removed or modified file invalidates it; the rebuild then
 * reuses the syntax trees of every file that did not change.
 */
export function getRepositoryGraph(root: string): { graph: RepositoryGraph; reused: boolean } {
  const key = path.resolve(root);
  const files = listProjectFiles(key);
  const fingerprint = fingerprintOf(key, files);
  const cached = cache.get(key);
  if (cached?.fingerprint === fingerprint) return { graph: cached.graph, reused: true };

  const graph = buildRepositoryGraph(key, { files, previous: cached?.graph });
  cache.delete(key);
  cache.set(key, { fingerprint, graph });
  while (cache.size > MAX_CACHED_REPOSITORIES) cache.delete(cache.keys().next().value!);
  return { graph, reused: false };
}
