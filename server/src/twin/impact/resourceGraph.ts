import path from 'path';
import { CodeEntity, EntityDetail } from './types.js';
import { GraphStore } from './graphStore.js';
import { TS_EXTENSIONS } from './sourceFiles.js';
import { resourceSyntaxError } from './syntaxCheck.js';

/**
 * Files that are not source code but that source code depends on: stylesheets, package manifests, JSON, images, HTML.
 * A stylesheet is split into its rules and a manifest into its packages; everything else is one unit.
 */
const STYLESHEET = /\.(?:css|scss|sass|less|pcss)$/i;
const MANIFEST = /(^|\/)package\.json$/;
const DEPENDENCY_SECTION = /^\s*"(dependencies|devDependencies|peerDependencies|optionalDependencies)"\s*:\s*\{/;
const HTML = /\.html?$/i;

export function collectResources(store: GraphStore, sources: Map<string, string>) {
  for (const [file, text] of sources) {
    store.setSource(file, text);
    const moduleEntity = store.addModule(file, text.split('\n').length);
    const problem = resourceSyntaxError(file, text);
    if (problem) store.parseErrors.push({ file, ...problem });
    if (STYLESHEET.test(file)) collectRules(store, file, text, moduleEntity);
    else if (MANIFEST.test(file)) collectPackages(store, file, text, moduleEntity);
  }
}

interface Block {
  header: string;
  start: number;
  end: number;
  bodyStart: number;
}

/** Splits CSS into `header { body }` blocks at one nesting level. Works on text whose comments are blanked out. */
function blocksOf(text: string, from: number, to: number): Block[] {
  const blocks: Block[] = [];
  let headerStart = from;
  let depth = 0;
  let open: Omit<Block, 'end'> | undefined;
  let quote = '';
  for (let i = from; i < to; i++) {
    const char = text[i];
    if (quote) {
      if (char === '\\') i++;
      else if (char === quote) quote = '';
    } else if (char === '"' || char === "'") quote = char;
    else if (char === ';' && depth === 0) headerStart = i + 1;
    else if (char === '{' && depth++ === 0) {
      const raw = text.slice(headerStart, i);
      open = { header: raw.replace(/\s+/g, ' ').trim(), start: headerStart + (raw.length - raw.trimStart().length), bodyStart: i + 1 };
    } else if (char === '}' && depth > 0 && --depth === 0 && open) {
      blocks.push({ ...open, end: i });
      headerStart = i + 1;
      open = undefined;
    }
  }
  return blocks;
}

function collectRules(store: GraphStore, file: string, text: string, container: CodeEntity) {
  const clean = blankComments(text);
  const lineAt = lineCounter(clean);
  const visit = (from: number, to: number, prefix: string) => {
    for (const block of blocksOf(clean, from, to)) {
      const groups = /^@(media|supports|layer|container)\b/.test(block.header);
      if (groups) {
        visit(block.bodyStart, block.end, `${prefix}${block.header} `);
        continue;
      }
      const entity = store.addEntity({ kind: 'style', name: `${prefix}${block.header}`, file, line: lineAt(block.start), endLine: lineAt(block.end), container });
      const classes = /^@/.test(block.header) ? [] : Array.from(block.header.matchAll(/\.(-?[A-Za-z_](?:[\w-]|\\.)*)/g), (match) => match[1].replace(/\\/g, ''));
      for (const name of new Set(classes)) store.styleClasses.set(name, [...(store.styleClasses.get(name) || []), entity.id]);
      if (classes.length === 0) store.globalStyles.push(entity.id);

      const body = clean.slice(block.bodyStart, block.end);
      const defines = new Set(Array.from(body.matchAll(/(?:^|[;{\s])(--[\w-]+)\s*:/g), (match) => match[1]));
      const keyframes = block.header.match(/^@(?:-\w+-)?keyframes\s+([\w-]+)/);
      if (keyframes) defines.add(keyframes[1]);
      const uses = new Set(Array.from(body.matchAll(/var\(\s*(--[\w-]+)/g), (match) => match[1]));
      for (const animation of body.matchAll(/animation(?:-name)?\s*:\s*([^;}]+)/g)) for (const word of animation[1].match(/[A-Za-z_][\w-]*/g) || []) uses.add(word);
      store.styleSymbols.push({ entityId: entity.id, defines, uses });
    }
  };
  visit(0, clean.length, '');
}

function collectPackages(store: GraphStore, file: string, text: string, container: CodeEntity) {
  let inside = false;
  text.split('\n').forEach((line, index) => {
    if (DEPENDENCY_SECTION.test(line)) {
      inside = !line.includes('}');
      return;
    }
    if (!inside) return;
    const entry = line.match(/^\s*"([^"]+)"\s*:\s*"[^"]*"/);
    if (entry) store.addEntity({ kind: 'package', name: entry[1], file, line: index + 1, endLine: index + 1, container });
    if (line.includes('}')) inside = false;
  });
}

/** Edges that need every import to be known. Runs after the source files have been visited. */
export function linkResources(store: GraphStore, sources: Map<string, string>, files: string[]) {
  const known = new Set(files);
  const packages = new Map<string, Map<string, string>>();
  for (const entity of store.entities.values()) {
    if (entity.kind !== 'package') continue;
    const directory = path.posix.dirname(entity.file);
    packages.set(directory, (packages.get(directory) || new Map<string, string>()).set(entity.name, entity.id));
  }
  for (const site of store.packageImports) {
    const name = site.name.match(/^(@[^/]+\/[^/]+|[^/]+)/)![1];
    for (let directory = path.posix.dirname(site.file); ; directory = path.posix.dirname(directory)) {
      const id = packages.get(directory)?.get(name);
      if (id) {
        store.addEdge({ from: site.entityId!, to: id, kind: 'READS', file: site.file, line: site.line, description: `imports the package \`${name}\``, confidence: 'high' });
        break;
      }
      if (directory === '.' || directory === '/') break;
    }
  }

  // Rules without a class (`body`, `:root`, `*`) apply wherever the stylesheet is loaded.
  for (const id of store.globalStyles) {
    const { file } = store.entities.get(id)!;
    for (const edge of [...(store.incoming.get(`${file}#<module>`) || [])]) store.addEdge({ ...edge, to: id });
  }
  for (const user of store.styleSymbols) {
    for (const provider of store.styleSymbols) {
      for (const name of provider.defines) {
        if (!user.uses.has(name)) continue;
        const { file, line } = store.entities.get(user.entityId)!;
        store.addEdge({ from: user.entityId, to: provider.entityId, kind: 'READS', file, line, description: `uses \`${name}\``, confidence: 'medium' });
      }
    }
  }

  for (const [file, text] of sources) {
    const directory = path.posix.dirname(file);
    const link = (reference: string, index: number, verb: string) => {
      const target = resolveReference(reference, directory, known);
      if (!target) return;
      const line = text.slice(0, index).split('\n').length;
      store.addEdge({ from: `${file}#<module>`, to: `${target}#<module>`, kind: TS_EXTENSIONS.test(target) ? 'IMPORTS_MODULE' : 'READS', file, line, description: `${verb} \`${target}\``, confidence: 'high' });
    };
    if (HTML.test(file)) for (const match of text.matchAll(/\b(?:src|href)\s*=\s*["']([^"'#?]+)/g)) link(match[1], match.index!, 'loads');
    if (STYLESHEET.test(file)) for (const match of blankComments(text).matchAll(/@(?:import|use|forward)\s+(?:url\()?["']?([^"')\s;]+)|url\(\s*["']?([^"')#?]+)/g)) link(match[1] || match[2], match.index!, 'loads');
  }
}

/** `./x.png` next to the file, or `/x.png` as served from the project root or its public directory. */
export function resolveReference(reference: string, directory: string, known: Set<string>): string | undefined {
  if (/^([a-z]+:|\/\/)/i.test(reference)) return undefined;
  const candidates: string[] = [];
  if (reference.startsWith('/')) {
    for (let base = directory; ; base = path.posix.dirname(base)) {
      candidates.push(path.posix.join(base, 'public', reference), path.posix.join(base, reference));
      if (base === '.' || base === '/') break;
    }
  } else candidates.push(path.posix.join(directory, reference));
  return candidates.find((candidate) => known.has(candidate));
}

export function resourceDetail(store: GraphStore, entity: CodeEntity, text: string): EntityDetail {
  const isStylesheet = STYLESHEET.test(entity.file);
  const lines = (isStylesheet ? blankComments(text) : text).split('\n');
  const inChild = new Set<number>();
  for (const child of store.children(entity.id)) for (let line = child.line; line <= child.endLine; line++) inChild.add(line);
  const own = lines.slice(entity.line - 1, entity.endLine).filter((_, index) => !inChild.has(entity.line + index));
  const tokens = own.join('\n').match(isStylesheet ? /[\w.#@%-]+|[^\s\w]/g : /"(?:[^"\\\n]|\\.)*"|[^\s"]+|"/g) || [];
  const version = entity.kind === 'package' ? own[0]?.match(/:\s*"([^"]*)"/)?.[1] : undefined;
  return {
    // The trailing comma moves when the last entry of a manifest is removed; it is not part of the entry.
    tokens: version === undefined ? tokens : [entity.name, version],
    valueType: version,
    responseKeys: [],
  };
}

function blankComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '));
}

function lineCounter(text: string): (offset: number) => number {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1);
  return (offset) => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (starts[middle] <= offset) low = middle;
      else high = middle - 1;
    }
    return low + 1;
  };
}
