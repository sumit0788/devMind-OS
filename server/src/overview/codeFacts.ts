import { builtinModules } from 'module';
import path from 'path';
import ts from 'typescript';
import { GraphStore } from '../twin/impact/graphStore.js';
import { RepositoryGraph } from '../twin/impact/repositoryGraph.js';
import { PYTHON_EXTENSIONS, TS_EXTENSIONS, isTestFile } from '../twin/impact/sourceFiles.js';
import { CodeEntity } from '../twin/impact/types.js';

export interface Place {
  file: string;
  line: number;
  text: string;
}

/** A named function with everything inside it that has no name of its own. */
export interface CodePart {
  name: string;
  file: string;
  line: number;
  lines: number;
  /** Ways through it: every if, loop, case, catch and condition adds one. */
  branches: number;
  isComponent: boolean;
}

export interface RiskyPlace extends Place {
  what: string;
  fix: string;
  /** Lets somebody else run commands, read data or take over accounts. */
  severe: boolean;
}

export interface CodeFacts {
  parts: CodePart[];
  risky: RiskyPlace[];
  /** Errors that are caught and thrown away. */
  silentCatches: Place[];
  catches: number;
  leftovers: Place[];
}

const RISKS = {
  eval: { what: 'Text is run as code', fix: 'Whoever controls the text controls the program. Parse the data instead.', severe: true },
  sql: { what: 'Values are pasted into a database query', fix: 'Somebody can add their own SQL. Pass the values as parameters.', severe: true },
  shell: { what: 'Values are pasted into a shell command', fix: 'Somebody can add their own command. Pass the arguments as a list, without a shell.', severe: true },
  html: { what: 'HTML is inserted without cleaning it', fix: 'A script inside it would run for other people. Show it as text, or clean it first.', severe: false },
  password: { what: 'Passwords are stored with a fast hash', fix: 'Leaked hashes can be guessed in seconds. Use bcrypt, scrypt or argon2.', severe: true },
  tls: { what: 'Certificates are not checked', fix: 'Anybody in between can read the traffic. Leave the check on, and give it the certificate if needed.', severe: false },
  cors: { what: 'Every website may send requests as the signed-in user', fix: 'List the addresses that may use the API.', severe: true },
  random: { what: 'A secret value is made with Math.random', fix: 'It can be predicted. Use crypto.randomBytes or crypto.randomUUID.', severe: false },
  debug: { what: 'Debug mode is switched on in the code', fix: 'It shows internals to visitors and can run code. Read it from a setting.', severe: false },
} as const;

const QUERY_METHODS = /^(?:query|execute|raw|\$queryRawUnsafe|\$executeRawUnsafe|exec|all|get|run|prepare)$/;
const SQL_START = /^\s*(?:SELECT\b[\s\S]*\bFROM|INSERT\s+INTO|UPDATE\b[\s\S]*\bSET|DELETE\s+FROM)\b/i;
const FAST_HASH = /^(?:md5|sha-?1|sha-?256|sha-?512)$/i;
const CLEANS = /purify|sanitiz|escape|highlight|marked|katex|JSON\.stringify/i;

type Report = (kind: keyof typeof RISKS, node: ts.Node, severe?: boolean) => void;

export function readCode(graph: RepositoryGraph, files: string[], texts: Map<string, string>): CodeFacts {
  const facts: CodeFacts = { parts: [], risky: [], silentCatches: [], catches: 0, leftovers: [] };
  for (const file of files) {
    const text = texts.get(file) ?? '';
    const source = TS_EXTENSIONS.test(file) ? graph.project.sourceFile(file) : undefined;
    if (source) readTypeScript(file, source, facts);
    else if (PYTHON_EXTENSIONS.test(file)) readPython(file, text, graph.store, facts);
    findLeftovers(file, text, facts);
  }
  return facts;
}

function readTypeScript(file: string, source: ts.SourceFile, facts: CodeFacts) {
  const lineOf = (position: number) => source.getLineAndCharacterOfPosition(position).line + 1;
  const place = (node: ts.Node): Place => {
    const line = lineOf(node.getStart(source));
    return { file, line, text: source.text.split('\n', line)[line - 1].trim().slice(0, 120) };
  };
  const risk: Report = (kind, node, severe = RISKS[kind].severe) => facts.risky.push({ ...place(node), ...RISKS[kind], severe });

  const visit = (node: ts.Node, part: CodePart | null, scope: ts.Node | null) => {
    let current = part;
    if (ts.isFunctionLike(node) && 'body' in node && node.body) {
      const name = nameOf(node);
      scope = name || !scope ? node : scope;
      if (name) {
        const start = lineOf(node.getStart(source));
        current = { name, file, line: start, lines: lineOf(node.getEnd()) - start + 1, branches: 1, isComponent: /^[A-Z]/.test(name) && /\.[jt]sx$/.test(file) };
        facts.parts.push(current);
      }
    }
    if (current && isBranch(node, current.isComponent)) current.branches++;
    if (ts.isCatchClause(node)) {
      facts.catches++;
      if (node.block.statements.length === 0 && !/\/[/*]/.test(node.block.getText(source))) facts.silentCatches.push(place(node));
    }
    findRisks(node, scope, source, risk);
    ts.forEachChild(node, (child) => visit(child, current, scope));
  };
  visit(source, null, null);
}

function nameOf(node: ts.Node): string | null {
  const own = (node as ts.FunctionDeclaration).name;
  if (own) return own.getText();
  if (ts.isConstructorDeclaration(node)) return 'constructor';
  let parent = node.parent;
  // const save = useCallback(async () => ...), export const get = asyncHandler(async ...)
  while (parent && (ts.isCallExpression(parent) || ts.isParenthesizedExpression(parent) || ts.isAsExpression(parent))) {
    if (ts.isCallExpression(parent) && ts.isPropertyAccessExpression(parent.expression)) return null;
    parent = parent.parent;
  }
  if (parent && (ts.isVariableDeclaration(parent) || ts.isPropertyAssignment(parent) || ts.isPropertyDeclaration(parent))) return parent.name.getText();
  if (parent && ts.isBinaryExpression(parent) && ts.isPropertyAccessExpression(parent.left)) return parent.left.name.text;
  return null;
}

function isBranch(node: ts.Node, isComponent: boolean): boolean {
  if (ts.isIfStatement(node) || ts.isIterationStatement(node, false) || ts.isCaseClause(node) || ts.isCatchClause(node) || ts.isConditionalExpression(node)) return true;
  // In a component `&&` mostly shows or hides something, which is easy to follow.
  return !isComponent && ts.isBinaryExpression(node) && [ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken].includes(node.operatorToken.kind);
}

/** The parts of a text that are not known in advance. */
function valuesIn(node: ts.Node, source: ts.SourceFile): string[] {
  const isKnown = (value: string) =>
    // CONSTANT_NAMES and settings do not come from outside, and '?' only marks the place of a parameter.
    /^[A-Z][A-Z\d_.]*$/.test(value) || /^(?:process\.)?(?:env|config|settings)\.[\w.]+$/.test(value) || /^[\d.]+$/.test(value) || /['"`]\?['"`]/.test(value);
  if (ts.isTemplateExpression(node)) {
    return node.templateSpans
      // `$${index}` numbers a parameter.
      .filter((_, index) => !(index === 0 ? node.head.text : node.templateSpans[index - 1].literal.text).endsWith('$'))
      .map((span) => span.expression.getText(source))
      .filter((value) => !isKnown(value));
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) return [...valuesIn(node.left, source), ...valuesIn(node.right, source)];
  if (ts.isParenthesizedExpression(node)) return valuesIn(node.expression, source);
  return ts.isStringLiteralLike(node) || isKnown(node.getText(source)) ? [] : [node.getText(source)];
}
const isAssembled = (node: ts.Node, source: ts.SourceFile) => (ts.isTemplateExpression(node) || ts.isBinaryExpression(node)) && valuesIn(node, source).length > 0;

/** The value is handed to the function, directly or through one variable. Values it makes itself are much less of a risk. */
function isHandedIn(values: string[], scope: ts.Node | null, source: ts.SourceFile): boolean {
  if (!scope) return false;
  const given = (scope as ts.FunctionDeclaration).parameters.flatMap((parameter) => parameter.name.getText(source).match(/[\w$]+/g) ?? []);
  const isGiven = (text: string) => (text.match(/(?<![\w$.])[A-Za-z_$][\w$]*/g) ?? []).some((name) => given.includes(name) || /^(?:req|request|ctx)$/.test(name));
  const assigned = [...scope.getText(source).matchAll(/\b(?:const|let|var)\s+(\w+|\{[^}]*\}|\[[^\]]*\])[^=\n]*=\s*([^;\n]+)/g)];
  return values.some((value) => {
    const [name] = value.match(/[A-Za-z_$][\w$]*/) ?? [''];
    return isGiven(value) || assigned.some(([, target, from]) => (target.match(/[\w$]+/g) ?? ['']).includes(name) && isGiven(from));
  });
}

const startOf = (node: ts.Node): string => {
  if (ts.isTemplateExpression(node)) return [node.head.text, ...node.templateSpans.map((span) => span.literal.text)].join('?');
  if (ts.isBinaryExpression(node)) return startOf(node.left) + startOf(node.right);
  return ts.isStringLiteralLike(node) ? node.text : '?';
};

function findRisks(node: ts.Node, scope: ts.Node | null, source: ts.SourceFile, risk: Report) {
  if (ts.isNewExpression(node) && node.expression.getText(source) === 'Function') risk('eval', node);
  if (ts.isCallExpression(node)) {
    const called = ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : node.expression.getText(source);
    const [first] = node.arguments;
    if (node.expression.getText(source) === 'eval' && first && !ts.isStringLiteralLike(first)) risk('eval', node);
    if (first && QUERY_METHODS.test(called) && SQL_START.test(startOf(first)) && isAssembled(first, source)) risk('sql', node, isHandedIn(valuesIn(first, source), scope, source));
    if (first && /^exec(?:Sync)?$/.test(called) && /child_process/.test(source.text) && !SQL_START.test(startOf(first)) && isAssembled(first, source)) risk('shell', node, isHandedIn(valuesIn(first, source), scope, source));
    if (first && called === 'createHash' && ts.isStringLiteralLike(first) && FAST_HASH.test(first.text) && scope && /passw/i.test(scope.getText(source))) risk('password', node);
    if (called === 'cors' && first && ts.isObjectLiteralExpression(first)) {
      const value = (name: string) => first.properties.find((item) => item.name?.getText(source) === name)?.getText(source) ?? '';
      if (/:\s*(?:true|['"]\*['"])$/.test(value('origin')) && /:\s*true$/.test(value('credentials'))) risk('cors', node);
    }
    if (node.expression.getText(source) === 'Math.random') {
      for (let at: ts.Node = node; at.parent && at !== scope; at = at.parent) {
        const target = ts.isVariableDeclaration(at.parent) || ts.isPropertyAssignment(at.parent) ? at.parent.name.getText(source) : '';
        if (/token|otp|secret|passw|session_?id/i.test(target)) return risk('random', node);
      }
    }
  }
  if (ts.isPropertyAssignment(node)) {
    const name = node.name.getText(source);
    if (name === 'rejectUnauthorized' && node.initializer.kind === ts.SyntaxKind.FalseKeyword) risk('tls', node);
    if (name === '__html' && !ts.isStringLiteralLike(node.initializer) && !CLEANS.test(node.initializer.getText(source))) risk('html', node);
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(node.left)) {
    const name = node.left.name.text;
    if (name === 'innerHTML' && !CLEANS.test(node.right.getText(source)) && (isAssembled(node.right, source) || ts.isIdentifier(node.right))) risk('html', node);
    if (name === 'NODE_TLS_REJECT_UNAUTHORIZED') risk('tls', node);
  }
}

function readPython(file: string, text: string, store: GraphStore, facts: CodeFacts) {
  const lines = text.split('\n');
  for (const entity of store.entitiesByFile.get(file) || []) {
    if (entity.kind !== 'function' && entity.kind !== 'method' && entity.kind !== 'route') continue;
    const body = lines.slice(entity.line - 1, entity.endLine).map((line) => line.replace(/#.*$/, ''));
    if (entity.kind === 'route' && !body.some((line) => /^\s*(?:async\s+)?def\b/.test(line))) continue;
    if (facts.parts.some((part) => part.file === file && part.line === entity.line)) continue;
    const branches = body.reduce((sum, line) => sum + (line.match(/^\s*(?:if|elif|for|while|except|case)\b|\s(?:and|or)\s|\sif\s.+\selse\s/g)?.length ?? 0), 1);
    facts.parts.push({ name: entity.name, file, line: entity.line, lines: entity.endLine - entity.line + 1, branches, isComponent: false });
  }
  lines.forEach((line, index) => {
    const place = { file, line: index + 1, text: line.trim().slice(0, 120) };
    const risk = (kind: keyof typeof RISKS) => facts.risky.push({ ...place, ...RISKS[kind] });
    if (/^\s*#/.test(line)) return;
    if (/(?<![\w.])(?:eval|exec)\(\s*(?!['"])/.test(line)) risk('eval');
    if (/\.execute\(\s*(?:f['"]|['"][^'"]*['"]\s*(?:%|\+|\.format))/.test(line)) risk('sql');
    if (/os\.system\(\s*(?:f['"]|[^'")]*\+|\w+\s*\))|shell\s*=\s*True/.test(line)) risk('shell');
    if (/verify\s*=\s*False/.test(line)) risk('tls');
    if (/hashlib\.(?:md5|sha1|sha256|sha512)\(.*passw/i.test(line)) risk('password');
    if (/\.run\(.*debug\s*=\s*True/.test(line)) risk('debug');
    if (/^\s*except\b.*:/.test(line)) {
      facts.catches++;
      const next = lines[index + 1] ?? '';
      // Naming the one expected error is a decision, not an oversight.
      if (!/^\s*except(?:\s+(?:Base)?Exception\b.*)?\s*:/.test(line)) return;
      if (/:\s*pass\s*$/.test(line) || (/:\s*$/.test(line) && /^\s*pass\s*$/.test(next))) facts.silentCatches.push(place);
    }
  });
}

/** Things people write while they work and mean to take out again. */
function findLeftovers(file: string, text: string, facts: CodeFacts) {
  const isTool = /(^|\/)(?:scripts?|bin|tools?|cli|seeds?|prisma|migrations?)\//.test(file) || /logger|(^|\/)(?:seed|cli)\b/i.test(file);
  text.split('\n').forEach((line, index) => {
    const isLeftover =
      (!isTool && /^\s*console\.(?:log|debug)\(/.test(line) && !/listening|running|started|connected|ready/i.test(line)) ||
      /^\s*debugger\b/.test(line) ||
      /(?:\/\/|\/\*|#)\s*(?:TODO|FIXME|HACK|XXX)\b/.test(line) ||
      /@ts-(?:ignore|nocheck)\b/.test(line) ||
      // Code that was switched off instead of deleted.
      /^\s*\/\/\s*(?:(?:const|let|var|return|if|await|import)\b.*[;{(]\s*$|[\w.]+\([^)]*\);\s*$)/.test(line);
    if (isLeftover) facts.leftovers.push({ file, line: index + 1, text: line.trim().slice(0, 120) });
  });
}

// ---- Errors that nobody handles ----

const HANDLES = /\btry\s*\{|\.catch\(|\bonError\b/;
const WRAPPER = /(?:async_?handler|catch_?async|try_?catch|wrap_?async|handle_?async)\w*\s*\(/i;
const USES = new Set<string>(['CALLS', 'REFERENCES', 'READS', 'CONTEXT_VALUE']);
const HANDLED_BY_LIBRARY = ['@tanstack/react-query', 'react-query', 'swr', '@reduxjs/toolkit', '@trpc/client'];

/** Requests that hang when something fails, and screens that never tell the person. */
export function findUnhandled(store: GraphStore, texts: Map<string, string>, packages: Set<string>): { places: number; unhandled: (Place & { side: 'server' | 'browser' })[] } {
  const sourceOf = (entity: CodeEntity) => (texts.get(entity.file) || '').split('\n').slice(entity.line - 1, entity.endLine).join('\n');
  const firstLine = (entity: CodeEntity) => sourceOf(entity).split('\n')[0].trim().slice(0, 120);
  const outer = (entity: CodeEntity): CodeEntity => {
    let at = entity;
    for (let up = at.containerId && store.entities.get(at.containerId); up && up.kind !== 'module' && up.kind !== 'class'; up = up.containerId ? store.entities.get(up.containerId) : undefined) at = up;
    return at;
  };
  const unhandled: (Place & { side: 'server' | 'browser' })[] = [];
  let places = 0;

  // Express 5 answers with an error by itself, Express 4 never answers.
  const isOldExpress = [...texts].some(([file, text]) => path.posix.basename(file) === 'package.json' && /"express"\s*:\s*"[^\d"]*[1-4]\b/.test(text)) && !packages.has('express-async-errors');
  const seen = new Set<string>();
  for (const route of store.entities.values()) {
    if (!isOldExpress || route.kind !== 'route' || PYTHON_EXTENSIONS.test(route.file) || isTestFile(route.file)) continue;
    const handlers = (store.outgoing.get(route.id) || []).filter((edge) => edge.kind === 'ROUTE_HANDLER').map((edge) => store.entities.get(edge.to)!);
    for (const handler of handlers.length > 0 ? handlers : [route]) {
      const text = sourceOf(handler);
      if (seen.has(handler.id) || !/\basync\b/.test(text) || !/\bawait\b/.test(text)) continue;
      seen.add(handler.id);
      places++;
      if (!HANDLES.test(text) && !WRAPPER.test(text) && !WRAPPER.test(sourceOf(route))) unhandled.push({ file: handler.file, line: handler.line, text: firstLine(handler), side: 'server' });
    }
  }

  if (!HANDLED_BY_LIBRARY.some((name) => packages.has(name))) {
    const senders = new Set([...store.outgoing.values()].flat().filter((edge) => edge.kind === 'HTTP_CALL').map((edge) => outer(store.entities.get(edge.from)!)));
    for (const sender of senders) {
      if (isTestFile(sender.file) || sender.kind === 'module') continue;
      const isRun = /(?:^|\.)[A-Z]\w*$/.test(sender.name) || (store.incoming.get(sender.id) || []).some((edge) => USES.has(edge.kind));
      if (!isRun) continue;
      places++;
      // The function may leave it to whoever calls it.
      let level = [sender];
      let isHandled = false;
      const visited = new Set([sender.id]);
      for (let depth = 0; depth < 4 && level.length > 0 && !isHandled; depth++) {
        isHandled = level.some((entity) => HANDLES.test(sourceOf(entity)));
        const next: CodeEntity[] = [];
        for (const entity of level) {
          for (const edge of store.incoming.get(entity.id) || []) {
            const user = store.entities.get(edge.from) && outer(store.entities.get(edge.from)!);
            if (!user || visited.has(user.id) || user.kind === 'module' || isTestFile(user.file) || !USES.has(edge.kind)) continue;
            visited.add(user.id);
            next.push(user);
          }
        }
        level = next;
      }
      if (!isHandled) unhandled.push({ file: sender.file, line: sender.line, text: firstLine(sender), side: 'browser' });
    }
  }
  return { places, unhandled };
}

// ---- Copied code ----

export interface Copy {
  a: { file: string; line: number };
  b: { file: string; line: number };
  lines: number;
}

const WINDOW = 8;
const WINDOW_LETTERS = 180;

/** Blocks of at least eight equal lines that say something. Spacing, comments and imports do not count. */
export function findCopies(files: string[], texts: Map<string, string>): { copies: Copy[]; copiedLines: number } {
  const first = new Map<string, { file: number; at: number }>();
  const code = files.map((file) =>
    (texts.get(file) || '')
      .split('\n')
      .map((line, index) => ({ text: line.trim().replace(/\s+/g, ' '), line: index + 1 }))
      .filter(({ text }) => text.length > 2 && !/^(?:\/\/|\/?\*|#|import\b|from\b|export \{|\} from\b)/.test(text))
  );
  const copies: Copy[] = [];
  const copied = new Set<string>();
  code.forEach((lines, file) => {
    for (let at = 0; at + WINDOW <= lines.length; ) {
      const block = lines.slice(at, at + WINDOW).map((line) => line.text).join('\n');
      const known = block.length >= WINDOW_LETTERS ? first.get(block) : undefined;
      if (!known || (known.file === file && known.at + WINDOW > at)) {
        if (!known && block.length >= WINDOW_LETTERS) first.set(block, { file, at });
        at++;
        continue;
      }
      let length = WINDOW;
      const other = code[known.file];
      while (at + length < lines.length && known.at + length < (known.file === file ? at : other.length) && lines[at + length].text === other[known.at + length].text) length++;
      for (let index = 0; index < length; index++) copied.add(`${file}:${at + index}`);
      copies.push({ a: { file: files[known.file], line: other[known.at].line }, b: { file: files[file], line: lines[at].line }, lines: length });
      at += length;
    }
  });
  return { copies: copies.sort((x, y) => y.lines - x.lines), copiedLines: copied.size };
}

// ---- Packages ----

/** Used without an import: by other packages, by build tools or by the type checker. */
const USED_SILENTLY = /^@types\/|^(?:react-dom|typescript|prisma|tslib|reflect-metadata|autoprefixer|postcss|sass|tailwindcss|web-vitals|nodemon|ts-node|tsx|concurrently|sharp|bufferutil|utf-8-validate|zone\.js)$|eslint|prettier|babel|webpack|loader$|-cli$|plugin|preset|polyfill/;

export interface PackageProblem {
  name: string;
  file: string;
  line: number;
  isMissing: boolean;
}

export function checkPackages(files: string[], texts: Map<string, string>): { declared: number; problems: PackageProblem[] } | null {
  const manifests = files
    .filter((file) => path.posix.basename(file) === 'package.json' && texts.has(file))
    .flatMap((file) => {
      try {
        return [{ file, dir: path.posix.dirname(file) === '.' ? '' : `${path.posix.dirname(file)}/`, json: JSON.parse(texts.get(file)!) }];
      } catch {
        return []; // An unreadable manifest says nothing about packages.
      }
    });
  if (manifests.length === 0) return null;
  const closest = (file: string) => manifests.filter(({ dir }) => file.startsWith(dir)).sort((a, b) => b.dir.length - a.dir.length)[0];
  const rootOf = (specifier: string) => specifier.split('/').slice(0, specifier.startsWith('@') ? 2 : 1).join('/');
  const mentioned = new Map<string, Set<string>>();
  const imported = new Map<string, { file: string; line: number; from: string }>();
  for (const [file, text] of texts) {
    const manifest = closest(file);
    if (!manifest || path.posix.basename(file) === 'package.json') continue;
    if (!mentioned.has(manifest.file)) mentioned.set(manifest.file, new Set());
    for (const [, specifier] of text.matchAll(/['"`](@?[\w.-]+(?:\/[\w.-]+)*)/g)) mentioned.get(manifest.file)!.add(rootOf(specifier));
    if (!TS_EXTENSIONS.test(file)) continue;
    for (const { fileName, pos } of ts.preProcessFile(text, true, true).importedFiles) {
      const name = rootOf(fileName);
      if (!imported.has(`${manifest.file} ${name}`)) imported.set(`${manifest.file} ${name}`, { file, line: text.slice(0, pos).split('\n').length, from: manifest.file });
    }
  }
  const problems: PackageProblem[] = [];
  let declared = 0;
  const everyName = new Set(manifests.flatMap(({ json }) => ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'].flatMap((section) => Object.keys(json[section] || {}))));
  for (const { file, json } of manifests) {
    const scripts = Object.values(json.scripts || {}).join(' ');
    for (const name of Object.keys(json.dependencies || {})) {
      declared++;
      if (mentioned.get(file)?.has(name) || USED_SILENTLY.test(name) || scripts.includes(name)) continue;
      problems.push({ name, file, line: texts.get(file)!.split('\n').findIndex((line) => line.includes(`"${name}"`)) + 1, isMissing: false });
    }
  }
  const configs = [...texts].filter(([file]) => /(^|\/)(?:tsconfig[^/]*\.json|jsconfig\.json|[^/]*\.config\.[cm]?[jt]s)$/.test(file)).map(([, text]) => text).join('\n');
  for (const [key, { file, line }] of imported) {
    const name = key.slice(key.indexOf(' ') + 1);
    const isPackage = /^(?:@[a-z\d][\w.-]*\/)?[a-z\d][\w.-]*$/.test(name) && !builtinModules.includes(name);
    const isAlias = configs.includes(`"${name}`) || configs.includes(`'${name}`) || files.some((other) => other.startsWith(`${name}/`) || other.includes(`/${name}/`) || other.includes(`/${name}.`));
    if (isPackage && !isAlias && !everyName.has(name) && !everyName.has(`@types/${name}`) && !isTestFile(file)) problems.push({ name, file, line, isMissing: true });
  }
  return { declared, problems };
}

// ---- What a project should have around its code ----

export function checkSetup(files: string[], texts: Map<string, string>, packages: Set<string>): { name: string; isThere: boolean }[] {
  const has = (pattern: RegExp) => files.some((file) => pattern.test(file));
  const manifests = files.filter((file) => path.posix.basename(file) === 'package.json').map((file) => texts.get(file) || '');
  const isNode = manifests.length > 0;
  return [
    { name: 'a README', isThere: files.some((file) => /(^|\/)readme\.(?:md|rst|txt)$/i.test(file) && (texts.get(file) || '').trim().length > 80) },
    { name: 'a .gitignore', isThere: has(/(^|\/)\.gitignore$/) },
    { name: isNode ? 'a lock file' : 'a list of packages', isThere: isNode ? has(/(^|\/)(?:package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?)$/) : has(/(^|\/)(?:requirements[^/]*\.txt|pyproject\.toml|Pipfile|setup\.py)$/) },
    ...(isNode ? [{ name: 'a test command', isThere: manifests.some((text) => /"test(?::\w+)?"\s*:\s*"(?!echo)/.test(text)) }] : []),
    { name: 'a linter', isThere: [...packages].some((name) => /^(?:eslint|@biomejs\/biome|oxlint|standard|xo|ruff|flake8|pylint)$/.test(name)) || has(/(^|\/)(?:\.eslintrc[^/]*|eslint\.config\.[cm]?[jt]s|biome\.jsonc?|\.?ruff\.toml|\.flake8|\.pylintrc)$/) },
    { name: 'automatic checks on every push', isThere: has(/^\.github\/workflows\/[^/]+\.ya?ml$|^\.gitlab-ci\.yml$|^\.circleci\/|^azure-pipelines\.yml$|^Jenkinsfile$|^bitbucket-pipelines\.yml$/) },
  ];
}
