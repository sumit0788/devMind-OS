import path from 'path';
import { ChangedEntity, CodeEntity, ImpactItem, Limitation, NamedSite } from './types.js';
import { GraphStore, WILDCARD } from './graphStore.js';
import { mayBeProxied } from './httpRoutes.js';
import { RepositoryGraph } from './repositoryGraph.js';
import { PYTHON_EXTENSIONS, UNSUPPORTED_EXTENSIONS } from './sourceFiles.js';

const MAX_LOCATIONS = 12;
/** Path parts that nearly every endpoint has. */
const COMMON_SEGMENT = /^(?:api|v\d+|rest)$/i;
/** Files in a language of their own that import and call JavaScript directly. */
const EMBEDS_SCRIPT = /\.(?:vue|svelte)$/i;

/**
 * What reading the code could not settle for THIS change. A place is only listed when it could really lead to the
 * changed code; everything that is true for every analysis is a note.
 */
export function collectLimitations(before: RepositoryGraph, hasSource: boolean, changes: ChangedEntity[], items: ImpactItem[]): Limitation[] {
  if (changes.length === 0) return [];
  const { store } = before;
  const limitations: Limitation[] = [];
  const changedIds = new Set(changes.map((change) => change.entity.id));
  const changedFiles = new Set(changes.map((change) => change.entity.file));
  const involvedIds = new Set([...changedIds, ...items.map((item) => item.entityId)]);
  const involvedFiles = new Set([...changedFiles, ...items.map((item) => item.file)]);
  const add = (code: Limitation['code'], open: boolean, message: string, locations: NonNullable<Limitation['locations']>) => {
    if (locations.length === 0) return;
    const unique = Array.from(new Map(locations.map(({ file, line, snippet }) => [`${file}:${line}`, { file, line, snippet }])).values());
    limitations.push({ code, open, message, locations: unique.slice(0, MAX_LOCATIONS) });
  };

  // ---- Places that can only be decided by hand

  const functions = changes.filter(
    ({ entity }) =>
      ['function', 'method', 'hook', 'component'].includes(entity.kind) &&
      entity.name !== 'constructor' &&
      // A Python function is only an attribute of its module, and names of modules are resolved.
      !(entity.kind === 'function' && PYTHON_EXTENSIONS.test(entity.file))
  );
  const connected = functions.length > 0 ? connectedFiles(store, changedFiles) : changedFiles;
  const mayBeCalledBy = (site: NamedSite) => functions.some(({ entity }) => entity.name === site.name && (entity.file === site.file || (connected.has(site.file) && isVisibleOutside(store, entity))));
  add(
    'UNRESOLVED_CALL',
    true,
    'These calls use the name of a changed function on a value whose type is unknown. They may or may not reach the changed code and are not counted as impact.',
    store.unresolvedCalls.filter((site) => !involvedIds.has(site.entityId || '') && mayBeCalledBy(site))
  );

  add(
    'DYNAMIC_ACCESS',
    true,
    'A changed object is accessed with a computed key here; which member is read is only known at runtime.',
    store.dynamicAccesses.filter((site) => !involvedIds.has(site.entityId || '') && changes.some(({ entity }) => entity.id === site.targetId || entity.containerId === site.targetId))
  );

  add('STRING_REFERENCE', true, 'The old name is used as a string here, in a place where code is looked up by name. If it means the changed code, it has to be changed by hand.', lookupsByName(before, changes));

  const importedFiles = new Set(Array.from(changedFiles).filter((file) => (store.incoming.get(`${file}#<module>`) || []).some((edge) => edge.kind === 'IMPORTS_MODULE')));
  add(
    'DYNAMIC_IMPORT',
    true,
    'A module is loaded from a path that is put together at runtime here, and the changed file could be the one it loads.',
    store.dynamicImports.filter((site) => Array.from(changedFiles).some((file) => (site.prefix === undefined ? !importedFiles.has(file) && !isStartFile(file) : file.startsWith(site.prefix))))
  );

  const routes = [...items.map((item) => store.entities.get(item.entityId)), ...changes.map((change) => change.entity)].filter((entity): entity is CodeEntity => entity?.kind === 'route');
  add(
    'UNMOUNTED_ROUTER',
    true,
    'No place was found that makes these endpoints available, so their full address is unknown. Nothing in the repository was found to call them either.',
    routes.filter((route) => store.unmountedRoutes.includes(route.id) && !(store.incoming.get(route.id) || []).some((edge) => edge.kind === 'HTTP_CALL')).map((route) => ({ file: route.file, line: route.line, snippet: route.name }))
  );
  add(
    'UNMATCHED_ROUTE_CONSUMER',
    true,
    'The address of these requests ends like an affected endpoint but has more in front of it. They only reach it if a proxy removes that part.',
    hasRewritingProxy(before) ? store.unmatchedHttpCalls.filter((site) => routes.some((route) => couldTarget(site, route))) : []
  );

  const mentions = (file: string, words: string[]) => {
    const text = before.project.sourceFile(file)?.text ?? before.texts.get(file) ?? before.resources.get(file) ?? '';
    return firstMention(text, words);
  };
  const stems = Array.from(changedFiles, (file) => path.posix.basename(file).replace(/\.\w+$/, '')).filter((stem) => stem.length >= 4 && stem !== 'index');
  const names = changes.filter(({ entity }) => entity.kind !== 'import' && entity.kind !== 'statement' && isVisibleOutside(store, entity) && /^\w{4,}$/.test(entity.name)).map(({ entity }) => entity.name);
  const broken = new Map(store.parseErrors.filter((error) => !changedFiles.has(error.file)).map((error) => [error.file, error]));
  add(
    'PARSE_ERROR',
    true,
    'These files have a syntax error of their own and mention the changed code, so a use of it may be missing.',
    Array.from(broken.values()).filter((error) => mentions(error.file, [...names, ...stems])).map((error) => ({ file: error.file, line: error.line, snippet: error.message }))
  );

  const unsupportedChange = Array.from(changedFiles).some((file) => UNSUPPORTED_EXTENSIONS.test(file));
  const tables = changes.filter(({ entity }) => entity.kind === 'model').flatMap(({ entity }) => [entity.name, entity.name.toLowerCase(), `${entity.name.toLowerCase()}s`]);
  const paths = routes.flatMap((route) => route.routePaths || []).filter((item) => item.split('/').filter((part) => part && !COMMON_SEGMENT.test(part)).length > 0);
  add(
    'UNSUPPORTED_LANGUAGE',
    true,
    'These files are in a language whose references are not followed, and they mention the changed code.',
    before.unsupportedFiles
      .filter((file) => !changedFiles.has(file))
      .flatMap((file) => {
        const words = [...(EMBEDS_SCRIPT.test(file) ? [...names, ...stems] : unsupportedChange ? stems : []), ...(/\.sql$/i.test(file) ? tables : paths)];
        const found = words.length > 0 && mentions(file, words);
        return found ? [{ file, ...found }] : [];
      })
  );

  // ---- Notes

  const reached = new Set(items.map((item) => item.path[item.path.length - 1].entityId));
  const unused = changes.filter(({ entity, change }) => change !== 'added' && ['module', 'package', 'style'].includes(entity.kind) && !reached.has(entity.id));
  add(
    'USED_BY_TOOLS',
    false,
    'Nothing in the source refers to these by name. Build tools, scripts and configuration can still use them, and so can names put together at runtime (such as a CSS class built from parts).',
    unused.map(({ entity }) => ({ file: entity.file, line: entity.line, snippet: entity.name }))
  );
  add(
    'UNRESOLVED_IMPORT',
    false,
    'These imports in the affected files already point to files that do not exist, with or without this change.',
    store.unresolvedImports.filter((site) => involvedFiles.has(site.file) && !site.name.includes('#'))
  );
  if ([...involvedFiles].some((file) => PYTHON_EXTENSIONS.test(file))) {
    limitations.push({
      code: 'HEURISTIC_LANGUAGE',
      open: false,
      message: 'Python references are resolved by name and import, without type information. Method calls on instances are only resolved for `self`.',
    });
  }
  limitations.push({
    code: 'STATIC_ANALYSIS',
    open: false,
    message:
      'Results come from reading the code, not running it. Dependency injection by string, configuration outside the repository and timing can create effects that no reading of the code shows.' +
      (hasSource ? '' : ' No modified source was provided, so breakage could not be type-checked.'),
  });
  return limitations;
}

/** Private helpers of a file cannot be called from another file, whatever the call looks like. */
function isVisibleOutside(store: GraphStore, entity: CodeEntity): boolean {
  if (entity.exported || ['method', 'property', 'field', 'model'].includes(entity.kind)) return true;
  const container = entity.containerId ? store.entities.get(entity.containerId) : undefined;
  return Boolean(container && container.kind !== 'module' && isVisibleOutside(store, container));
}

/** Files that can hand values to each other: joined by imports in either direction, over any number of files. */
function connectedFiles(store: GraphStore, start: Set<string>): Set<string> {
  const found = new Set(start);
  const queue = [...start];
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    const id = `${file}#<module>`;
    const next = [
      ...(store.incoming.get(id) || []).filter((edge) => edge.kind === 'IMPORTS_MODULE').map((edge) => edge.file),
      ...(store.outgoing.get(id) || []).filter((edge) => edge.kind === 'IMPORTS_MODULE').map((edge) => store.entities.get(edge.to)!.file),
    ];
    for (const other of next) if (!found.has(other)) queue.push(other) && found.add(other);
  }
  return found;
}

/** `registry['UserService']`, `container.get('UserService')`: a string that selects code, not one that is only data. */
function lookupsByName(before: RepositoryGraph, changes: ChangedEntity[]): NonNullable<Limitation['locations']> {
  const { store } = before;
  const sites: NonNullable<Limitation['locations']> = [];
  const named = changes.filter(
    ({ entity, change }) =>
      (change === 'deleted' || change === 'renamed') &&
      ['function', 'method', 'class', 'component', 'hook', 'model', 'variable'].includes(entity.kind) &&
      /^\w{3,}$/.test(entity.name) &&
      isVisibleOutside(store, entity)
  );
  for (const { entity } of named) {
    // An ordinary word such as 'login' is an argument of many calls; `UserService` is not.
    const isDistinct = /[a-z\d][A-Z]|_/.test(entity.name);
    const quoted = `['"\`]${entity.name}['"\`]`;
    const pattern = new RegExp(`[\\w$)\\]?.]\\s*\\[\\s*${quoted}\\s*\\]${isDistinct ? `|[\\w$]\\s*\\((?:[^()]*,)?\\s*${quoted}\\s*[,)]` : ''}`);
    for (const file of before.files) {
      const text = before.project.sourceFile(file)?.text || before.texts.get(file);
      if (!text || !text.includes(entity.name) || !pattern.test(text)) continue;
      text.split('\n').forEach((line, index) => {
        const match = line.match(pattern);
        if (match && !/^\s*(?:\/\/|\*|#)/.test(line)) sites.push({ file, line: index + 1, snippet: line.trim().slice(0, 200) });
      });
    }
  }
  return sites;
}

/** Files that a person, a tool or the platform starts; that nothing imports them is normal. */
function isStartFile(file: string): boolean {
  return !/\.(?:[cm]?[jt]sx?|py)$/i.test(file) || /(?:^|\/)(?:index|main|server|app|manage|wsgi|asgi|__init__|[\w.-]*config)\.\w+$/i.test(file) || /(?:^|\/)(?:scripts?|tests?|__tests__)\//i.test(file);
}

/** A dev server, nginx or a hosting rule that changes request paths before they reach the API. */
function hasRewritingProxy(before: RepositoryGraph): boolean {
  return before.files.some((file) => {
    if (!/config|vercel\.json$|netlify\.toml$|_redirects$|nginx|\.conf$|proxy/i.test(path.posix.basename(file))) return false;
    const text = before.project.sourceFile(file)?.text ?? before.resources.get(file) ?? '';
    // Hosting rules that send every page to index.html do not touch the API.
    return /pathRewrite|proxy_pass|\brewrite\s*[:(]|"destination"\s*:\s*"https?:|^\/[^\s/]\S*\s+https?:/im.test(text);
  });
}

function couldTarget(site: NamedSite, route: CodeEntity): boolean {
  const [method, url = ''] = site.name.split(/ (.*)/s);
  if (/https?:/.test(url) && !/localhost|127\.0\.0\.1/.test(url)) return false;
  if (method !== 'ANY' && route.httpMethod !== 'ALL' && method !== route.httpMethod) return false;
  return (route.routePaths || []).some((item) => mayBeProxied(item, url.replace(/…/g, WILDCARD)));
}

function firstMention(text: string, words: string[]): { line: number; snippet: string } | undefined {
  const wanted = Array.from(new Set(words)).filter((word) => text.includes(word));
  if (wanted.length === 0) return undefined;
  const pattern = new RegExp(`(?<![\\w])(?:${wanted.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\w])`);
  const lines = text.split('\n');
  const index = lines.findIndex((line) => pattern.test(line));
  return index < 0 ? undefined : { line: index + 1, snippet: lines[index].trim().slice(0, 200) };
}
