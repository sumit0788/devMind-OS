import { execFileSync } from 'child_process';
import { createHash } from 'crypto';
import fs from 'fs';
import path from 'path';

export const TS_EXTENSIONS = /\.(?:[cm]?[jt]s|[jt]sx)$/i;
export const PYTHON_EXTENSIONS = /\.py$/i;
export const PRISMA_EXTENSIONS = /\.prisma$/i;
/** Languages that contain logic but that this engine has no dependency extractor for. */
export const UNSUPPORTED_EXTENSIONS = /\.(?:go|rs|java|kt|rb|php|cs|c|cc|cpp|h|hpp|swift|scala|vue|svelte|sql)$/i;

const IGNORED_DIRECTORIES =
  /(^|\/)(node_modules|\.git|dist|build|\.next|coverage|venv|\.venv|__pycache__|target|vendor|\.turbo|\.output|scratch|scratch_repos)(\/|$)/i;
const GENERATED_FILES = /\.(?:min|bundle|chunk)\.[cm]?js$/i;
const MAX_FILE_SIZE = 1024 * 1024;

export function toPosix(value: string): string {
  return value.replace(/\\/g, '/');
}

export function git(root: string, args: string[]): string | null {
  return gitBuffer(root, args)?.toString('utf-8') ?? null;
}

export function gitBuffer(root: string, args: string[]): Buffer | null {
  try {
    return execFileSync('git', ['-c', 'core.fsmonitor=false', '-c', 'core.quotepath=false', ...args], {
      cwd: root,
      maxBuffer: 256 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
      windowsHide: true,
    });
  } catch {
    return null;
  }
}

/** The repository root when `dir` belongs to a git checkout, otherwise `dir` itself. */
export function repositoryRoot(dir: string): string {
  const top = git(dir, ['rev-parse', '--show-toplevel'])?.trim();
  return top ? path.resolve(top) : path.resolve(dir);
}

/** True when `root` is itself the top of a git checkout (and not just nested inside another one). */
export function isGitRoot(root: string): boolean {
  const top = git(root, ['rev-parse', '--show-toplevel'])?.trim();
  return Boolean(top) && fs.realpathSync(top!).toLowerCase() === fs.realpathSync(root).toLowerCase();
}

/**
 * Repository-relative paths of files that belong to the project. Git is asked first so .gitignore is honoured
 * (build output and cloned repositories must not become part of the graph); a directory walk is the fallback.
 */
export function listProjectFiles(root: string): string[] {
  const usable = (relative: string) => {
    if (!relative || IGNORED_DIRECTORIES.test(relative) || GENERATED_FILES.test(relative)) return false;
    try {
      const stat = fs.statSync(path.join(root, relative));
      return stat.isFile() && stat.size <= MAX_FILE_SIZE;
    } catch {
      return false;
    }
  };

  if (isGitRoot(root)) {
    const output = git(root, ['ls-files', '--cached', '--others', '--exclude-standard', '-z']);
    const files = Array.from(new Set((output || '').split('\0'))).filter(usable);
    if (files.length > 0) return files.sort();
  }
  const files: string[] = [];
  const walk = (directory: string) => {
    for (const entry of fs.readdirSync(path.join(root, directory), { withFileTypes: true })) {
      const relative = directory ? `${directory}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (!IGNORED_DIRECTORIES.test(relative)) walk(relative);
      } else if (usable(relative)) files.push(relative);
    }
  };
  walk('');
  return files.sort();
}

/** Resolves a user-supplied path inside `root`; returns null when it would escape it. */
export function resolveInside(root: string, candidate: string): string | null {
  const absoluteRoot = path.resolve(root);
  const absolute = path.resolve(absoluteRoot, candidate);
  const relative = path.relative(absoluteRoot, absolute);
  if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) return null;
  // A cloned repository may contain symlinks that point outside of it.
  if (fs.existsSync(absolute)) {
    const real = path.relative(fs.realpathSync(absoluteRoot), fs.realpathSync(absolute));
    if (real.startsWith('..') || path.isAbsolute(real)) return null;
  }
  return absolute;
}

/** Files that may hold secrets and are never shown or analysed. */
export function isSecretFile(relativePath: string): boolean {
  const name = path.posix.basename(toPosix(relativePath));
  return /^\.env/i.test(name) && !/\.(example|sample|template)$/i.test(name);
}

/** File contents as text. Binary files are represented by a hash, so that a different version still compares as different. */
export function readText(absolute: string): string {
  return decodeText(fs.readFileSync(absolute));
}

export function decodeText(content: Buffer): string {
  return isBinary(content) ? `<binary ${createHash('sha1').update(content).digest('hex')}>` : content.toString('utf-8');
}

export function isBinary(content: Buffer): boolean {
  return content.subarray(0, 8000).includes(0);
}

export function isTestFile(relativePath: string): boolean {
  return /(^|\/)(__tests__|tests?|testing|e2e|cypress)\/|\.(test|spec|e2e|cy)\.[^/]+$|(^|\/)(?:(?:test_[^/]+|[^/]+_test)\.py|[^/]+_test\.[cm]?[jt]sx?)$/i.test(relativePath);
}
