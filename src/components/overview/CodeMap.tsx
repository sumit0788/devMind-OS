import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { MapFile, ProjectOverview } from '../../types/overview';
import { treemap, type Tile } from '../../utils/treemap';
import { FilePath, Panel, PanelTitle } from './shared';
import { plural, simulatorLink } from '../../utils/format';

type ColorBy = 'usedBy' | 'tested' | 'changes';

const NOT_KNOWN = '#1c2233';
/** One hue, dark to light. */
const STEPS: { from: number; label: string; color: string }[] = [
  { from: 0, label: '0', color: '#1c2233' },
  { from: 1, label: '1', color: '#16405e' },
  { from: 2, label: '2–3', color: '#1b608c' },
  { from: 4, label: '4–9', color: '#2888bd' },
  { from: 10, label: '10+', color: '#5cc8fa' },
];
const TESTED = '#1baf7a';
const NOT_TESTED = '#d95926';
const DARK_INK = new Set(['#2888bd', '#5cc8fa', TESTED, NOT_TESTED]);

const colorOf = (file: MapFile, colorBy: ColorBy): string => {
  if (colorBy === 'tested') return file.tested === null ? NOT_KNOWN : file.tested ? TESTED : NOT_TESTED;
  const value = file[colorBy];
  return value === null ? NOT_KNOWN : [...STEPS].reverse().find((step) => value >= step.from)!.color;
};

const describe = (file: MapFile, colorBy: ColorBy): string => {
  if (colorBy === 'tested') return file.tested === null ? 'No logic to test' : file.tested ? 'Reached by a test' : 'Not reached by any test';
  if (colorBy === 'changes') return file.changes === null ? 'Not known' : `Changed in ${plural(file.changes, 'recent commit')}`;
  return file.usedBy === null ? 'Not analysed' : file.usedBy === 0 ? 'No other file uses it' : `Used by ${plural(file.usedBy, 'file')}`;
};

const EXPLANATION: Record<ColorBy, string> = {
  usedBy: 'Bright files are used by many others. A mistake there spreads the furthest.',
  tested: 'Orange files hold logic that no test runs, neither directly nor through other files.',
  changes: 'Bright files change most often. Large and bright ones are where work piles up.',
};

export const CodeMap: React.FC<{ map: ProjectOverview['map'] }> = ({ map }) => {
  const [colorBy, setColorBy] = useState<ColorBy>('usedBy');
  const [asList, setAsList] = useState(false);
  const [selectedPath, setSelectedPath] = useState<string>(
    () => [...map.files].sort((a, b) => (b.usedBy ?? 0) - (a.usedBy ?? 0) || b.lines - a.lines)[0]?.path
  );
  const selected = map.files.find((file) => file.path === selectedPath) ?? map.files[0];

  const modes: [ColorBy, string][] = [['usedBy', 'Most used'], ['tested', 'Tested'], ...(map.hasHistory ? ([['changes', 'Changes often']] as [ColorBy, string][]) : [])];

  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PanelTitle title="Map of your code" note="Each block is a file. Bigger means more lines. Pick one to see what depends on it." />
        <div className="flex flex-wrap items-center gap-3">
          <div role="radiogroup" aria-label="Colour the files by" className="flex rounded-lg border border-white/10 bg-void-950 p-0.5">
            {modes.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={colorBy === id}
                onClick={() => setColorBy(id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-cyber-cyan ${
                  colorBy === id ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setAsList((shown) => !shown)}
            className="rounded-lg px-2 py-1.5 text-xs text-slate-300 underline-offset-4 outline-none hover:text-white hover:underline focus-visible:ring-2 focus-visible:ring-cyber-cyan"
          >
            {asList ? 'Show as map' : 'Show as list'}
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="min-w-0">
          {asList ? (
            <FileTable files={map.files} colorBy={colorBy} selected={selected.path} onSelect={setSelectedPath} />
          ) : (
            <Treemap files={map.files} colorBy={colorBy} selected={selected.path} onSelect={setSelectedPath} />
          )}
          <Legend colorBy={colorBy} />
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            {EXPLANATION[colorBy]}
            {map.hiddenFiles > 0 && ` The ${plural(map.hiddenFiles, 'smallest file', 'smallest files')} ${map.hiddenFiles === 1 ? 'is' : 'are'} left out.`}
          </p>
        </div>
        <FileDetails file={selected} />
      </div>
    </Panel>
  );
};

const Treemap: React.FC<{ files: MapFile[]; colorBy: ColorBy; selected: string; onSelect: (path: string) => void }> = ({ files, colorBy, selected, onSelect }) => {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hovered, setHovered] = useState<Tile<MapFile> | null>(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);

  const height = files.length < 12 ? 300 : width < 640 ? 440 : 500;
  const { tiles, folders } = useMemo(() => (width > 0 ? treemap(files, width, height) : { tiles: [], folders: [] }), [files, width, height]);

  /** Arrow keys go to the closest file in that direction. */
  const move = (event: React.KeyboardEvent) => {
    const direction = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key];
    const from = tiles.find((tile) => tile.item.path === selected);
    if (!direction || !from) return;
    event.preventDefault();
    const [dx, dy] = direction;
    const center = (tile: Tile<MapFile>) => [tile.x + tile.width / 2, tile.y + tile.height / 2];
    const [x, y] = center(from);
    let best: { tile: Tile<MapFile>; distance: number } | null = null;
    for (const tile of tiles) {
      const [tx, ty] = center(tile);
      const ahead = (tx - x) * dx + (ty - y) * dy;
      if (tile === from || ahead <= 0) continue;
      const distance = ahead + 3 * Math.abs((tx - x) * dy + (ty - y) * dx);
      if (!best || distance < best.distance) best = { tile, distance };
    }
    if (!best) return;
    const { path } = best.tile.item;
    onSelect(path);
    frame.current?.querySelector<HTMLElement>(`[data-path="${CSS.escape(path)}"]`)?.focus();
  };

  return (
    <div ref={frame} className="relative w-full" style={{ height }} onKeyDown={move} onMouseLeave={() => setHovered(null)} role="group" aria-label="Files, sized by number of lines">
      {folders.map((folder) => (
        <div
          key={folder.path}
          className="pointer-events-none absolute overflow-hidden rounded-[5px] border border-white/10 bg-white/[0.025]"
          style={{ left: folder.x, top: folder.y, width: Math.max(0, folder.width - 1), height: Math.max(0, folder.height - 1) }}
        >
          <span className="block truncate px-1.5 pt-0.5 text-[10.5px] leading-[15px] text-slate-400">{folder.label}</span>
        </div>
      ))}
      {tiles.map((tile) => {
        const { path } = tile.item;
        const color = colorOf(tile.item, colorBy);
        return (
          <button
            key={path}
            type="button"
            data-path={path}
            tabIndex={path === selected ? 0 : -1}
            aria-pressed={path === selected}
            aria-label={`${path}, ${plural(tile.item.lines, 'line')}. ${describe(tile.item, colorBy)}`}
            onClick={() => onSelect(path)}
            onMouseEnter={() => setHovered(tile)}
            className={`absolute overflow-hidden rounded-[3px] text-left outline-none transition-[background-color] duration-300 hover:brightness-125 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-white motion-reduce:transition-none ${
              path === selected ? 'z-10 ring-2 ring-white' : ''
            }`}
            style={{ left: tile.x + 1, top: tile.y + 1, width: Math.max(1, tile.width - 2), height: Math.max(1, tile.height - 2), backgroundColor: color }}
          >
            {tile.width > 46 && tile.height > 20 && (
              <span className={`block truncate px-1.5 pt-1 text-[11px] font-medium leading-tight ${DARK_INK.has(color) ? 'text-slate-950' : 'text-slate-100'}`}>
                {path.split('/').pop()}
              </span>
            )}
          </button>
        );
      })}
      {hovered && (
        <div
          role="presentation"
          className="pointer-events-none absolute z-20 max-w-[260px] rounded-lg border border-white/15 bg-void-850 px-3 py-2 text-xs shadow-xl"
          style={{
            left: Math.max(0, Math.min(hovered.x + hovered.width / 2 - 100, width - 260)),
            ...(hovered.y + hovered.height + 70 < height ? { top: hovered.y + hovered.height + 4 } : { bottom: height - hovered.y + 4 }),
          }}
        >
          <div className="break-words font-medium text-white">{hovered.item.path.split('/').pop()}</div>
          <div className="mt-0.5 text-slate-300">
            {describe(hovered.item, colorBy)}, {plural(hovered.item.lines, 'line')}
          </div>
        </div>
      )}
    </div>
  );
};

const Legend: React.FC<{ colorBy: ColorBy }> = ({ colorBy }) => {
  const entries =
    colorBy === 'tested'
      ? [{ label: 'Reached by a test', color: TESTED }, { label: 'Not reached', color: NOT_TESTED }, { label: 'No logic to test', color: NOT_KNOWN }]
      : STEPS;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
      {colorBy !== 'tested' && <span className="text-slate-400">{colorBy === 'usedBy' ? 'Files that use it' : 'Commits that changed it'}</span>}
      {entries.map(({ label, color }) => (
        <span key={label} className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[3px] border border-white/15" style={{ backgroundColor: color }} />
          {label}
        </span>
      ))}
    </div>
  );
};

const FileDetails: React.FC<{ file: MapFile }> = ({ file }) => {
  const more = (file.usedBy ?? 0) - file.users.length;
  return (
    <aside aria-live="polite" className="flex min-w-0 flex-col gap-4 rounded-xl border border-white/10 bg-void-950 p-4 text-xs">
      <div>
        <h3 className="break-words text-sm font-semibold text-white">{file.path.split('/').pop()}</h3>
        <FilePath className="mt-1 block text-slate-400">{file.path}</FilePath>
      </div>
      <dl className="space-y-1.5">
        {(
          [
            ['Lines', file.lines.toLocaleString('en-US')],
            ['Used by', file.usedBy === null ? 'Not analysed' : plural(file.usedBy, 'file')],
            ['Tests', file.tested === null ? 'No logic to test' : file.tested ? 'Reached by a test' : 'None reach it'],
            ...(file.changes === null ? [] : [['Changed in', plural(file.changes, 'recent commit')]]),
          ] as [string, string][]
        ).map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="text-slate-400">{label}</dt>
            <dd className="text-right text-slate-100">{value}</dd>
          </div>
        ))}
      </dl>
      {file.contains.length > 0 && (
        <div>
          <h4 className="text-slate-400">Contains</h4>
          <FilePath className="mt-1 block leading-relaxed text-slate-200">{file.contains.join(', ')}</FilePath>
        </div>
      )}
      {file.users.length > 0 && (
        <div>
          <h4 className="text-slate-400">Needed by</h4>
          <ul className="mt-1 space-y-1">
            {file.users.map((user) => (
              <li key={user}>
                <FilePath className="text-slate-200">{user}</FilePath>
              </li>
            ))}
            {more > 0 && <li className="text-slate-400">and {more} more</li>}
          </ul>
        </div>
      )}
      <Link
        to={simulatorLink(file.path)}
        className="mt-auto rounded-lg border border-cyber-cyan/40 px-3 py-2 text-center font-medium text-cyber-cyan outline-none transition-colors hover:bg-cyber-cyan/10 focus-visible:ring-2 focus-visible:ring-cyber-cyan"
      >
        Try a change in this file
      </Link>
    </aside>
  );
};

const FileTable: React.FC<{ files: MapFile[]; colorBy: ColorBy; selected: string; onSelect: (path: string) => void }> = ({ files, colorBy, selected, onSelect }) => {
  const rank = (file: MapFile) => (colorBy === 'tested' ? (file.tested === false ? 1 : 0) : file[colorBy] ?? -1);
  const sorted = [...files].sort((a, b) => rank(b) - rank(a) || b.lines - a.lines);
  return (
    <div className="max-h-[500px] overflow-auto rounded-xl border border-white/10">
      <table className="w-full text-left text-xs">
        <thead className="sticky top-0 bg-void-850 text-slate-400">
          <tr>
            <th className="px-3 py-2 font-medium">File</th>
            <th className="px-3 py-2 text-right font-medium">Lines</th>
            <th className="px-3 py-2 font-medium">{{ usedBy: 'Use', tested: 'Tests', changes: 'Changes' }[colorBy]}</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((file) => (
            <tr key={file.path} className={`border-t border-white/5 ${file.path === selected ? 'bg-white/10' : ''}`}>
              <td className="px-3 py-1.5">
                <button type="button" onClick={() => onSelect(file.path)} className="rounded text-left outline-none hover:underline focus-visible:ring-2 focus-visible:ring-cyber-cyan">
                  <FilePath className="text-slate-100">{file.path}</FilePath>
                </button>
              </td>
              <td className="px-3 py-1.5 text-right tabular-nums text-slate-300">{file.lines.toLocaleString('en-US')}</td>
              <td className="px-3 py-1.5 text-slate-300">{describe(file, colorBy)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
