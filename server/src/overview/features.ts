import path from 'path';
import { GraphStore } from '../twin/impact/graphStore.js';
import { PYTHON_EXTENSIONS, isTestFile } from '../twin/impact/sourceFiles.js';
import { CodeEntity, EdgeKind } from '../twin/impact/types.js';
import { Access, Feature, FeatureMap, FeatureUse, Station, StationKind } from './types.js';

const MAX_FEATURES = 24;
const LAYER: StationKind[] = ['screen', 'client', 'endpoint', 'check', 'code', 'data'];
const MAX_CODE_STATIONS = 3;
const MAX_DATA_STATIONS = 2;

/** Edges that do not run anything. */
const NOT_RUN = new Set<EdgeKind>(['IMPORTS_MODULE', 'IMPORT_BINDING', 'TYPE_REF', 'MUTATED_BY', 'EVENT']);
/** Kinds whose inner functions run when they run. */
const CALLABLE_KINDS = new Set(['function', 'component', 'hook', 'method', 'route', 'test', 'statement']);
const CALL_EDGES = new Set<EdgeKind>(['ROUTE_HANDLER', 'CALLS', 'INSTANTIATES', 'QUERIES']);
/** Python classes that describe a database table. */
const TABLE_CLASS = /\((?:\w+\.)?(?:Model|Base|SQLModel|DeclarativeBase)\b/;

/** Functions that turn away people who are not signed in, or may not do something. */
const CHECK_NAME = /auth|jwt|protect|login_?required|token|session|permission|guard|verify|is_?admin|require_?(?:user|role|admin)|role|acl/i;
/** These know who somebody is, or set that up, but let everybody through. */
const LETS_EVERYBODY_IN = /rout(?:er|e|es)$|optional|initiali[sz]e|^(?:express|cors|helmet|cookie|body|session|morgan|multer)|^passport\.session$|generate|create|limit|error|schema|validat(?!\w*(?:token|jwt|auth|session))/i;
const READS_USER = /\breq(?:uest)?\.(?:user|auth|session\.user\w*|userId)\b|\bcurrent_user\b|\bget_jwt_identity\b|\bgetServerSession\b|\bjwt\.(?:verify|decode)\b|\bverify\w*[Tt]oken\b/;
const PYTHON_CHECK = /^\s*@(\w*(?:login|jwt|auth|token|admin|role|permission)\w*required\w*|requires_\w+)|Depends\(\s*(\w*(?:user|auth|token|admin)\w*)/im;
/** Has to work without an account, or is harmless. */
const PUBLIC_ON_PURPOSE = /(^|[/_-])(?:auth|login|log-in|signin|sign-in|signup|sign-up|register|logout|refresh|password|forgot|reset|otp|verify|oauth2?|callback|webhooks?|health\w*|ping|status|csrf)([/._-]|$)/i;

export const isDataModel = (entity: CodeEntity) =>
  entity.kind === 'model' || (entity.kind === 'class' && PYTHON_EXTENSIONS.test(entity.file) && TABLE_CLASS.test(entity.snippet));

/** A name people recognise: `module.exports` of models/User.js is called User. */
export const shortName = (entity: CodeEntity) =>
  /^(?:module\.exports|exports|default)$/.test(entity.name)
    ? path.posix.basename(entity.file).replace(/\.[^.]+$/, '')
    : entity.qualifiedName.replace(/^(?:use|page)\s+/, '');

/** `index.js` alone does not say which one, so its folder is added. */
export const fileLabel = (file: string) =>
  /^(?:index|main|__init__)\.[^.]+$/.test(path.posix.basename(file)) ? file.split('/').slice(-2).join('/') : path.posix.basename(file);

/** Everything that runs, directly or through other code, when the given entities run. */
export function runner(store: GraphStore) {
  const children = new Map<string, CodeEntity[]>();
  for (const entity of store.entities.values()) {
    if (!entity.containerId) continue;
    if (!children.has(entity.containerId)) children.set(entity.containerId, []);
    children.get(entity.containerId)!.push(entity);
  }
  return (start: CodeEntity[], skip?: EdgeKind, without?: Set<string>): CodeEntity[] => {
    const seen = new Set([...(without ?? []), ...start.map((entity) => entity.id)]);
    const reached = [...start];
    for (const entity of reached) {
      const next = (store.outgoing.get(entity.id) || []).filter((edge) => !NOT_RUN.has(edge.kind) && edge.kind !== skip).map((edge) => store.entities.get(edge.to));
      if (CALLABLE_KINDS.has(entity.kind)) next.push(...(children.get(entity.id) || []));
      for (const item of next) {
        if (item && !seen.has(item.id)) {
          seen.add(item.id);
          reached.push(item);
        }
      }
    }
    return reached;
  };
}

interface TracedUse {
  use: FeatureUse;
  group: string;
  /** Ids of everything that runs for it. */
  runs: string[];
  /** The way through the code, in order. */
  trace: { kind: StationKind; key: string }[];
}

/**
 * The project as the things people can do with it: groups of requests, or of screens when there is no API, or of
 * programs when there is neither. `runs` holds the code behind each of them.
 */
export function findFeatures(store: GraphStore, texts: Map<string, string>, startFiles: string[]): { featureMap: FeatureMap; runs: Map<string, Set<string>> } {
  const run = runner(store);
  const pages = pagesOf(store);
  /** Other pages may break without taking this one down. */
  const pageIds = new Set([...pages.keys(), ...[...pages.values()].map((page) => page.component.id)]);
  const parts: string[] = [];
  const partIndex = new Map<string, number>();
  const models = new Map<string, CodeEntity>();
  const places = new Map<string, { name: string; file: string; line: number }>();
  /** A file, or one data model: a schema file holds many, and they are separate things. */
  const keyOf = (entity: CodeEntity) => {
    if (!isDataModel(entity)) return entity.file;
    const key = `${entity.file}#${shortName(entity)}`;
    models.set(key, entity);
    return key;
  };
  const partOf = (key: string) => {
    if (!partIndex.has(key)) {
      partIndex.set(key, parts.length);
      parts.push(key);
    }
    return partIndex.get(key)!;
  };
  const needsOf = (entities: CodeEntity[]) => {
    const keys = new Set<string>();
    for (const entity of entities) {
      if (isTestFile(entity.file) || !/\.(?:[cm]?[jt]sx?|py|prisma)$/.test(entity.file)) continue;
      const owner = entity.containerId ? store.entities.get(entity.containerId) : undefined;
      // Fields of a model stand for the model. Other schema lines are not a part of their own.
      if (owner && isDataModel(owner)) keys.add(keyOf(owner));
      else if (isDataModel(entity) || !entity.file.endsWith('.prisma')) keys.add(keyOf(entity));
    }
    return [...keys].map(partOf).sort((a, b) => a - b);
  };
  const see = (key: string, entity: CodeEntity) => {
    if (!places.has(key)) places.set(key, { name: isDataModel(entity) ? shortName(entity) : stationName(entity.file), file: entity.file, line: isDataModel(entity) ? entity.line : 1 });
    return key;
  };

  const traceCode = (start: CodeEntity): { trace: TracedUse['trace']; data: string[] } => {
    const parents = new Map<string, string>();
    const queue = [start.id];
    const data: string[] = [];
    for (const id of queue) {
      for (const edge of store.outgoing.get(id) || []) {
        const target = store.entities.get(edge.to);
        if (!CALL_EDGES.has(edge.kind) && edge.kind !== 'RENDERS' && !(target && isDataModel(target))) continue;
        if (!target || target.id === start.id || parents.has(target.id) || target.isTest || edge.kind === 'IMPORT_BINDING') continue;
        parents.set(target.id, id);
        if (edge.kind === 'QUERIES' || isDataModel(target)) data.push(target.id);
        else queue.push(target.id);
      }
    }
    const goal = data[0] ?? queue[queue.length - 1];
    const chain: CodeEntity[] = [];
    for (let at: string | undefined = goal; at && at !== start.id; at = parents.get(at)) chain.unshift(store.entities.get(at)!);
    const code = chain.filter((entity) => entity.id !== data[0]).map((entity) => see(keyOf(entity), entity));
    const tables = [...new Set(data.map((id) => store.entities.get(id)!).map((entity) => see(keyOf(entity), entity)))];
    return { trace: [...[...new Set(code)].map((key) => ({ kind: 'code' as const, key })), ...tables.map((key) => ({ kind: 'data' as const, key }))], data: tables };
  };

  const uses: TracedUse[] = [];
  const routes = [...store.entities.values()].filter((entity) => entity.kind === 'route' && entity.routePaths?.length && !isTestFile(entity.file) && !entity.isTest);
  let source: FeatureMap['source'] = 'requests';

  for (const route of routes) {
    const address = route.routePaths![0];
    if (/\/(?:health|ping|status)\w*$/.test(address)) continue;
    const method = !route.httpMethod || route.httpMethod === 'ALL' ? 'ANY' : route.httpMethod;
    const checks = findChecks(store, route);
    const { screen, sender } = findCaller(store, route);
    const { trace, data } = traceCode(route);
    const frontend = screen ?? sender;
    const reached = [
      ...run([route]),
      ...(frontend ? run([frontend, ...(sender ? [sender] : [])], 'HTTP_CALL', pageIds) : []),
      ...(frontend ? run(ancestors(store, frontend), 'HTTP_CALL', pageIds) : []),
    ];
    const { access, by } = accessOf(store, texts, route, checks, address);
    uses.push({
      group: featureName(address),
      runs: reached.map((entity) => entity.id),
      use: {
        method,
        path: address,
        file: route.file,
        line: route.line,
        access,
        by,
        writes: !['GET', 'HEAD', 'OPTIONS'].includes(method),
        data: data.map((key) => places.get(key)!.name),
        screen: screen ? shortName(screen) : null,
        needs: needsOf(reached),
      },
      trace: [
        ...(screen ? [{ kind: 'screen' as const, key: see(screen.file, screen) }] : []),
        ...(sender && sender.file !== screen?.file ? [{ kind: 'client' as const, key: see(sender.file, sender) }] : []),
        { kind: 'endpoint', key: see(route.file, route) },
        ...checks.map((entity) => ({ kind: 'check' as const, key: see(entity.file, entity) })),
        ...trace,
      ],
    });
  }

  const addProgram = (entity: CodeEntity, reached: CodeEntity[], label: string, kind: StationKind, group: string) => {
    const { trace, data } = traceCode(entity);
    uses.push({
      group,
      runs: reached.map((entity) => entity.id),
      use: { method: '', path: label, file: entity.file, line: entity.line, access: null, by: null, writes: false, data: data.map((key) => places.get(key)!.name), screen: null, needs: needsOf(reached) },
      trace: [{ kind, key: see(entity.file, entity) }, ...trace],
    });
  };
  // One lone endpoint says less about an app than its screens do.
  if (uses.length < 2 && pages.size > uses.length) {
    uses.length = 0;
    source = 'screens';
    for (const { address, component } of pages.values()) {
      addProgram(component, [...run([component], undefined, pageIds), ...run(ancestors(store, component), undefined, pageIds)], address, 'screen', words(component.name.replace(/(?:Page|Screen|View)$/, '') || component.name));
    }
  }
  if (uses.length === 0) {
    source = 'programs';
    for (const file of startFiles) {
      const own = (store.entitiesByFile.get(file) || []).filter((entity) => ['function', 'component', 'statement', 'class'].includes(entity.kind));
      const reachOf = (entity: CodeEntity) => run([entity]).length;
      const main = own.map((entity) => ({ entity, reach: reachOf(entity) })).sort((a, b) => b.reach - a.reach)[0];
      if (main) addProgram(main.entity, run(own), file, 'code', fileLabel(file));
    }
  }

  // ---- Stations: the clearest way through each feature, not every file of it ----
  const groups = new Map<string, TracedUse[]>();
  for (const item of uses) groups.set(item.group, [...(groups.get(item.group) || []), item]);
  const kinds = new Map<string, StationKind>();
  for (const kind of ['data', 'endpoint', 'screen', 'client', 'check', 'code'] as StationKind[]) {
    for (const { trace } of uses) for (const step of trace) if (step.kind === kind && !kinds.has(step.key)) kinds.set(step.key, kind);
  }
  const popularity = new Map<string, number>();
  for (const items of groups.values()) for (const key of new Set(items.flatMap((item) => item.trace.map((step) => step.key)))) popularity.set(key, (popularity.get(key) || 0) + 1);

  const richness = ({ trace, use }: TracedUse) =>
    (trace.some((step) => step.kind === 'data') ? 8 : 0) + (use.screen ? 6 : 0) + (use.writes ? 1 : 0) + Math.min(new Set(trace.map((step) => step.key)).size, 6);

  const lines: Feature[] = [...groups].map(([name, items]) => {
    const sorted = [...items].sort((a, b) => richness(b) - richness(a));
    const chosen: string[] = [];
    const take = (kind: StationKind, limit: number) => {
      const keys = [...new Set(sorted.flatMap((item) => item.trace).map((step) => step.key))].filter((key) => kinds.get(key) === kind && !chosen.includes(key));
      const main = new Set(sorted[0].trace.map((step) => step.key));
      // The main request first; after that, stations other features stop at too.
      keys.sort((a, b) => Number(main.has(b)) - Number(main.has(a)) || popularity.get(b)! - popularity.get(a)!);
      const taken = keys.slice(0, limit);
      const depth = (key: string) => Math.min(...sorted.map((item) => item.trace.findIndex((step) => step.key === key)).filter((index) => index >= 0));
      chosen.push(...taken.sort((a, b) => depth(a) - depth(b)));
    };
    for (const kind of LAYER) take(kind, kind === 'code' ? MAX_CODE_STATIONS : kind === 'data' ? MAX_DATA_STATIONS : kind === 'screen' ? 2 : 1);
    return { id: name, name, stations: chosen.map(partOf), uses: items.map((item) => item.use), files: new Set(items.flatMap((item) => item.use.needs)).size };
  });
  lines.sort((a, b) => b.stations.length - a.stations.length || b.uses.length - a.uses.length || a.name.localeCompare(b.name));
  const kept = lines.slice(0, MAX_FEATURES);

  const stations: Station[] = [...new Set(kept.flatMap((line) => line.stations))].map((part) => ({ part, kind: kinds.get(parts[part])!, ...places.get(parts[part])! }));
  return {
    featureMap: { source, features: kept, hiddenFeatures: lines.length - kept.length, stations, parts },
    runs: new Map(kept.map(({ id }) => [id, new Set(groups.get(id)!.flatMap((item) => item.runs))])),
  };
}

const stationName = (file: string) => fileLabel(file).replace(/\.[^./]+$/, '');

const words = (text: string) => {
  const spaced = text.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/[-_.]+/g, ' ').trim().toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

/** /api/v1/orders/:id -> Orders */
function featureName(address: string): string {
  if (address === '/' || /\.html?$/.test(address)) return 'Pages';
  const segment = address.split('/').find((part) => part && !/^(?:api|rest|v\d+)$|^[:{<*]/.test(part));
  if (!segment) return 'Home';
  if (/^(?:me|account|profile)$/i.test(segment)) return 'Account';
  return /^(?:auth|login|signin|signup|register|logout|oauth2?)$/i.test(segment) ? 'Sign in' : words(segment);
}

export interface Page {
  address: string;
  component: CodeEntity;
  /** The component that keeps people out who are not signed in. */
  guard: string | null;
}

/** What people see at each address. Wrappers such as ProtectedRoute are not the page itself. */
export function pagesOf(store: GraphStore): Map<string, Page> {
  const routes = [...store.entities.values()].filter((entity) => entity.kind === 'ui_route' && !/\*|\(layout\)/.test(entity.name) && !isTestFile(entity.file));
  const shownBy = (route: CodeEntity) => (store.outgoing.get(route.id) || []).filter((edge) => edge.kind === 'RENDERS').map((edge) => store.entities.get(edge.to)!);
  const uses = new Map<string, number>();
  for (const route of routes) for (const id of new Set(shownBy(route).map((entity) => entity.id))) uses.set(id, (uses.get(id) || 0) + 1);
  const pages = new Map<string, Page>();
  const seen = new Set<string>();
  for (const route of routes) {
    const shown = shownBy(route);
    const wraps = (entity: CodeEntity) => (/(?:Route|Guard|Provider|Transition|Layout|Wrapper|Boundary)$|^(?:Require|Protected|Private|With)[A-Z]?/.test(entity.name) ? 1000 : 0) + uses.get(entity.id)!;
    const [component] = [...shown].sort((a, b) => wraps(a) - wraps(b));
    const address = route.name.replace(/^page\s+/, '');
    if (!component || seen.has(address)) continue;
    seen.add(address);
    pages.set(route.id, { address, component, guard: shown.find((entity) => entity !== component && /auth|protect|private|guard|require/i.test(entity.name))?.name ?? null });
  }
  return pages;
}

/** The functions that can turn a request away before its code runs. */
function findChecks(store: GraphStore, route: CodeEntity): CodeEntity[] {
  const found = new Map<string, CodeEntity>();
  const consider = (target: CodeEntity | undefined, depth: number) => {
    if (!target) return;
    const name = shortName(target).replace(/^\/\S*\s+/, '');
    const called = /^[\w.]+/.exec(name)?.[0] ?? '';
    if (CHECK_NAME.test(called) && !LETS_EVERYBODY_IN.test(called)) {
      // `use requireAuth` stands for the function it installs.
      const real = target.kind === 'middleware' ? (store.outgoing.get(target.id) || []).map((edge) => store.entities.get(edge.to)).find((entity) => entity?.kind === 'function') : undefined;
      found.set((real ?? target).id, real ?? target);
    } else if (depth > 0 && target.kind === 'variable') {
      // const adminOnly = [requireAuth, requireAdmin]
      for (const edge of store.outgoing.get(target.id) || []) if (edge.kind !== 'IMPORT_BINDING') consider(store.entities.get(edge.to), depth - 1);
    }
  };
  // On the route itself, or where its router is mounted: app.use('/api', requireAuth, routes)
  const mounts = (store.outgoing.get(route.id) || []).filter((edge) => edge.kind === 'MOUNTED_BY').map((edge) => edge.to);
  for (const id of [route.id, ...mounts]) for (const edge of store.outgoing.get(id) || []) if (edge.kind === 'ROUTE_MIDDLEWARE') consider(store.entities.get(edge.to), 1);
  return [...found.values()].filter((entity) => !isTestFile(entity.file)).slice(0, 2);
}

function accessOf(store: GraphStore, texts: Map<string, string>, route: CodeEntity, checks: CodeEntity[], address: string): { access: Access; by: string | null } {
  if (checks.length > 0) return { access: 'checked', by: checks.map((entity) => shortName(entity).replace(/^\/\S*\s+/, '')).join(', ') };
  const sourceOf = (entity: CodeEntity) => (texts.get(entity.file) || '').split('\n').slice(Math.max(0, entity.line - (PYTHON_EXTENSIONS.test(entity.file) ? 5 : 1)), entity.endLine).join('\n');
  const handlers = (store.outgoing.get(route.id) || []).filter((edge) => edge.kind === 'ROUTE_HANDLER').map((edge) => store.entities.get(edge.to)!);
  const own = [route, ...handlers];
  for (const entity of own) {
    const match = PYTHON_EXTENSIONS.test(entity.file) ? PYTHON_CHECK.exec(sourceOf(entity)) : null;
    if (match) return { access: 'checked', by: match[1] ?? match[2] };
  }
  if (own.some((entity) => READS_USER.test(sourceOf(entity)))) return { access: 'inside', by: null };
  return { access: PUBLIC_ON_PURPOSE.test(address) || address === '/' || /\.html?$/.test(address) ? 'public' : 'open', by: null };
}

/** The component behind an HTTP call, and the function that sends it. */
function findCaller(store: GraphStore, route: CodeEntity): { screen?: CodeEntity; sender?: CodeEntity } {
  const senders = (store.incoming.get(route.id) || [])
    .filter((edge) => edge.kind === 'HTTP_CALL')
    .map((edge) => store.entities.get(edge.from)!)
    .filter((entity) => entity && !isTestFile(entity.file));
  const seen = new Set(senders.map((entity) => entity.id));
  let level = senders;
  /** A provider shares the call with screens. It is only shown when no screen uses it. */
  let provider: CodeEntity | undefined;
  for (let depth = 0; depth < 4 && level.length > 0; depth++) {
    const components = level.map((entity) => outermost(store, entity)).filter((entity) => entity.kind === 'component');
    const screen = components.find((entity) => !/Provider$/.test(entity.name));
    if (screen) return { screen, sender: senders[0] };
    provider ??= components[0];
    const next: CodeEntity[] = [];
    for (const entity of level) {
      for (const edge of store.incoming.get(entity.id) || []) {
        const user = store.entities.get(edge.from);
        if (!user || seen.has(user.id) || isTestFile(user.file) || !['CALLS', 'REFERENCES', 'READS', 'CONTEXT_VALUE', 'CAPTURES'].includes(edge.kind)) continue;
        seen.add(user.id);
        next.push(user);
      }
    }
    level = next;
  }
  return { screen: provider, sender: senders[0] };
}

function outermost(store: GraphStore, entity: CodeEntity): CodeEntity {
  for (let at: CodeEntity | undefined = entity; at; at = at.containerId ? store.entities.get(at.containerId) : undefined) {
    if (at.kind === 'component') return at;
  }
  return entity;
}

/** What has to work for this component to be shown. Stops where there is more than one way to reach it. */
function ancestors(store: GraphStore, entity: CodeEntity): CodeEntity[] {
  const chain = [entity];
  for (;;) {
    const at = chain[chain.length - 1];
    const parents = new Set((store.incoming.get(at.id) || []).filter((edge) => edge.kind === 'RENDERS').map((edge) => store.entities.get(edge.from)!));
    const [only] = [...parents].map((parent) => (parent.containerId && parent.kind === 'ui_route' ? store.entities.get(parent.containerId) ?? parent : parent));
    if (parents.size !== 1 || !only || chain.includes(only) || isTestFile(only.file)) return chain;
    chain.push(only);
  }
}
