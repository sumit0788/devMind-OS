import { LineChange } from './types.js';

export function normalizeNewlines(text: string): string {
  return text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

/**
 * Myers line diff. Adjacent delete/insert runs are paired up as "modified" lines so a one-line edit is
 * reported as one modified line rather than a deletion plus an insertion.
 */
export function diffLines(beforeText: string, afterText: string): LineChange[] {
  const a = beforeText === '' ? [] : beforeText.split('\n');
  const b = afterText === '' ? [] : afterText.split('\n');

  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }

  const ops = myers(a.slice(start, endA), b.slice(start, endB));
  const changes: LineChange[] = [];
  let i = start;
  let j = start;
  let deleted: number[] = [];
  let added: number[] = [];

  const flush = () => {
    const paired = Math.min(deleted.length, added.length);
    for (let k = 0; k < paired; k++) {
      changes.push({
        type: 'modified',
        oldLine: deleted[k] + 1,
        newLine: added[k] + 1,
        before: a[deleted[k]],
        after: b[added[k]],
      });
    }
    for (const index of deleted.slice(paired)) changes.push({ type: 'deleted', oldLine: index + 1, before: a[index] });
    for (const index of added.slice(paired)) changes.push({ type: 'added', newLine: index + 1, after: b[index] });
    deleted = [];
    added = [];
  };

  for (const op of ops) {
    if (op === '=') {
      flush();
      i++;
      j++;
    } else if (op === '-') {
      deleted.push(i++);
    } else {
      added.push(j++);
    }
  }
  flush();
  return changes;
}

/** Returns the number a line of the new text had in the old text, or undefined when the line is new or was rewritten. */
export function lineNumbersBefore(changes: LineChange[]): (newLine: number) => number | undefined {
  const written = new Set(changes.map((change) => change.newLine));
  const removed = new Set(changes.map((change) => change.oldLine));
  const last = Math.max(0, ...changes.map((change) => change.oldLine || 0));
  const numbers: (number | undefined)[] = [undefined];
  let old = 1;
  return (newLine) => {
    while (numbers.length <= newLine) {
      while (old <= last && removed.has(old)) old++;
      numbers.push(written.has(numbers.length) ? undefined : old++);
    }
    return numbers[newLine];
  };
}

/** Above this edit distance the exact script is not worth its quadratic memory: treat it as a rewrite. */
const MAX_EDIT_DISTANCE = 2000;

function myers(a: string[], b: string[]): ('=' | '-' | '+')[] {
  const n = a.length;
  const m = b.length;
  const max = Math.min(n + m, MAX_EDIT_DISTANCE);
  const trace: Map<number, number>[] = [];
  let v = new Map<number, number>([[1, 0]]);

  for (let d = 0; d <= max; d++) {
    trace.push(new Map(v));
    for (let k = -d; k <= d; k += 2) {
      const down = k === -d || (k !== d && (v.get(k - 1) ?? -1) < (v.get(k + 1) ?? -1));
      let x = down ? v.get(k + 1) ?? 0 : (v.get(k - 1) ?? 0) + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x++;
        y++;
      }
      v.set(k, x);
      if (x >= n && y >= m) return backtrack(trace, n, m, d);
    }
  }
  return [...a.map(() => '-' as const), ...b.map(() => '+' as const)];
}

function backtrack(trace: Map<number, number>[], n: number, m: number, distance: number): ('=' | '-' | '+')[] {
  const ops: ('=' | '-' | '+')[] = [];
  let x = n;
  let y = m;
  for (let d = distance; d >= 0; d--) {
    const v = trace[d];
    const k = x - y;
    const down = k === -d || (k !== d && (v.get(k - 1) ?? -1) < (v.get(k + 1) ?? -1));
    const prevK = down ? k + 1 : k - 1;
    const prevX = v.get(prevK) ?? 0;
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY && x > 0 && y > 0) {
      ops.push('=');
      x--;
      y--;
    }
    if (d > 0) {
      ops.push(down ? '+' : '-');
      x = prevX;
      y = prevY;
    }
  }
  return ops.reverse();
}
