import React, { useState } from 'react';
import { clsx } from 'clsx';
import { diffHunks } from '../../utils/lineDiff';
import type { DiffRow } from '../../utils/lineDiff';

const FIRST_ROWS = 60;

const ROW_STYLE = {
  same: 'text-slate-400',
  removed: 'bg-rose-500/10 text-rose-200',
  added: 'bg-emerald-500/10 text-emerald-200',
} as const;
const SIGN = { same: ' ', removed: '-', added: '+' } as const;

/** Old and new line numbers side by side, with the unchanged lines around each change. */
export const DiffView: React.FC<{ rows: DiffRow[]; label: string; className?: string }> = ({ rows, label, className }) => {
  const [showAll, setShowAll] = useState(false);
  const hunks = diffHunks(rows);
  const total = hunks.reduce((sum, hunk) => sum + hunk.rows.length, 0);
  let left = showAll ? Infinity : FIRST_ROWS;

  return (
    <div role="region" aria-label={label} className={clsx('rounded-lg bg-void-950 border border-white/10 overflow-x-auto text-[11px] leading-5 select-text font-mono', className)}>
      <div className="min-w-max">
        {hunks.map((hunk, index) => {
          const shown = hunk.rows.slice(0, Math.max(0, left));
          left -= hunk.rows.length;
          if (shown.length === 0) return null;
          return (
            <React.Fragment key={index}>
              {hunk.skipped > 0 && (
                <div className="px-3 bg-white/[0.03] text-slate-500 font-sans">
                  {hunk.skipped} unchanged {hunk.skipped === 1 ? 'line' : 'lines'}
                </div>
              )}
              {shown.map((row, position) => (
                <div key={position} className={clsx('whitespace-pre pr-4', ROW_STYLE[row.type])}>
                  <span className="inline-block w-11 text-right pr-2 text-slate-500 select-none">{row.oldLine}</span>
                  <span className="inline-block w-11 text-right pr-3 text-slate-500 select-none">{row.newLine}</span>
                  <span className="select-none">{SIGN[row.type]} </span>
                  {row.text}
                </div>
              ))}
            </React.Fragment>
          );
        })}
      </div>
      {!showAll && total > FIRST_ROWS && (
        <button type="button" onClick={() => setShowAll(true)} className="px-3 py-1.5 text-cyber-cyan hover:text-white">
          SHOW {total - FIRST_ROWS} MORE LINES
        </button>
      )}
    </div>
  );
};
