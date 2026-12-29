import React, { useEffect, useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { API_BASE_URL } from '../../config/apiConfig';

export interface SourceView {
  file: string;
  /** Lines of the inspected declaration. */
  from: number;
  to: number;
  /** The lines that connect it to the change, or the changed lines themselves. */
  marked: number[];
  /** Text to show instead of the file on disk, for code that only exists in the edit. */
  text?: string;
  /** Line numbers refer to the last commit rather than to the file on disk. */
  committed?: boolean;
}

const CONTEXT_LINES = 4;

export const SourceInspector: React.FC<{ view: SourceView }> = ({ view }) => {
  const { file, from, to, marked, text, committed } = view;
  const key = `${committed ? 'head:' : ''}${file}`;
  const [loaded, setLoaded] = useState<{ key: string; text?: string; error?: string } | null>(null);
  const [showWholeFile, setShowWholeFile] = useState(false);
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (text !== undefined) return;
    let cancelled = false;
    fetch(`${API_BASE_URL}/twin/file-content?filePath=${encodeURIComponent(file)}${committed ? '&version=head' : ''}`, { credentials: 'include' })
      .then((response) => response.json())
      .then((json) => {
        if (!cancelled) setLoaded(json.success && !json.data.binary ? { key, text: json.data.content } : { key, error: json.message || `${file} is a binary file.` });
      })
      .catch((error: Error) => {
        if (!cancelled) setLoaded({ key, error: error.message });
      });
    return () => {
      cancelled = true;
    };
  }, [file, committed, text, key]);

  const current = text !== undefined ? { key, text, error: undefined } : loaded?.key === key ? loaded : null;
  const lines = useMemo(() => current?.text?.split(/\r?\n/), [current?.text]);
  const markedLines = new Set(marked);
  const first = marked[0] ?? from;

  useEffect(() => {
    const target = container.current?.querySelector<HTMLElement>(`[data-line="${first}"]`);
    if (target && container.current) container.current.scrollTop = target.offsetTop - container.current.clientHeight / 3;
  }, [lines, first, showWholeFile]);

  if (!current) return <div className="p-4 text-slate-400">Loading {file}…</div>;
  if (!lines) return <div className="p-4 text-amber-300 font-sans">{current.error}</div>;

  const start = showWholeFile ? 1 : Math.max(1, from - CONTEXT_LINES);
  const end = showWholeFile ? lines.length : Math.min(lines.length, to + CONTEXT_LINES);

  return (
    <div>
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10 text-[11px]">
        <span className="text-cyber-cyan break-all">
          {file}:{from}
          {committed && <span className="text-slate-500"> (last commit)</span>}
        </span>
        <button onClick={() => setShowWholeFile(!showWholeFile)} className="text-slate-400 hover:text-white shrink-0">
          {showWholeFile ? 'DECLARATION ONLY' : 'WHOLE FILE'}
        </button>
      </div>
      <div ref={container} className="relative overflow-auto max-h-80 text-[11px] leading-5 select-text">
        <div className="min-w-max">
          {lines.slice(start - 1, end).map((content, index) => {
            const line = start + index;
            return (
              <div
                key={line}
                data-line={line}
                className={clsx('flex whitespace-pre pr-4', markedLines.has(line) ? 'bg-amber-400/20 text-white' : line >= from && line <= to ? 'bg-cyber-cyan/5 text-slate-200' : 'text-slate-500')}
              >
                <span className="w-12 shrink-0 text-right pr-3 text-slate-600 select-none">{line}</span>
                <code>{content || ' '}</code>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
