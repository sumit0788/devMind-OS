import path from 'path';
import { GraphStore } from '../twin/impact/graphStore.js';
import { PRISMA_EXTENSIONS, PYTHON_EXTENSIONS, isTestFile } from '../twin/impact/sourceFiles.js';
import { CodeEntity } from '../twin/impact/types.js';
import { Page, fileLabel, isDataModel, pagesOf, shortName } from './features.js';
import { Architecture, ArchitectureBox, ArchitectureLayer, DataTable, FeatureMap, LayerId } from './types.js';

const MAX_BOXES = 6;
const MAX_FILES_LISTED = 12;
const MAX_FIELDS = 12;

const LAYERS: Omit<ArchitectureLayer, 'boxes'>[] = [
  { id: 'screens', title: 'Screens', side: 'browser' },
  { id: 'components', title: 'Building blocks', side: 'browser' },
  { id: 'client', title: 'Browser logic', side: 'browser' },
  { id: 'endpoints', title: 'API endpoints', side: 'server' },
  { id: 'checks', title: 'Checks', side: 'server' },
  { id: 'logic', title: 'Server logic', side: 'server' },
  { id: 'data', title: 'Data', side: 'outside' },
  { id: 'services', title: 'Outside services', side: 'outside' },
  { id: 'programs', title: 'Programs and tools', side: 'other' },
];

const DATABASES: [RegExp, string][] = [
  [/^(?:pg|postgres|psycopg2(?:-binary)?|asyncpg)$/, 'PostgreSQL'], [/^(?:mongoose|mongodb|pymongo|flask-pymongo|motor)$/, 'MongoDB'], [/^(?:mysql2?|pymysql|mysqlclient)$/, 'MySQL'],
  [/^(?:sqlite3|better-sqlite3)$/, 'SQLite'], [/^(?:redis|ioredis)$/, 'Redis'],
];
const IMPORTS_DATABASE = /(?:from|import|require\()\s*['"]?(?:pg|postgres|psycopg2|asyncpg|mongodb|pymongo|motor|mysql2?|pymysql|MySQLdb|sqlite3|better-sqlite3)(?:['"/. \n]|$)/m;
const DATABASE_ADDRESS: [RegExp, string][] = [[/\bsqlite:\/\/\/|\bimport sqlite3\b/, 'SQLite'], [/\bpostgres(?:ql)?(?:\+\w+)?:\/\//, 'PostgreSQL'], [/\bmongodb(?:\+srv)?:\/\//, 'MongoDB'], [/\bmysql(?:\+\w+)?:\/\//, 'MySQL']];
const PRISMA_DATABASE: Record<string, string> = { postgresql: 'PostgreSQL', postgres: 'PostgreSQL', mysql: 'MySQL', sqlite: 'SQLite', mongodb: 'MongoDB', sqlserver: 'SQL Server', cockroachdb: 'CockroachDB' };

/** Packages that talk to somebody else's server. */
const SERVICES: [RegExp, string, string][] = [
  [/^stripe$|^@stripe\//, 'Stripe', 'Payments'], [/^razorpay$/, 'Razorpay', 'Payments'], [/^(?:nodemailer|flask-mail)$/, 'Mail server', 'Sends email'], [/^@sendgrid\//, 'SendGrid', 'Sends email'], [/^resend$/, 'Resend', 'Sends email'],
  [/^twilio$/, 'Twilio', 'Sends messages'], [/^cloudinary$/, 'Cloudinary', 'Stores images'], [/^(?:aws-sdk|boto3)$|^@aws-sdk\//, 'AWS', 'Cloud services'], [/^firebase(?:-admin)?$/, 'Firebase', 'Accounts and data'],
  [/^@supabase\//, 'Supabase', 'Accounts and data'], [/^openai$/, 'OpenAI', 'AI answers'], [/^@anthropic-ai\/|^anthropic$/, 'Anthropic', 'AI answers'], [/^@google\/(?:generative-ai|genai)$|^google-generativeai$/, 'Google Gemini', 'AI answers'],
  [/^passport-google|^google-auth-library$/, 'Google', 'Sign in'], [/^passport-github/, 'GitHub', 'Sign in'], [/^@sentry\/|^sentry-sdk$/, 'Sentry', 'Error reports'],
];
const HOSTS: [RegExp, string, string][] = [
  [/(^|\.)github\.com$/, 'GitHub', 'Repository data'], [/generativelanguage\.googleapis\.com$/, 'Google Gemini', 'AI answers'], [/(^|\.)googleapis\.com$/, 'Google', 'Google services'],
  [/api\.openai\.com$/, 'OpenAI', 'AI answers'], [/api\.anthropic\.com$/, 'Anthropic', 'AI answers'], [/api\.stripe\.com$/, 'Stripe', 'Payments'],
];
const CALLS_ADDRESS = /(?:fetch\w*|axios(?:\.\w+)?|requests\.\w+|httpx\.\w+|\.(?:get|post|put|delete|request))\(\s*[`'"]https?:\/\/([\w.-]+)/g;

export function describeArchitecture(store: GraphStore, files: string[], texts: Map<string, string>, lines: Map<string, number>, packages: Set<string>, features: FeatureMap): Architecture {
  const inUse = (file: string) => !isTestFile(file);
  const kinds = (file: string) => new Set((store.entitiesByFile.get(file) || []).map((entity) => entity.kind));
  const isEmptyPackage = (file: string) => path.posix.basename(file) === '__init__.py' && !kinds(file).has('function') && !kinds(file).has('class');
  const pages = [...pagesOf(store).values()];
  const engines = findDatabases(texts, packages);
  const sources = files.filter((file) => /\.(?:[cm]?[jt]sx?|py)$/.test(file) && inUse(file) && !/\.config\.[cm]?[jt]s$|\.d\.ts$|(^|\/)migrations?\//.test(file) && (lines.get(file) || 0) > 0 && !isEmptyPackage(file));

  // ---- Which side a file runs on: whatever is imported from there ----
  const imports = new Map<string, Set<string>>();
  for (const edges of store.outgoing.values()) {
    for (const edge of edges) {
      const [from, to] = [store.entities.get(edge.from)?.file, store.entities.get(edge.to)?.file];
      // Code that is loaded late has no import at the top, but it is used all the same.
      if (['HTTP_CALL', 'TYPE_REF', 'MUTATED_BY', 'EVENT'].includes(edge.kind) || !from || !to || from === to) continue;
      if (!imports.has(from)) imports.set(from, new Set());
      imports.get(from)!.add(to);
    }
  }
  const importedFrom = (start: string[]) => {
    const seen = new Set(start);
    for (const file of seen) for (const next of imports.get(file) || []) seen.add(next);
    return seen;
  };
  const isUi = (file: string) => kinds(file).has('component') || kinds(file).has('ui_route');
  const browser = importedFrom(sources.filter(isUi));
  const server = importedFrom(sources.filter((file) => kinds(file).has('route')));
  const shownAt = new Set(pages.map((page) => page.component.file));
  const sends = (file: string) => (store.entitiesByFile.get(file) || []).some((entity) => (store.outgoing.get(entity.id) || []).some((edge) => edge.kind === 'HTTP_CALL'));
  const runsInBrowser = (file: string) => !PYTHON_EXTENSIONS.test(file) && (sends(file) || /\b(?:document|window)\.\w/.test(texts.get(file) || ''));
  const checkFiles = new Set(features.stations.filter((station) => station.kind === 'check').map((station) => station.file));
  const mounts = new Set([...store.outgoing.values()].flat().filter((edge) => edge.kind === 'MOUNTED_BY').map((edge) => store.entities.get(edge.to)!.file));

  const layerOf = (file: string): LayerId => {
    const own = store.entitiesByFile.get(file) || [];
    if (PRISMA_EXTENSIONS.test(file) || own.some(isDataModel)) return 'data';
    if (kinds(file).has('route') || mounts.has(file)) return 'endpoints';
    if (checkFiles.has(file) || /(^|\/)middlewares?\//i.test(file)) return 'checks';
    if (shownAt.has(file) || (isUi(file) && /(^|\/)(?:pages|screens|views)\//.test(file))) return 'screens';
    if (isUi(file) || [...(imports.get(file) || [])].some(isUi)) return 'components';
    if (server.has(file)) return 'logic';
    if (browser.has(file) || runsInBrowser(file)) return 'client';
    return 'programs';
  };

  // ---- Boxes: one per folder ----
  const layers: ArchitectureLayer[] = [];
  const boxOf = new Map<string, string>();
  const all = [...sources, ...files.filter((file) => PRISMA_EXTENSIONS.test(file))];
  const byLayer = new Map<LayerId, string[]>();
  for (const file of all) byLayer.set(layerOf(file), [...(byLayer.get(layerOf(file)) || []), file]);
  for (const layer of LAYERS) {
    const members = byLayer.get(layer.id);
    if (!members) continue;
    const folders = new Map<string, string[]>();
    if (layer.id === 'data') {
      const tables = members.flatMap((file) => (store.entitiesByFile.get(file) || []).filter(isDataModel).map((entity) => ({ file, name: shortName(entity) })));
      const box: ArchitectureBox = { id: 'data:0', name: engines.join(' and ') || 'Data models', folder: '', files: tables.map((table) => table.name).slice(0, MAX_FILES_LISTED), count: tables.length, lines: members.reduce((sum, file) => sum + lines.get(file)!, 0), unit: 'data model' };
      members.forEach((file) => boxOf.set(file, box.id));
      layers.push({ ...layer, boxes: [box] });
      continue;
    }
    for (const file of members) folders.set(path.posix.dirname(file), [...(folders.get(path.posix.dirname(file)) || []), file]);
    const sorted = [...folders].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
    const shown = sorted.length > MAX_BOXES ? [...sorted.slice(0, MAX_BOXES - 1), ['', sorted.slice(MAX_BOXES - 1).flatMap(([, items]) => items)] as [string, string[]]] : sorted;
    const lastName = (folder: string) => (folder === '' ? 'Other folders' : folder === '.' ? 'Top folder' : path.posix.basename(folder));
    const names = shown.map(([folder]) => lastName(folder));
    layers.push({
      ...layer,
      boxes: shown.map(([folder, items], index) => {
        const id = `${layer.id}:${index}`;
        items.forEach((file) => boxOf.set(file, id));
        // Two folders called utils need their parent to tell them apart.
        const name = items.length === 1 ? fileLabel(items[0]) : folder && names.filter((item) => item === names[index]).length > 1 ? folder.split('/').slice(-2).join('/') : names[index];
        items.sort((a, b) => lines.get(b)! - lines.get(a)!);
        return { id, name, folder: folder === '.' ? '' : folder, files: items.slice(0, MAX_FILES_LISTED), count: items.length, lines: items.reduce((sum, file) => sum + lines.get(file)!, 0), unit: 'file' };
      }),
    });
  }

  // ---- Links: which box needs which ----
  const links = new Map<string, { from: string; to: string; pairs: Set<string>; requests: boolean }>();
  for (const edges of store.outgoing.values()) {
    for (const edge of edges) {
      if (edge.kind === 'IMPORT_BINDING' || edge.kind === 'MOUNTED_BY' || edge.kind === 'EVENT' || (edge.kind === 'IMPORTS_MODULE' && edge.partial)) continue;
      const [fromFile, toFile] = [store.entities.get(edge.from)?.file, store.entities.get(edge.to)?.file];
      const [from, to] = [boxOf.get(fromFile || ''), boxOf.get(toFile || '')];
      if (!from || !to || from === to) continue;
      const key = `${from}>${to}`;
      if (!links.has(key)) links.set(key, { from, to, pairs: new Set(), requests: false });
      const link = links.get(key)!;
      link.pairs.add(`${fromFile}>${toFile}`);
      if (edge.kind === 'HTTP_CALL') link.requests = true;
    }
  }

  // ---- A database that is used with plain SQL may have no model files ----
  const models = findTables(store, texts);
  // Migrations repeat the models in SQL: `daily_stats` is DailyStats, `users` is User.
  const plain = (name: string) => name.toLowerCase().replace(/_/g, '').replace(/s$/, '');
  const known = new Set(models.map((table) => plain(table.name)));
  const tables = [...models, ...findSqlTables(texts).filter((table) => !known.has(plain(table.name)))];
  if (!byLayer.has('data') && engines.length > 0) {
    const box: ArchitectureBox = { id: 'data:0', name: engines.join(' and '), folder: '', files: tables.map((table) => table.name).slice(0, MAX_FILES_LISTED), count: tables.length, lines: 0, unit: 'data model' };
    const at = layers.findIndex((layer) => layer.id === 'programs');
    layers.splice(at < 0 ? layers.length : at, 0, { ...LAYERS.find((layer) => layer.id === 'data')!, boxes: [box] });
  }
  const hasData = layers.some((layer) => layer.id === 'data');
  for (const [file, from] of boxOf) {
    if (!hasData || from === 'data:0' || !IMPORTS_DATABASE.test(texts.get(file) || '')) continue;
    const key = `${from}>data:0`;
    if (!links.has(key)) links.set(key, { from, to: 'data:0', pairs: new Set(), requests: false });
    links.get(key)!.pairs.add(file);
  }

  const services = findServices(texts, packages);
  if (services.length > 0) {
    const at = layers.findIndex((layer) => layer.id === 'programs');
    const boxes = services.slice(0, MAX_BOXES).map((service, index): ArchitectureBox => ({ id: `services:${index}`, name: service.name, folder: '', files: [service.purpose], count: 1, lines: 0, unit: 'service' }));
    layers.splice(at < 0 ? layers.length : at, 0, { ...LAYERS.find((layer) => layer.id === 'services')!, boxes });
    boxes.forEach((box, index) => {
      for (const file of services[index].files) {
        const from = boxOf.get(file);
        if (!from) continue;
        const key = `${from}>${box.id}`;
        if (!links.has(key)) links.set(key, { from, to: box.id, pairs: new Set(), requests: false });
        links.get(key)!.pairs.add(file);
      }
    });
  }

  return {
    layers,
    links: [...links.values()].map(({ from, to, pairs, requests }) => ({ from, to, count: pairs.size, requests })),
    tables,
    screens: findScreens(pages, features),
    settings: findSettings(texts),
    messages: findMessages(store),
    folders: findFolders(files, lines),
  };
}

function findDatabases(texts: Map<string, string>, packages: Set<string>): string[] {
  const found = new Set<string>();
  for (const [file, text] of texts) {
    const provider = PRISMA_EXTENSIONS.test(file) && /datasource\s+\w+\s*\{[^}]*provider\s*=\s*"(\w+)"/.exec(text)?.[1];
    if (provider) found.add(PRISMA_DATABASE[provider] ?? provider);
  }
  for (const name of packages) for (const [pattern, label] of DATABASES) if (pattern.test(name)) found.add(label);
  if (found.size === 0) {
    const code = [...texts].filter(([file]) => /\.(?:[cm]?[jt]s|py)$/.test(file) && !isTestFile(file)).map(([, text]) => text);
    for (const [pattern, label] of DATABASE_ADDRESS) if (code.some((text) => pattern.test(text))) found.add(label);
  }
  return [...found];
}

/** Tables written as CREATE TABLE, in .sql files or inside code. */
function findSqlTables(texts: Map<string, string>): DataTable[] {
  const tables = new Map<string, DataTable>();
  for (const [file, text] of texts) {
    if (!/\.(?:sql|[cm]?[jt]s|py)$/.test(file) || isTestFile(file)) continue;
    for (const match of text.matchAll(/\bCREATE TABLE\s+(?:IF NOT EXISTS\s+)?(?:\w+\.)?["'`]?(\w+)["'`]?\s*\(/gi)) {
      let depth = 1;
      let end = match.index + match[0].length;
      const start = end;
      while (end < text.length && depth > 0) depth += { '(': 1, ')': -1 }[text[end++]] ?? 0;
      const columns = text.slice(start, end - 1).split(/,(?![^(]*\))/).map((column) => column.trim());
      const fields = columns.flatMap((column) => {
        const [, name, type] = /^["'`]?(\w+)["'`]?\s+(\w+)/.exec(column) ?? [];
        return name && !/^(?:primary|foreign|unique|constraint|check|key|index)$/i.test(name) ? [{ name, type: type.toLowerCase() }] : [];
      });
      const targets = [...new Set(columns.flatMap((column) => /\bREFERENCES\s+["'`]?(\w+)/i.exec(column)?.[1] ?? []))];
      tables.set(match[1].toLowerCase(), { name: match[1], file, line: text.slice(0, match.index).split('\n').length, fields: fields.slice(0, MAX_FIELDS), moreFields: Math.max(0, fields.length - MAX_FIELDS), links: targets.map((to) => ({ to, many: false })) });
    }
  }
  for (const table of tables.values()) table.links = table.links.flatMap(({ to }) => (tables.has(to.toLowerCase()) ? [{ to: tables.get(to.toLowerCase())!.name, many: false }] : []));
  return [...tables.values()];
}

function findServices(texts: Map<string, string>, packages: Set<string>): { name: string; purpose: string; files: string[] }[] {
  const services = new Map<string, { name: string; purpose: string; files: Set<string> }>();
  const add = (name: string, purpose: string, file?: string) => {
    if (!services.has(name)) services.set(name, { name, purpose, files: new Set() });
    if (file) services.get(name)!.files.add(file);
  };
  const code = [...texts].filter(([file]) => /\.(?:[cm]?[jt]sx?|py)$/.test(file) && !isTestFile(file));
  for (const name of packages) {
    const service = SERVICES.find(([pattern]) => pattern.test(name));
    if (!service) continue;
    // Python packages are installed with dashes and imported with underscores.
    const importing = new RegExp(`(?:from|import|require\\()\\s*['"]?(?:${escape(name)}|${escape(name.replace(/-/g, '_'))})(?:['"/. ]|$)`, 'im');
    const using = code.filter(([, text]) => importing.test(text));
    // An installed package nobody imports is not a connection.
    for (const [file] of using) add(service[1], service[2], file);
  }
  for (const [file, text] of code) {
    for (const [, host] of text.matchAll(CALLS_ADDRESS)) {
      if (/^(?:localhost|127\.|0\.0\.0\.0|example\.)|\.(?:test|local|example)$/.test(host)) continue;
      const known = HOSTS.find(([pattern]) => pattern.test(host));
      add(known?.[1] ?? host, known?.[2] ?? 'Called over the internet', file);
    }
  }
  return [...services.values()].map(({ name, purpose, files }) => ({ name, purpose, files: [...files] }));
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

function findTables(store: GraphStore, texts: Map<string, string>): DataTable[] {
  const entities = [...store.entities.values()].filter((entity) => isDataModel(entity) && !isTestFile(entity.file));
  const names = new Map(entities.map((entity) => [modelName(entity), entity]));
  const tableNames = new Map(
    entities.map((entity) => [/__tablename__\s*=\s*['"](\w+)/.exec(sourceOf(texts, entity))?.[1] ?? modelName(entity).toLowerCase(), modelName(entity)])
  );
  return entities.map((entity) => {
    const own = PRISMA_EXTENSIONS.test(entity.file) || PYTHON_EXTENSIONS.test(entity.file) ? sourceOf(texts, entity) : texts.get(entity.file) || '';
    const fields: DataTable['fields'] = [];
    const links = new Map<string, boolean>();
    if (PRISMA_EXTENSIONS.test(entity.file)) {
      for (const [, name, type, list] of own.matchAll(/^[ \t]+(\w+)[ \t]+(\w+)(\[\])?/gm)) {
        if (names.has(type)) links.set(type, Boolean(list));
        else fields.push({ name, type: type.toLowerCase() });
      }
    } else if (PYTHON_EXTENSIONS.test(entity.file)) {
      for (const [, name, call] of own.matchAll(/^[ \t]+(\w+)[^=\n]*=[ \t]*(?:\w+\.)?((?:Column|mapped_column|\w+Field|ForeignKey|relationship|Field)\(.*)/gm)) {
        const target = /ForeignKey\(\s*['"]?(\w+)/.exec(call)?.[1];
        const model = target && (names.has(target) ? target : tableNames.get(target.toLowerCase()));
        if (model) links.set(model, false);
        if (!/^relationship/.test(call)) fields.push({ name, type: (/^(?:Column|mapped_column)\(\s*(?:\w+\.)?(\w+)/.exec(call)?.[1] ?? /^(\w+)Field/.exec(call)?.[1] ?? '').toLowerCase() });
      }
    } else {
      for (const [, list, target] of own.matchAll(/(\[\s*\{[^{}]*)?\bref\s*:\s*['"](\w+)['"]/g)) if (names.has(target)) links.set(target, Boolean(list));
      const start = /new\s+(?:mongoose\.)?Schema\s*(?:<[^>]*>)?\s*\(\s*\{/.exec(own);
      for (const [name, value] of start ? entriesOf(own, start.index + start[0].length) : []) {
        const type = /^\{\s*type\s*:\s*([\w.]+)/.exec(value)?.[1] ?? /^[\w.]+/.exec(value)?.[0];
        fields.push({ name, type: (type?.split('.').pop() ?? (value.startsWith('[') || /type\s*:\s*\[/.test(value) ? 'list' : 'object')).toLowerCase() });
      }
    }
    return { name: modelName(entity), file: entity.file, line: entity.line, fields: fields.slice(0, MAX_FIELDS), moreFields: Math.max(0, fields.length - MAX_FIELDS), links: [...links].map(([to, many]) => ({ to, many })) };
  });
}

/** Keys and values of the object literal that is open at `at`, without those of objects inside it. */
function entriesOf(text: string, at: number): [string, string][] {
  const parts: string[] = [''];
  for (let depth = 1, quote = ''; at < text.length; at++) {
    const letter = text[at];
    if (!quote && text.startsWith('//', at)) at = text.indexOf('\n', at) < 0 ? text.length : text.indexOf('\n', at);
    else if (!quote && text.startsWith('/*', at)) at = text.indexOf('*/', at) < 0 ? text.length : text.indexOf('*/', at) + 1;
    else {
      if (quote) quote = letter === quote && text[at - 1] !== '\\' ? '' : quote;
      else if (/['"`]/.test(letter)) quote = letter;
      else if (/[{[(]/.test(letter)) depth++;
      else if (/[}\])]/.test(letter)) depth--;
      if (depth === 0) break;
      if (depth === 1 && letter === ',' && !quote) parts.push('');
      else parts[parts.length - 1] += letter;
    }
  }
  return parts.flatMap((part) => {
    const match = /^\s*['"]?(\w+)['"]?\s*:\s*([\s\S]+)$/.exec(part);
    return match ? [[match[1], match[2]] as [string, string]] : [];
  });
}

/** mongoose.model('User', ...) is called User whatever its file is called. */
const modelName = (entity: CodeEntity) => /\bmodel\(\s*['"](\w+)/.exec(entity.snippet)?.[1] ?? shortName(entity);
const sourceOf = (texts: Map<string, string>, entity: CodeEntity) => (texts.get(entity.file) || '').split('\n').slice(entity.line - 1, entity.endLine).join('\n');

function findScreens(pages: Page[], features: FeatureMap): Architecture['screens'] {
  const uses = features.features.flatMap((feature) => feature.uses);
  return pages.map(({ address, component, guard }) => ({
    path: address,
    component: shortName(component),
    file: component.file,
    guard,
    requests: uses.filter((use) => use.screen === shortName(component)).map((use) => `${use.method} ${use.path}`),
  }));
}

function findSettings(texts: Map<string, string>): Architecture['settings'] {
  const settings = new Map<string, Set<string>>();
  for (const [file, text] of texts) {
    if (!/\.(?:[cm]?[jt]sx?|py|prisma)$/.test(file) || isTestFile(file)) continue;
    for (const match of text.matchAll(/(?:process\.env|import\.meta\.env)\.([A-Z][A-Z0-9_]+)|process\.env\[['"]([A-Z][A-Z0-9_]+)|os\.(?:getenv|environ\.get)\(\s*['"]([A-Z][A-Z0-9_]+)|os\.environ\[['"]([A-Z][A-Z0-9_]+)|\benv\("([A-Z][A-Z0-9_]+)"\)/g)) {
      const name = match.slice(1).find(Boolean)!;
      if (/^(?:NODE_ENV|DEV|PROD|MODE)$/.test(name)) continue;
      settings.set(name, (settings.get(name) || new Set()).add(file));
    }
  }
  return [...settings].map(([name, files]) => ({ name, files: [...files].slice(0, 4) })).sort((a, b) => a.name.localeCompare(b.name));
}

/** Live messages, such as those of Socket.IO, that both sides of the code know. */
function findMessages(store: GraphStore): Architecture['messages'] {
  const messages = new Map<string, { senders: Set<string>; listeners: Set<string> }>();
  for (const site of store.eventSites) {
    if (isTestFile(site.file) || /^(?:connect(?:ion)?|disconnect|error|close|open|finish|end|data|message|exit|SIG\w+|uncaughtException|unhandledRejection|listening)$/.test(site.name)) continue;
    if (!messages.has(site.name)) messages.set(site.name, { senders: new Set(), listeners: new Set() });
    messages.get(site.name)![site.direction === 'emit' ? 'senders' : 'listeners'].add(site.file);
  }
  return [...messages]
    .filter(([, { senders, listeners }]) => senders.size > 0 && listeners.size > 0)
    .map(([name, { senders, listeners }]) => ({ name, senders: [...senders].slice(0, 3), listeners: [...listeners].slice(0, 3) }));
}

function findFolders(files: string[], lines: Map<string, number>): Architecture['folders'] {
  const folders = new Map<string, { files: number; lines: number }>();
  for (const file of files) {
    const parts = file.split('/').slice(0, -1);
    for (let depth = 1; depth <= Math.min(parts.length, 3); depth++) {
      const folder = parts.slice(0, depth).join('/');
      const entry = folders.get(folder) || { files: 0, lines: 0 };
      folders.set(folder, { files: entry.files + 1, lines: entry.lines + (lines.get(file) || 0) });
    }
  }
  return [...folders].map(([folder, totals]) => ({ path: folder, ...totals })).sort((a, b) => a.path.localeCompare(b.path)).slice(0, 80);
}
