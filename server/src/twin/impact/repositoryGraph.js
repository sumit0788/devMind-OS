import fs from 'fs';
import path from 'path';
import { GraphStore } from './graphStore.js';
import { collectResources, linkResources, resourceDetail } from './resourceGraph.js';
import { linkHttpCalls } from './httpRoutes.js';
import { normalizeNewlines } from './lineDiff.js';
import { collectPrismaSchema, prismaDetail } from './prismaGraph.js';
import { PythonGraphBuilder, pythonDetail } from './pythonGraph.js';
import { PRISMA_EXTENSIONS, PYTHON_EXTENSIONS, TS_EXTENSIONS, UNSUPPORTED_EXTENSIONS, isSecretFile, listProjectFiles, readText } from './sourceFiles.js';
import { describeTsEntity } from './tsDetail.js';
import { TsGraphBuilder } from './tsGraph.js';
import { createTsProject } from './tsProject.js';

export function buildRepositoryGraph(root, options = {}) {
  const startedAt = Date.now();
  const overlay = options.overlay || new Map();
  const known = new Set(options.files || listProjectFiles(root));
  for (const [file, text] of overlay) {
    if (text === null) known.delete(file);
    else known.add(file);
  }
  const files = Array.from(known).sort();
  const read = (file) => normalizeNewlines(overlay.get(file) ?? readText(path.join(root, file)));

  const store = new GraphStore();
  const texts = new Map();
  const prismaModels = new Map();
  const pythonSources = new Map();
  for (const file of files) {
    if (PRISMA_EXTENSIONS.test(file)) {
      texts.set(file, read(file));
      collectPrismaSchema(store, file, texts.get(file), prismaModels);
    } else if (PYTHON_EXTENSIONS.test(file)) {
      texts.set(file, read(file));
      pythonSources.set(file, texts.get(file));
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
    for (const edge of settingReaders(store, setter.name, setter.entityId)) store.addEdge(edge);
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
export function settingReaders(store, key, setterId) {
  return store.appSettings
    .filter((site) => site.direction === 'get' && site.name === key && site.entityId && site.entityId !== setterId)
    .map((site) => ({
      from: site.entityId,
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
export function eventListeners(store, sender) {
  if (sender.direction !== 'emit' || !sender.entityId) return [];
  return store.eventSites
    .filter((site) => site.direction === 'on' && site.name === sender.name && site.entityId && site.entityId !== sender.entityId)
    .filter((site) => !BUILT_IN_EVENTS.test(site.name) || site.receiver === sender.receiver || (SOCKET.test(site.receiver) && SOCKET.test(sender.receiver)))
    .map((site) => ({
      from: site.entityId,
      to: sender.entityId,
      kind: 'EVENT',
      file: site.file,
      line: site.line,
      snippet: site.snippet,
      description: `listens for the event \`${site.name}\``,
      confidence: 'medium',
    }));
}

export function describeEntity(graph, entity) {
  if (PYTHON_EXTENSIONS.test(entity.file)) return pythonDetail(graph.store, entity, graph.texts.get(entity.file) || '');
  if (PRISMA_EXTENSIONS.test(entity.file)) return prismaDetail(graph.store, entity, graph.texts.get(entity.file) || '');
  if (isResource(entity.file)) return resourceDetail(graph.store, entity, graph.resources.get(entity.file) || '');
  return describeTsEntity(graph.builder, graph.project.checker, entity);
}

export function isAnalyzable(file) {
  return !isSecretFile(file);
}

/** Anything other than source code. It has no logic of its own, but source code can depend on it. */
export function isResource(file) {
  return !TS_EXTENSIONS.test(file) && !PYTHON_EXTENSIONS.test(file) && !PRISMA_EXTENSIONS.test(file);
}

const MAX_CACHED_REPOSITORIES = 2;
const cache = new Map();

function fingerprintOf(root, files) {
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
export function getRepositoryGraph(root) {
  const key = path.resolve(root);
  const files = listProjectFiles(key);
  const fingerprint = fingerprintOf(key, files);
  const cached = cache.get(key);
  if (cached?.fingerprint === fingerprint) return { graph: cached.graph, reused: true };

  const graph = buildRepositoryGraph(key, { files, previous: cached?.graph });
  cache.delete(key);
  cache.set(key, { fingerprint, graph });
  while (cache.size > MAX_CACHED_REPOSITORIES) cache.delete(cache.keys().next().value);
  return { graph, reused: false };
}
