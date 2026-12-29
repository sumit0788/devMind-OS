import path from 'path';
import { CodeEntity, EdgeKind, EntityDetail } from './types.js';
import { GraphStore } from './graphStore.js';
import { joinRoutePath } from './httpRoutes.js';
import { pythonSyntaxError } from './syntaxCheck.js';

export interface PythonLine {
  number: number;
  indent: number;
  /** Source with strings blanked and comments removed; multi-line statements are joined onto their first line. */
  code: string;
  raw: string;
  endNumber: number;
}

interface PythonFile {
  file: string;
  lines: PythonLine[];
  module: CodeEntity;
  /** local name -> imported module file and, for `from x import y`, the member. */
  imports: Map<string, { file?: string; member?: string; entity: CodeEntity }>;
  top: Map<string, CodeEntity>;
}

const KEYWORDS = new Set(
  'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield True False None self cls'.split(' ')
);

/**
 * Python has no type checker available here, so names are resolved lexically: module-level names, imports and
 * `self.method()`. Everything found this way is reported with medium confidence.
 */
export class PythonGraphBuilder {
  private files = new Map<string, PythonFile>();
  private routes: { route: CodeEntity; router: string; file: string; path: string }[] = [];

  constructor(private readonly store: GraphStore) {}

  collectEntities(sources: Map<string, string>) {
    for (const [file, text] of sources) {
      this.store.setSource(file, text);
      const lines = logicalLines(text);
      const module = this.store.addModule(file, text.split('\n').length);
      const parsed: PythonFile = { file, lines, module, imports: new Map(), top: new Map() };
      this.files.set(file, parsed);
      const problem = pythonSyntaxError(lines);
      if (problem) this.store.parseErrors.push({ file, ...problem });
      this.collectBlock(parsed, 0, lines.length, module, sources);
    }
    this.resolveRoutePrefixes();
  }

  /** Blueprint(url_prefix=...), APIRouter(prefix=...) and the prefix given when the router is registered. */
  private resolveRoutePrefixes() {
    const registered = new Map<string, string>();
    for (const parsed of this.files.values()) {
      for (const line of parsed.lines) {
        const call = line.raw.match(/\.(?:register_blueprint|include_router)\(\s*([\w.]+)(.*)/s);
        const prefix = call?.[2].match(/(?:url_)?prefix\s*=\s*['"]([^'"]*)['"]/)?.[1];
        if (!call || prefix === undefined) continue;
        const [root, member] = call[1].split('.');
        const imported = parsed.imports.get(root);
        registered.set(`${imported?.file || parsed.file}#${imported?.member || member || root}`, prefix);
      }
    }
    for (const { route, router, file, path: routePath } of this.routes) {
      const parsed = this.files.get(file)!;
      const declaration = parsed.top.get(router);
      const line = declaration && parsed.lines.find((item) => item.number === declaration.line);
      const own = line?.raw.match(/(?:url_)?prefix\s*=\s*['"]([^'"]*)['"]/)?.[1] || '';
      const outer = registered.get(`${file}#${router}`);
      // Flask replaces the blueprint's prefix on registration, FastAPI puts the new one in front of it.
      const prefix = outer === undefined ? own : /APIRouter/.test(line?.raw || '') ? joinRoutePath(outer, own) : outer;
      route.routePaths = [joinRoutePath(prefix, routePath)];
    }
  }

  private collectBlock(parsed: PythonFile, from: number, to: number, container: CodeEntity, sources: Map<string, string>) {
    const { lines, file } = parsed;
    const isModule = container.kind === 'module';
    const isClass = container.kind === 'class';
    for (let i = from; i < to; i++) {
      const line = lines[i];
      const definition = line.code.match(/^\s*(?:async\s+)?(def|class)\s+(\w+)/);
      if (definition) {
        let end = i + 1;
        while (end < to && lines[end].indent > line.indent) end++;
        let start = i;
        while (start > from && lines[start - 1].indent === line.indent && lines[start - 1].code.trim().startsWith('@')) start--;
        const kind = definition[1] === 'class' ? 'class' : isClass ? 'method' : /^test_/.test(definition[2]) ? 'test' : 'function';
        const entity = this.store.addEntity({
          kind,
          name: definition[2],
          file,
          line: lines[start].number,
          endLine: lines[end - 1].endNumber,
          container,
          exported: isModule && !definition[2].startsWith('_'),
        });
        if (isModule) parsed.top.set(entity.name, entity);
        this.collectRoutes(lines.slice(start, i), entity);
        this.collectBlock(parsed, i + 1, end, entity, sources);
        i = end - 1;
        continue;
      }
      if (!isModule && !isClass) continue;

      const code = line.code.trim();
      if (code.startsWith('@')) continue;
      if (isModule && /^(import|from)\s/.test(code)) {
        const entity = this.store.addEntity({ kind: 'import', name: code.slice(0, 60), file, line: line.number, endLine: line.endNumber, container });
        this.collectImport(parsed, code, entity, sources);
        continue;
      }
      const assignment = line.code.match(/^\s*(\w+)\s*(?::[^=]+)?=(?!=)/);
      if (assignment && (line.indent === 0 || isClass)) {
        const existing = isModule ? parsed.top.get(assignment[1]) : undefined;
        if (existing) continue;
        const entity = this.store.addEntity({
          kind: isClass ? 'property' : 'variable',
          name: assignment[1],
          file,
          line: line.number,
          endLine: line.endNumber,
          container,
          exported: isModule,
        });
        if (isModule) parsed.top.set(entity.name, entity);
      } else if (isModule && line.indent === 0) {
        let end = i + 1;
        while (end < to && lines[end].indent > 0) end++;
        this.store.addEntity({ kind: 'statement', name: line.raw.trim().slice(0, 60), file, line: line.number, endLine: lines[end - 1].endNumber, container });
        i = end - 1;
      }
    }
  }

  /** Flask and FastAPI decorators. */
  private collectRoutes(decorators: PythonLine[], handler: CodeEntity) {
    for (const line of decorators) {
      const match = line.raw.match(/@(\w+)\.(route|get|post|put|patch|delete)\(\s*[rf]?['"]([^'"]*)['"](.*)/s);
      if (!match) continue;
      const listed = match[4].match(/methods\s*=\s*[[(]([^\])]*)/)?.[1].match(/\w+/g);
      const methods = match[2] === 'route' ? listed || ['GET'] : [match[2]];
      for (const method of methods) {
        const httpMethod = method.toUpperCase();
        const route = this.store.addEntity({
          kind: 'route',
          name: `${httpMethod} ${match[3]}`,
          file: handler.file,
          line: line.number,
          endLine: line.endNumber,
          httpMethod,
        });
        this.routes.push({ route, router: match[1], file: handler.file, path: match[3] });
        this.store.addEdge({
          from: route.id,
          to: handler.id,
          kind: 'ROUTE_HANDLER',
          file: handler.file,
          line: line.number,
          description: `is handled by \`${handler.name}\``,
          confidence: 'high',
        });
      }
    }
  }

  private collectImport(parsed: PythonFile, code: string, entity: CodeEntity, sources: Map<string, string>) {
    const resolve = (moduleName: string): string | undefined => {
      const dots = moduleName.match(/^\.*/)![0].length;
      const parts = moduleName.slice(dots).split('.').filter(Boolean);
      const own = path.posix.dirname(parsed.file);
      const bases: string[] = [];
      if (dots > 0) bases.push(path.posix.join(own, ...Array(dots - 1).fill('..')));
      else for (let dir = own; ; dir = path.posix.dirname(dir)) {
        bases.push(dir);
        if (dir === '.' || dir === '/') break;
      }
      for (const base of bases) {
        const target = path.posix.join(base, ...parts);
        for (const candidate of [`${target}.py`, `${target}/__init__.py`]) if (sources.has(candidate)) return candidate;
      }
      return undefined;
    };

    const fromImport = code.match(/^from\s+([.\w]+)\s+import\s+(.+)$/);
    if (fromImport) {
      const file = resolve(fromImport[1]);
      for (const item of fromImport[2].replace(/[()]/g, '').split(',')) {
        const [member, alias] = item.trim().split(/\s+as\s+/);
        if (!member) continue;
        const submodule = file ? undefined : resolve(`${fromImport[1].replace(/\.$/, '')}.${member}`);
        parsed.imports.set(alias || member, submodule ? { file: submodule, entity } : { file, member, entity });
      }
      if (!file && fromImport[1].startsWith('.')) {
        this.store.unresolvedImports.push({ name: fromImport[1], file: parsed.file, line: entity.line, snippet: entity.snippet, entityId: entity.id });
      }
      return;
    }
    for (const item of code.replace(/^import\s+/, '').split(',')) {
      const [moduleName, alias] = item.trim().split(/\s+as\s+/);
      parsed.imports.set(alias || moduleName.split('.')[0], { file: resolve(moduleName), entity });
    }
  }

  collectEdges(files: string[] = Array.from(this.files.keys())) {
    for (const file of files) {
      const parsed = this.files.get(file);
      if (!parsed) continue;
      for (const imported of parsed.imports.values()) {
        const target = imported.file && this.files.get(imported.file);
        if (target) this.add(parsed.module, target.module, 'IMPORTS_MODULE', imported.entity.line, `imports ${target.file}`);
      }
      const entities = (this.store.entitiesByFile.get(file) || []).filter((entity) => entity.kind !== 'route');
      for (const line of parsed.lines) {
        if (/^\s*(import|from)\s/.test(line.code)) continue;
        const owner = entities
          .filter((entity) => entity.line <= line.number && entity.endLine >= line.number)
          .sort((a, b) => a.endLine - a.line - (b.endLine - b.line))[0];
        if (owner) this.scanLine(parsed, line, owner);
      }
    }
  }

  private scanLine(parsed: PythonFile, line: PythonLine, owner: CodeEntity) {
    const code = line.code.replace(/^\s*(?:async\s+)?(?:def|class)\s+\w+/, (match) => ' '.repeat(match.length));
    const isClassHeader = /^\s*class\s/.test(line.code);
    for (const match of code.matchAll(/(?<![\w.])([A-Za-z_]\w*)((?:\.\w+)*)\s*(\()?/g)) {
      const [, root, chain, call] = match;
      const members = chain.split('.').filter(Boolean);
      const kind: EdgeKind = isClassHeader ? 'EXTENDS' : call ? 'CALLS' : 'READS';
      const verb = isClassHeader ? 'extends' : call ? 'calls' : 'reads';

      if ((root === 'self' || root === 'cls') && members.length > 0) {
        const container = this.classOf(owner);
        const member = container && this.store.children(container.id).find((child) => child.name === members[0]);
        if (member) this.add(owner, member, members.length > 1 ? 'READS' : kind, line.number, `${verb} \`self.${members[0]}\``);
        else if (call) this.unresolved(members[members.length - 1], line, owner);
        continue;
      }
      if (KEYWORDS.has(root)) continue;

      const imported = parsed.imports.get(root);
      let target: CodeEntity | undefined;
      let rest = members;
      if (imported) {
        this.add(owner, imported.entity, 'IMPORT_BINDING', line.number, `uses \`${root}\` from this import`);
        const module = imported.file ? this.files.get(imported.file) : undefined;
        if (module && imported.member) target = module.top.get(imported.member);
        else if (module && members.length > 0) {
          target = module.top.get(members[0]);
          rest = members.slice(1);
        }
      } else {
        target = parsed.top.get(root);
      }
      if (target && target !== owner) {
        this.add(owner, target, rest.length > 0 ? 'READS' : kind, line.number, `${rest.length > 0 ? 'reads' : verb} \`${target.name}\``, rest.length > 0);
        const member = rest.length > 0 && this.store.children(target.id).find((child) => child.name === rest[0]);
        if (member) this.add(owner, member, kind, line.number, `${verb} \`${target.name}.${member.name}\``);
      } else if (!target && !imported && call && rest.length > 0) {
        this.unresolved(rest[rest.length - 1], line, owner);
      }
    }
  }

  private classOf(entity: CodeEntity): CodeEntity | undefined {
    let current: CodeEntity | undefined = entity;
    while (current && current.kind !== 'class') current = current.containerId ? this.store.entities.get(current.containerId) : undefined;
    return current;
  }

  private unresolved(name: string, line: PythonLine, owner: CodeEntity) {
    this.store.unresolvedCalls.push({ name, file: owner.file, line: line.number, snippet: line.raw.trim().slice(0, 200), entityId: owner.id });
  }

  private add(from: CodeEntity, to: CodeEntity, kind: EdgeKind, line: number, description: string, partial = false) {
    this.store.addEdge({ from: from.id, to: to.id, kind, file: from.file, line, description, confidence: 'medium', partial });
  }
}

export function pythonDetail(store: GraphStore, entity: CodeEntity, text: string): EntityDetail {
  const nested = entity.kind === 'module' ? [] : store.children(entity.id);
  const lines = logicalLines(text).filter(
    (line) =>
      line.number >= entity.line &&
      line.number <= entity.endLine &&
      !nested.some((child) => child.line <= line.number && child.endLine >= line.number)
  );
  const tokens =
    entity.kind === 'module'
      ? []
      : lines.flatMap((line) => [`<${line.indent - (lines[0]?.indent || 0)}>`, ...(stripPythonComment(line.raw).match(/\w+|[^\s\w]/g) || [])]);
  const header = lines.map((line) => line.code).find((code) => /^\s*(async\s+)?def\s/.test(code));
  const detail: EntityDetail = { tokens, responseKeys: [] };
  if (header) {
    const raw = lines.find((line) => line.code === header)!.raw;
    const open = header.indexOf('(');
    const close = header.lastIndexOf(')');
    detail.signature = {
      isAsync: /^\s*async\s/.test(header),
      returnType: header.slice(close + 1).match(/->\s*([^:]+)/)?.[1].trim() || 'unknown',
      params: splitTopLevel(raw.slice(open + 1, close))
        .map((item) => item.trim())
        .filter((item) => item && item !== 'self' && item !== 'cls')
        .map((item) => {
          const [declaration, fallback] = item.split(/=(.*)/s);
          const [name, type = 'unknown'] = declaration.split(':');
          return { name: name.trim(), type: type.trim(), optional: fallback !== undefined || name.trim().startsWith('*') };
        }),
    };
  }
  return detail;
}

function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of text) {
    if ('([{'.includes(char)) depth++;
    if (')]}'.includes(char)) depth--;
    if (char === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else current += char;
  }
  return [...parts, current];
}

function stripPythonComment(raw: string): string {
  return raw.replace(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|#[^\n]*/g, (_, literal) => literal || '');
}

/** Joins bracketed and backslash continuations and blanks string contents while keeping offsets intact. */
function logicalLines(text: string): PythonLine[] {
  const blank = (match: string) => match.replace(/[^\n]/g, ' ');
  const code = text.replace(
    /("""[\s\S]*?"""|'''[\s\S]*?''')|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|#[^\n]*/g,
    (match, triple, single) => (triple || single ? `"${blank(match.slice(1, -1))}"` : blank(match))
  );
  const codeLines = code.split('\n');
  const rawLines = text.split('\n');
  const result: PythonLine[] = [];
  for (let i = 0; i < codeLines.length; i++) {
    if (!codeLines[i].trim()) continue;
    const start = i;
    let joined = codeLines[i];
    let raw = rawLines[i];
    const isOpen = () => {
      const opened = (joined.match(/[([{]/g) || []).length - (joined.match(/[)\]}]/g) || []).length;
      const quotes = (joined.match(/"/g) || []).length % 2 === 1;
      return opened > 0 || quotes || /\\\s*$/.test(joined);
    };
    while (i + 1 < codeLines.length && isOpen()) {
      i++;
      joined = `${joined.replace(/\\\s*$/, ' ')} ${codeLines[i]}`;
      raw += `\n${rawLines[i]}`;
    }
    result.push({ number: start + 1, endNumber: i + 1, indent: codeLines[start].match(/^\s*/)![0].length, code: joined, raw });
  }
  return result;
}
