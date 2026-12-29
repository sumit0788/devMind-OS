import React, { useEffect, useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { FileCode, FileX2, RotateCcw, Zap } from 'lucide-react';
import { API_BASE_URL } from '../../config/apiConfig';
import type { ChangeRequest } from '../../types/changeImpact';
import { Card } from '../ui/Card';
import { describeEdit, diffRows } from '../../utils/lineDiff';
import { DiffView } from './DiffView';
import { FileSearch } from './FileSearch';

const LINE_HEIGHT = 20;
const EDITOR_LINES = 22;

interface ChangeInputPanelProps {
  isSimulating: boolean;
  /** File to open first, e.g. from the architecture page. */
  initialFile?: string;
  /** `before` is the text of the file as it is now. */
  onSimulate: (request: ChangeRequest, label: string, before: string) => void;
  onReset: () => void;
}

/** Text of a repository file with Unix line ends, and whether it is text at all. */
async function readSource(file: string): Promise<{ text: string; isBinary: boolean }> {
  const response = await fetch(`${API_BASE_URL}/twin/file-content?filePath=${encodeURIComponent(file)}`, { credentials: 'include' });
  const json = await response.json();
  if (!json.success) throw new Error(json.message);
  return { text: json.data.content.replace(/\r\n?/g, '\n'), isBinary: Boolean(json.data.binary) };
}

export const ChangeInputPanel: React.FC<ChangeInputPanelProps> = ({ isSimulating, initialFile, onSimulate, onReset }) => {
  /** Null while they are loading. */
  const [files, setFiles] = useState<string[] | null>(null);
  const [filesError, setFilesError] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [filePath, setFilePath] = useState<string | null>(null);
  const [original, setOriginal] = useState('');
  const [source, setSource] = useState('');
  const [isBinary, setIsBinary] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const editorRef = useRef<HTMLTextAreaElement>(null);
  const gutterRef = useRef<HTMLDivElement>(null);
  const latestOpen = useRef(0);
  /** Where a selection made with shift-click starts. */
  const anchorLine = useRef(1);

  const openFile = async (file: string) => {
    // A slower, older response must not overwrite what has been typed since.
    const open = ++latestOpen.current;
    setQuery(file);
    setFileError(null);
    setFilePath(null);
    try {
      const content = await readSource(file);
      if (open !== latestOpen.current) return;
      setOriginal(content.text);
      setSource(content.text);
      setIsBinary(content.isBinary);
      setFilePath(file);
    } catch (error) {
      if (open === latestOpen.current) setFileError(`Could not open ${file}: ${(error as Error).message}`);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const loadFiles = async () => {
      try {
        const json = await (await fetch(`${API_BASE_URL}/twin/files`, { credentials: 'include' })).json();
        if (!json.success) throw new Error(json.message);
        if (cancelled) return;
        setFiles(json.data.files);
        if (initialFile && json.data.files.includes(initialFile)) openFile(initialFile);
      } catch (error) {
        if (!cancelled) setFilesError(`Could not list the repository files: ${(error as Error).message}`);
      }
    };
    loadFiles();
    return () => {
      cancelled = true;
    };
    // The file from the URL is only opened once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows = useMemo(() => (original === source ? [] : diffRows(original, source)), [original, source]);
  const edit = useMemo(() => describeEdit(rows), [rows]);
  const editedLines = useMemo(() => new Set(rows.filter((row) => row.type === 'added').map((row) => row.newLine)), [rows]);
  const lineNumbers = useMemo(() => Array.from({ length: source.split('\n').length }, (_, index) => index + 1), [source]);

  const runEdit = () => {
    if (!filePath || !edit || isSimulating) return;
    onSimulate({ filePath, modifiedSource: source }, `${edit} in ${filePath}`, original);
  };

  /** Click selects the whole line in the text, shift-click everything up to it. Then Delete, typing or pasting changes it. */
  const selectLine = (line: number, extend: boolean) => {
    const editor = editorRef.current;
    if (!editor) return;
    const from = extend ? Math.min(anchorLine.current, line) : line;
    const to = extend ? Math.max(anchorLine.current, line) : line;
    if (!extend) anchorLine.current = line;
    const startOf = (number: number) => source.split('\n', number - 1).reduce((length, text) => length + text.length + 1, 0);
    const { scrollTop } = editor;
    editor.focus({ preventScroll: true });
    // With its line end, so nothing empty is left behind.
    editor.setSelectionRange(startOf(from), Math.min(startOf(to + 1), source.length));
    editor.scrollTop = scrollTop;
  };

  const removeFile = () => {
    if (filePath && !isSimulating) onSimulate({ filePath, deleteFile: true }, `${filePath} removed`, isBinary ? '' : original);
  };

  const submitClass =
    'px-7 py-3 rounded-xl bg-cyber-cyan text-void-950 text-xs font-extrabold hover:bg-cyan-300 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-glow-cyan uppercase flex items-center justify-center gap-2';

  const removeFileButton = (
    <button onClick={removeFile} disabled={isSimulating} className="px-4 py-3 rounded-xl border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 disabled:opacity-40 flex items-center gap-2">
      <FileX2 className="w-3.5 h-3.5" /> WHAT IF THE WHOLE FILE IS REMOVED?
    </button>
  );

  return (
    <div className="space-y-4 font-mono text-xs">
      {filesError && <p className="text-amber-300 font-sans">{filesError}</p>}

      <Card interactive={false} className="p-6 bg-void-900 border border-cyber-cyan/30 shadow-xl !overflow-visible">
        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="simulator-file" className="text-[11px] text-slate-300 font-sans font-bold uppercase tracking-wide flex items-center gap-2">
              <FileCode className="w-3.5 h-3.5 text-cyber-cyan" /> File
            </label>
            <FileSearch
              id="simulator-file"
              files={files || []}
              value={query}
              selected={filePath}
              placeholder={files ? `Search all ${files.length} files by name or folder` : 'Loading files…'}
              onChange={setQuery}
              onPick={openFile}
            />
            {fileError && <p className="text-amber-300 font-sans">{fileError}</p>}
          </div>

          {filePath && isBinary && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-slate-300 font-sans">This file is not text, so it has no lines to edit. You can still see what happens when it is removed.</p>
              {removeFileButton}
            </div>
          )}
          {filePath && !isBinary && (
            <>
              <p id="simulator-help" className="text-slate-300 font-sans">
                Change the text below: delete lines, type over them or paste others in. The file on disk is not modified.
              </p>
              <div className="flex rounded-xl bg-void-950 border border-white/15 focus-within:border-cyber-cyan overflow-hidden text-[12px]" style={{ height: LINE_HEIGHT * EDITOR_LINES }}>
                <div ref={gutterRef} className="overflow-hidden shrink-0 text-right text-slate-600 border-r border-white/10 select-none">
                  {lineNumbers.map((line) => (
                    <div
                      key={line}
                      style={{ height: LINE_HEIGHT, lineHeight: `${LINE_HEIGHT}px` }}
                      onClick={(event) => selectLine(line, event.shiftKey)}
                      className={clsx('px-3 cursor-pointer hover:text-white', editedLines.has(line) && 'bg-emerald-500/20 text-emerald-300')}
                    >
                      {line}
                    </div>
                  ))}
                  {/* The textarea can have a horizontal scrollbar, which makes it scroll slightly further. */}
                  <div className="h-8" />
                </div>
                <textarea
                  ref={editorRef}
                  aria-label={`Source of ${filePath}`}
                  aria-describedby="simulator-help"
                  value={source}
                  spellCheck={false}
                  wrap="off"
                  onChange={(event) => setSource(event.target.value)}
                  onScroll={(event) => {
                    if (gutterRef.current) gutterRef.current.scrollTop = event.currentTarget.scrollTop;
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) runEdit();
                  }}
                  style={{ lineHeight: `${LINE_HEIGHT}px` }}
                  className="flex-1 min-w-0 bg-transparent text-slate-200 px-3 resize-none focus:outline-none whitespace-pre overflow-auto select-text"
                />
              </div>
              <div className="space-y-2" role="status">
                {edit && (
                  <>
                    <p className="text-amber-300 font-bold">{edit}</p>
                    <DiffView rows={rows} label="Your change" className="max-h-72 overflow-y-auto" />
                  </>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {removeFileButton}
                <button
                  onClick={() => {
                    setSource(original);
                    onReset();
                  }}
                  disabled={!edit}
                  className="sm:ml-auto px-4 py-3 rounded-xl border border-white/15 text-slate-300 hover:text-white disabled:opacity-40 flex items-center gap-2"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> UNDO CHANGES
                </button>
                <button onClick={runEdit} disabled={!edit || isSimulating} className={submitClass}>
                  <Zap className="w-4 h-4 fill-current" /> ANALYSE THIS CHANGE
                </button>
              </div>
            </>
          )}
        </div>
      </Card>
    </div>
  );
};
