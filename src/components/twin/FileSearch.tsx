import React, { useId, useMemo, useState } from 'react';
import { clsx } from 'clsx';
import { Search } from 'lucide-react';

const PAGE_SIZE = 200;

interface FileSearchProps {
  id: string;
  files: string[];
  value: string;
  /** Path of the chosen file. While it is unchanged, opening the list shows every file again. */
  selected?: string | null;
  placeholder?: string;
  onChange: (value: string) => void;
  onPick: (file: string) => void;
}

/** Matches on the file name come before matches on the folder. */
function searchFiles(files: string[], query: string): string[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return files;
  const ranked: { file: string; rank: number }[] = [];
  for (const file of files) {
    const path = file.toLowerCase();
    if (!words.every((word) => path.includes(word))) continue;
    const name = path.slice(path.lastIndexOf('/') + 1);
    ranked.push({ file, rank: name === words[0] ? 0 : name.startsWith(words[0]) ? 1 : name.includes(words[0]) ? 2 : 3 });
  }
  return ranked.sort((a, b) => a.rank - b.rank || a.file.localeCompare(b.file)).map((item) => item.file);
}

export const FileSearch: React.FC<FileSearchProps> = ({ id, files, value, selected, placeholder, onChange, onPick }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const listId = useId();

  const matches = useMemo(() => searchFiles(files, value === selected ? '' : value), [files, value, selected]);

  const open = () => {
    setIsOpen(true);
    setActive(0);
    setLimit(PAGE_SIZE);
  };
  const pick = (file: string) => {
    setIsOpen(false);
    onPick(file);
  };
  const move = (step: number) => {
    const next = Math.min(Math.max(active + step, 0), Math.min(matches.length, limit) - 1);
    setActive(next);
    document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <div className="relative">
      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-activedescendant={isOpen && matches.length > 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={value}
        placeholder={placeholder}
        onFocus={(event) => {
          event.target.select();
          open();
        }}
        onClick={() => !isOpen && open()}
        onBlur={() => setIsOpen(false)}
        onChange={(event) => {
          onChange(event.target.value);
          open();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setIsOpen(false);
          else if (event.key === 'Enter' && isOpen && matches[active]) {
            event.preventDefault();
            pick(matches[active]);
          } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (isOpen) move(event.key === 'ArrowDown' ? 1 : -1);
            else open();
          }
        }}
        className="w-full bg-void-950 border border-white/15 rounded-xl pl-11 pr-4 py-3 text-sm text-white placeholder-slate-600 font-mono focus:outline-none focus:border-cyber-cyan focus:ring-1 focus:ring-cyber-cyan/40"
      />
      {isOpen && (
        <div className="absolute z-30 left-0 right-0 top-full mt-1 rounded-xl bg-void-950 border border-cyber-cyan/40 shadow-2xl overflow-hidden">
          <div className="px-4 py-2 text-[11px] text-slate-400 border-b border-white/10 font-sans">
            {matches.length === 0 ? 'No file matches.' : `${matches.length} of ${files.length} files`}
          </div>
          <ul
            id={listId}
            role="listbox"
            className="max-h-80 overflow-y-auto py-1"
            onScroll={(event) => {
              const list = event.currentTarget;
              if (limit < matches.length && list.scrollTop + list.clientHeight > list.scrollHeight - 200) setLimit(limit + PAGE_SIZE);
            }}
          >
            {matches.slice(0, limit).map((file, index) => {
              const slash = file.lastIndexOf('/');
              return (
                <li
                  key={file}
                  id={`${listId}-${index}`}
                  role="option"
                  aria-selected={file === selected}
                  // mousedown fires before the input loses focus and closes the list
                  onMouseDown={(event) => {
                    event.preventDefault();
                    pick(file);
                  }}
                  onMouseMove={() => index !== active && setActive(index)}
                  className={clsx('px-4 py-1.5 cursor-pointer break-all', index === active && 'bg-cyber-cyan/10')}
                >
                  <span className={file === selected ? 'text-cyber-cyan font-bold' : 'text-white font-bold'}>{file.slice(slash + 1)}</span>
                  <span className="text-slate-500 ml-2">{slash > 0 ? file.slice(0, slash) : ''}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};
