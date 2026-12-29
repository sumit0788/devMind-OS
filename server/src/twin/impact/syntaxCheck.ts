import path from 'path';
import { PythonLine } from './pythonGraph.js';

export interface SyntaxProblem {
  line: number;
  message: string;
}

/**
 * Python has no parser here, so this covers what removing or replacing lines typically breaks: brackets, quotes,
 * indentation and `else`/`except` without the block they belong to.
 */
export function pythonSyntaxError(lines: PythonLine[]): SyntaxProblem | undefined {
  /** Open blocks, outermost first, with the first word of the last statement in each. */
  const blocks: { indent: number; last: string; inFunction: boolean }[] = [{ indent: 0, last: '', inFunction: false }];
  const problem = (line: PythonLine, message: string) => ({ line: line.number, message });
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const count = (pattern: RegExp) => (line.code.match(pattern) || []).length;
    const open = count(/[([{]/g) - count(/[)\]}]/g);
    if (open > 0) return problem(line, 'A bracket is opened here and never closed');
    if (open < 0) return problem(line, 'A bracket is closed here that was never opened');
    if (count(/"/g) % 2 === 1) return problem(line, 'A string is opened here and never closed');

    const isHeader = i > 0 && lines[i - 1].code.trimEnd().endsWith(':');
    const current = blocks[blocks.length - 1];
    if (line.indent > current.indent) {
      if (!isHeader) return problem(line, 'Unexpected indentation');
      blocks.push({ indent: line.indent, last: '', inFunction: current.inFunction || current.last === 'def' });
    } else {
      if (isHeader) return problem(lines[i - 1], 'This line needs an indented block after it');
      while (blocks[blocks.length - 1].indent > line.indent) {
        if (blocks.pop()!.last === 'try') return problem(line, 'The `try` block before this has no `except` or `finally`');
      }
      if (blocks[blocks.length - 1].indent !== line.indent) return problem(line, 'The indentation does not match any outer block');
    }

    const block = blocks[blocks.length - 1];
    const word = line.code.trim().match(/^(?:async\s+)?(\w+)/)?.[1] || '';
    if (block.last === 'try' && word !== 'except' && word !== 'finally') return problem(line, 'The `try` block before this has no `except` or `finally`');
    const allowed: Record<string, string[]> = { elif: ['if', 'elif'], else: ['if', 'elif', 'for', 'while', 'except'], except: ['try', 'except'], finally: ['try', 'except', 'else'] };
    if (Object.hasOwn(allowed, word) && /:/.test(line.code) && !allowed[word].includes(block.last)) return problem(line, `\`${word}\` has no matching block before it`);
    if ((word === 'return' || word === 'yield') && !block.inFunction && !/\blambda\b/.test(line.code)) return problem(line, `\`${word}\` is outside of any function`);
    block.last = word;
  }
  const last = lines[lines.length - 1];
  if (last?.code.trimEnd().endsWith(':')) return problem(last, 'This line needs an indented block after it');
  if (blocks.some((block) => block.last === 'try')) return problem(last, 'The `try` block before this has no `except` or `finally`');
  return undefined;
}

/** JSON and stylesheets that a tool or the browser could no longer read. */
export function resourceSyntaxError(file: string, text: string): SyntaxProblem | undefined {
  if (/\.json$/i.test(file)) return /(^|\/)(?:[tj]sconfig[\w.-]*|\.[\w-]+rc|devcontainer|settings|launch)\.json$/i.test(file) ? undefined : jsonError(text);
  if (/\.(?:css|scss|less|pcss)$/i.test(file)) return braceError(text, path.extname(file).toLowerCase() !== '.css');
  return undefined;
}

function jsonError(text: string): SyntaxProblem | undefined {
  if (!text.trim()) return undefined;
  try {
    JSON.parse(text);
    return undefined;
  } catch (error) {
    const message = (error as Error).message;
    const position = Number(message.match(/position (\d+)/)?.[1] ?? text.length);
    // The parser stops at the first character it cannot accept, so its position is the line to look at.
    return { line: text.slice(0, position).split('\n').length, message: `This is not valid JSON: ${message.replace(/ in JSON at position.*$| \(line.*$/s, '').replace(/, "[\s\S]*$/, '')}` };
  }
}

function braceError(text: string, lineComments: boolean): SyntaxProblem | undefined {
  const blank = (match: string) => match.replace(/[^\n]/g, ' ');
  let clean = text.replace(/\/\*[\s\S]*?\*\/|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|url\([^)\n]*\)/g, blank);
  if (lineComments) clean = clean.replace(/\/\/[^\n]*/g, blank);
  const open: number[] = [];
  const lines = clean.split('\n');
  for (let index = 0; index < lines.length; index++) {
    for (const char of lines[index]) {
      if (char === '{') open.push(index + 1);
      else if (char === '}' && open.pop() === undefined) return { line: index + 1, message: 'A block is closed here that was never opened' };
    }
  }
  return open.length > 0 ? { line: open[open.length - 1], message: 'The block opened here is never closed' } : undefined;
}
