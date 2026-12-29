export interface DiffRow {
  type: 'same' | 'removed' | 'added';
  oldLine?: number;
  newLine?: number;
  text: string;
}

/** Lines that changed together, with a few unchanged lines around them. */
export interface DiffHunk {
  rows: DiffRow[];
  /** Unchanged lines between the previous hunk and this one. */
  skipped: number;
}

const CONTEXT = 3;
/** Beyond this many differences the exact script is not worth its memory: the middle counts as rewritten. */
const MAX_DISTANCE = 1500;

/** The same comparison as on the server (Myers), so the preview shows the lines the analysis will use. */
export function diffRows(before: string, after: string): DiffRow[] {
  const a = before === '' ? [] : before.split('\n');
  const b = after === '' ? [] : after.split('\n');
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }

  const rows: DiffRow[] = [];
  let i = 0;
  let j = 0;
  let added: DiffRow[] = [];
  const flush = () => {
    rows.push(...added);
    added = [];
  };
  const same = () => {
    flush();
    rows.push({ type: 'same', oldLine: ++i, newLine: ++j, text: a[i - 1] });
  };
  while (i < start) same();
  for (const step of script(a.slice(start, endA), b.slice(start, endB))) {
    if (step === '=') same();
    // Removed lines come before the lines that replace them.
    else if (step === '-') rows.push({ type: 'removed', oldLine: ++i, text: a[i - 1] });
    else added.push({ type: 'added', newLine: ++j, text: b[j - 1] });
  }
  while (i < a.length) same();
  flush();
  return rows;
}

function script(a: string[], b: string[]): ('=' | '-' | '+')[] {
  const max = Math.min(a.length + b.length, MAX_DISTANCE);
  const trace: Map<number, number>[] = [];
  const reach = new Map<number, number>([[1, 0]]);
  const goesDown = (v: Map<number, number>, k: number, d: number) => k === -d || (k !== d && (v.get(k - 1) ?? -1) < (v.get(k + 1) ?? -1));
  for (let d = 0; d <= max; d++) {
    trace.push(new Map(reach));
    for (let k = -d; k <= d; k += 2) {
      let x = goesDown(reach, k, d) ? (reach.get(k + 1) ?? 0) : (reach.get(k - 1) ?? 0) + 1;
      while (x < a.length && x - k < b.length && a[x] === b[x - k]) x++;
      reach.set(k, x);
      if (x < a.length || x - k < b.length) continue;

      const steps: ('=' | '-' | '+')[] = [];
      let atX = a.length;
      let atY = b.length;
      for (let back = d; back >= 0; back--) {
        const v = trace[back];
        const down = goesDown(v, atX - atY, back);
        const from = down ? atX - atY + 1 : atX - atY - 1;
        const fromX = v.get(from) ?? 0;
        const fromY = fromX - from;
        while (atX > fromX && atY > fromY && atX > 0 && atY > 0) {
          steps.push('=');
          atX--;
          atY--;
        }
        if (back > 0) steps.push(down ? '+' : '-');
        [atX, atY] = [fromX, fromY];
      }
      return steps.reverse();
    }
  }
  return [...a.map(() => '-' as const), ...b.map(() => '+' as const)];
}

export function diffHunks(rows: DiffRow[]): DiffHunk[] {
  const shown = new Set<number>();
  rows.forEach((row, index) => {
    if (row.type !== 'same') for (let near = index - CONTEXT; near <= index + CONTEXT; near++) shown.add(near);
  });
  const hunks: DiffHunk[] = [];
  let skipped = 0;
  rows.forEach((row, index) => {
    if (!shown.has(index)) {
      skipped++;
      return;
    }
    if (skipped > 0 || hunks.length === 0) hunks.push({ rows: [], skipped });
    skipped = 0;
    hunks[hunks.length - 1].rows.push(row);
  });
  return hunks;
}

const range = (first: number, last: number) => (first === last ? `Line ${first}` : `Lines ${first}\u2013${last}`);

/** "Line 1 removed, lines 40–42 replaced", in the line numbers of the original file. Null when nothing changed. */
export function describeEdit(rows: DiffRow[]): string | null {
  const parts: string[] = [];
  let lastOld = 0;
  for (let index = 0; index < rows.length; index++) {
    if (rows[index].type === 'same') {
      lastOld = rows[index].oldLine!;
      continue;
    }
    const removed: number[] = [];
    let added = 0;
    for (; index < rows.length && rows[index].type !== 'same'; index++) {
      if (rows[index].type === 'removed') removed.push(rows[index].oldLine!);
      else added++;
    }
    index--;
    if (removed.length > 0) parts.push(`${range(removed[0], removed[removed.length - 1])} ${added > 0 ? 'replaced' : 'removed'}`);
    else parts.push(`${added === 1 ? 'Line' : `${added} lines`} added ${lastOld === 0 ? 'at the top' : `after line ${lastOld}`}`);
    if (removed.length > 0) lastOld = removed[removed.length - 1];
  }
  if (parts.length === 0) return null;
  const shown = parts.slice(0, 3).map((part, index) => (index === 0 ? part : part.charAt(0).toLowerCase() + part.slice(1)));
  return `${shown.join(', ')}${parts.length > 3 ? ` and ${parts.length - 3} more ${parts.length === 4 ? 'change' : 'changes'}` : ''}`;
}
