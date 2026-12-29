import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleCheck, CircleSlash, TriangleAlert } from 'lucide-react';
import type { Feature, FeatureMap, FeatureUse, StationKind } from '../../types/overview';
import { drawnFeatures, layoutMetro, type MetroLine, type MetroStation } from '../../utils/metro';
import { plural, simulatorLink } from '../../utils/format';
import { AccessNote, FilePath, Panel, Switch, TEXT_LINK } from './shared';

type Mode = 'explore' | 'break' | 'attack';
type Picked = { station: number } | { line: string } | null;

const ZONE: Record<StationKind, string> = { screen: 'Screen', client: 'Request', endpoint: 'Endpoint', check: 'Check', code: 'Code', data: 'Data' };
const IS: Record<StationKind, string> = {
  screen: 'A screen people see',
  client: 'Sends requests to the server',
  endpoint: 'Receives requests',
  check: 'Decides who may pass',
  code: 'Does the work',
  data: 'Stored data',
};
const DARK = '#2b3245';
const SAFE = '#0aac23';
const OPEN = '#fbb315';
const NEUTRAL = '#64748b';
const HOP_MS = 130;

const labelOf = (use: FeatureUse) => (use.method ? `${use.method} ${use.path}` : use.path);
const partName = (part: string) => (part.includes('#') ? `${part.split('#')[1]} (data)` : part);
/** The most worrying of its endpoints speaks for a line. */
const lineAccess = ({ uses }: Feature) => (uses.some((use) => use.access === 'open') ? 'open' : uses.some((use) => use.access === 'checked' || use.access === 'inside') ? 'checked' : 'public');

export const MetroMap: React.FC<{ map: FeatureMap }> = ({ map }) => {
  const [mode, setMode] = useState<Mode>('explore');
  const [picked, setPicked] = useState<Picked>(null);
  const [brokenPart, setBrokenPart] = useState<number | null>(null);

  /** Stops, partly works or runs on without the broken part. */
  const outcome = useMemo(
    () =>
      new Map(
        map.features.map((feature) => {
          const failing = brokenPart === null ? [] : feature.uses.filter((use) => use.needs.includes(brokenPart));
          return [feature.id, { failing, state: failing.length === 0 ? 'runs' : failing.length === feature.uses.length ? 'stops' : 'partly' }] as const;
        })
      ),
    [map, brokenPart]
  );
  /** A good first example: used by several features, but not by all of them. */
  const example = useMemo(() => {
    const hits = (part: number) => map.features.filter((feature) => feature.uses.some((use) => use.needs.includes(part))).length;
    return [...map.stations].sort((a, b) => hits(b.part) - hits(a.part)).find((station) => hits(station.part) < map.features.length || map.features.length === 1) ?? map.stations[0];
  }, [map]);

  const drawn = drawnFeatures(map);
  const notDrawn = map.features.filter((feature) => !drawn.includes(feature)).map((feature) => feature.name);
  const modes: { id: Mode; label: string }[] = [
    { id: 'explore', label: 'Explore' },
    { id: 'break', label: 'Break it' },
    ...(map.source === 'requests' ? [{ id: 'attack' as const, label: 'Attack it' }] : []),
  ];
  const what = { requests: 'something people can do in the app', screens: 'a screen of the app', programs: 'a program you can start' }[map.source];
  const note = {
    explore: `Each line is ${what}. Its stations are the files it passes through. Pick a line or a station.`,
    break: 'Pick any station and see what stops working when that file breaks.',
    attack: 'What could a stranger do? Green lines are guarded. On amber lines, at least one endpoint answers without a sign-in check.',
  }[mode];

  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="text-xl font-semibold tracking-tight text-white">How your project works</h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-400">{note}</p>
        </div>
        <Switch label="What to do with the map" options={modes} value={mode} onChange={setMode} />
      </div>

      <Lines
        map={map}
        mode={mode}
        picked={mode === 'explore' ? picked : null}
        brokenPart={mode === 'break' ? brokenPart : null}
        stateOf={(feature) => outcome.get(feature.id)!.state}
        onStation={(part) => (mode === 'break' ? setBrokenPart(part === brokenPart ? null : part) : (setMode('explore'), setPicked({ station: part })))}
        onLine={(line) => (setMode(mode === 'break' ? 'explore' : mode), setPicked({ line }))}
      />
      {(notDrawn.length > 0 || map.hiddenFeatures > 0) && (
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          Not drawn: {notDrawn.join(', ')}
          {map.hiddenFeatures > 0 && ` and ${plural(map.hiddenFeatures, 'more feature')}`}. {mode !== 'explore' && 'They are counted below.'}
        </p>
      )}

      <div aria-live="polite" className="mt-5 border-t border-white/10 pt-5">
        {mode === 'explore' && <Explore map={map} picked={picked} onBreak={(part) => (setBrokenPart(part), setMode('break'))} />}
        {mode === 'break' && <Breakage map={map} part={brokenPart} outcome={outcome} example={example} onPick={setBrokenPart} />}
        {mode === 'attack' && <Attack map={map} />}
      </div>
    </Panel>
  );
};

interface LinesProps {
  map: FeatureMap;
  mode: Mode;
  picked: Picked;
  brokenPart: number | null;
  stateOf: (feature: Feature) => string;
  onStation: (part: number) => void;
  onLine: (line: string) => void;
}

const Lines: React.FC<LinesProps> = ({ map, mode, picked, brokenPart, stateOf, onStation, onLine }) => {
  const frame = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(0);
  const [hovered, setHovered] = useState<string | null>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setAvailable(Math.floor(entry.contentRect.width)));
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);
  const layout = useMemo(() => layoutMetro(map, available), [map, available]);

  const lit = (line: MetroLine): boolean => {
    if (hovered) return hovered === line.feature.id;
    if (!picked) return true;
    return 'line' in picked ? picked.line === line.feature.id : line.feature.stations.includes(picked.station);
  };
  const origin = layout.stations.find((station) => station.part === brokenPart)?.slot ?? 0;
  const endpointSlot = (line: MetroLine) => layout.stations.find((station) => station.kind === 'endpoint' && line.feature.stations.includes(station.part))?.slot ?? 0;

  const look = (line: MetroLine, from: number): React.CSSProperties & { stroke: string } => {
    if (mode === 'attack') {
      const before = from < endpointSlot(line);
      return { stroke: before ? DARK : { open: OPEN, checked: SAFE, public: NEUTRAL }[lineAccess(line.feature)], opacity: hovered && !lit(line) ? 0.25 : 1 };
    }
    if (brokenPart !== null) {
      const state = stateOf(line.feature);
      // The darkness starts at the broken station and runs along the lines.
      return { stroke: state === 'stops' ? DARK : line.color, opacity: state === 'partly' ? 0.45 : 1, transitionDelay: `${Math.abs(from - origin) * HOP_MS}ms` };
    }
    return { stroke: line.color, opacity: lit(line) ? 1 : 0.16 };
  };
  const stationOpacity = (station: MetroStation) => {
    const lines = station.lines.map((index) => layout.lines[index]);
    if (mode === 'attack') return ['screen', 'client'].includes(station.kind) ? 0.35 : 1;
    if (brokenPart !== null) return station.part === brokenPart || lines.some((line) => stateOf(line.feature) !== 'stops') ? 1 : 0.35;
    if (picked && 'station' in picked && picked.station === station.part && !hovered) return 1;
    return lines.some(lit) ? 1 : 0.25;
  };

  return (
    <div ref={frame} className="mt-5 min-w-0">
      {available > 0 && (
        <div className="overflow-x-auto pb-2" tabIndex={layout.width > available ? 0 : -1} role="group" aria-label="Map of features and the files they pass through">
          <svg width={layout.width} height={layout.height} className="metro-reveal block select-none">
            {layout.zones.map((zone, index) => (
              <g key={zone.kind}>
                <rect x={zone.x} y={0} width={zone.width} height={layout.height} rx={10} fill={index % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'transparent'} />
                <text x={zone.x + zone.width / 2} y={24} textAnchor="middle" className="fill-slate-400 text-[12px]">
                  {zone.kind === 'code' && map.source === 'requests' ? 'Server code' : ZONE[zone.kind]}
                </text>
              </g>
            ))}

            {layout.lines.map((line) => (
              <g key={line.feature.id} fill="none" strokeWidth={5} strokeLinecap="round" className="pointer-events-none">
                <path d={line.leader} strokeWidth={2} strokeDasharray="1 7" style={look(line, -1)} className="metro-line" />
                {line.segments.map((segment) => (
                  <path key={segment.from} d={segment.path} style={look(line, segment.from)} className="metro-line" />
                ))}
              </g>
            ))}

            {layout.lines.map((line) => {
              const state = brokenPart === null ? null : stateOf(line.feature);
              return (
                <g
                  key={line.feature.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Line ${line.feature.name}, ${plural(line.feature.uses.length, map.source === 'requests' ? 'endpoint' : 'part')}${state === 'stops' ? ', stops' : state === 'partly' ? ', partly works' : ''}`}
                  onClick={() => onLine(line.feature.id)}
                  onKeyDown={press(() => onLine(line.feature.id))}
                  onMouseEnter={() => setHovered(line.feature.id)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(line.feature.id)}
                  onBlur={() => setHovered(null)}
                  className="group cursor-pointer outline-none"
                >
                  <rect x={0} y={line.y - 17} width={layout.gutter - 12} height={34} rx={8} className="fill-transparent group-hover:fill-white/5 group-focus-visible:stroke-cyber-cyan" strokeWidth={2} />
                  <rect x={6} y={line.y - 8} width={4} height={16} rx={2} fill={mode === 'attack' ? look(line, 99).stroke : state === 'stops' ? DARK : line.color} />
                  <text x={18} y={line.y} dominantBaseline="central" className={`text-[13px] font-medium ${state === 'stops' ? 'fill-slate-500 line-through' : 'fill-slate-100'}`}>
                    {clip(line.feature.name, layout.gutter - 40, 7.4)}
                  </text>
                </g>
              );
            })}

            {layout.stations.map((station) => {
              const isBroken = station.part === brokenPart;
              const isPicked = picked !== null && 'station' in picked && picked.station === station.part;
              const openCount =
                mode === 'attack' && station.kind === 'endpoint'
                  ? station.lines.flatMap((index) => layout.lines[index].feature.uses).filter((use) => use.access === 'open' && use.file === station.file).length
                  : 0;
              const labelY = station.labelAbove ? station.y - station.height / 2 - 9 : station.y + station.height / 2 + 15;
              return (
                <g
                  key={station.part}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isBroken || isPicked}
                  aria-label={`${mode === 'break' ? 'Break ' : ''}${station.name}, ${ZONE[station.kind].toLowerCase()}, on ${station.lines.map((index) => layout.lines[index].feature.name).join(', ')}`}
                  onClick={() => onStation(station.part)}
                  onKeyDown={press(() => onStation(station.part))}
                  className="group cursor-pointer outline-none transition-opacity duration-300 motion-reduce:transition-none"
                  style={{ opacity: stationOpacity(station) }}
                >
                  <title>{station.file}</title>
                  <rect x={station.x - 24} y={station.y - station.height / 2 - 12} width={48} height={station.height + 24} fill="transparent" />
                  <rect
                    x={station.x - 8}
                    y={station.y - station.height / 2}
                    width={16}
                    height={station.height}
                    rx={8}
                    strokeWidth={3}
                    className={`transition-colors group-hover:stroke-cyber-cyan group-focus-visible:stroke-cyber-cyan ${isBroken ? 'fill-[#dc3c3d] stroke-white' : isPicked ? 'fill-cyber-cyan stroke-white' : 'fill-white stroke-[#07090E]'}`}
                  />
                  {isBroken && <path d={`M${station.x - 3} ${station.y - 3}l6 6m0 -6l-6 6`} stroke="white" strokeWidth={2} strokeLinecap="round" />}
                  <text
                    x={station.x}
                    y={labelY}
                    textAnchor="middle"
                    stroke="#07090E"
                    strokeWidth={4}
                    strokeLinejoin="round"
                    paintOrder="stroke"
                    className={`text-[11.5px] ${isBroken ? 'fill-rose-300 font-semibold' : 'fill-slate-200 group-hover:fill-white'}`}
                  >
                    {clip(station.name, Math.min(170, 2 * (layout.width - station.x)), 6.2)}
                  </text>
                  {openCount > 0 && (
                    <g>
                      <rect x={station.x + 11} y={station.y - 10} width={52} height={20} rx={10} fill={OPEN} />
                      <text x={station.x + 37} y={station.y} textAnchor="middle" dominantBaseline="central" className="fill-slate-950 text-[11px] font-semibold">
                        {openCount} open
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
};

const press = (action: () => void) => (event: React.KeyboardEvent) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  action();
};
const clip = (text: string, width: number, letter: number) => (text.length * letter <= width ? text : `${text.slice(0, Math.floor(width / letter) - 1)}…`);

const Uses: React.FC<{ uses: FeatureUse[]; limit?: number }> = ({ uses, limit = 8 }) => (
  <ul className="space-y-2.5 text-xs">
    {uses.slice(0, limit).map((use) => (
      <li key={`${labelOf(use)}${use.file}${use.line}`} className="flex items-start gap-2">
        {use.access && <span className="pt-0.5"><AccessNote access={use.access} by={use.by} short /></span>}
        <div className="min-w-0">
          <FilePath className="text-[12px] text-slate-100">{labelOf(use)}</FilePath>
          {(use.screen || use.data.length > 0) && (
            <p className="mt-0.5 text-slate-400 [overflow-wrap:anywhere]">{[use.screen && `sent by ${use.screen}`, use.data.length > 0 && `uses ${use.data.join(', ')}`].filter(Boolean).join(', ')}</p>
          )}
        </div>
      </li>
    ))}
    {uses.length > limit && <li className="text-slate-400">and {uses.length - limit} more</li>}
  </ul>
);

const Explore: React.FC<{ map: FeatureMap; picked: Picked; onBreak: (part: number) => void }> = ({ map, picked, onBreak }) => {
  const noun = { requests: 'endpoint', screens: 'screen', programs: 'program' }[map.source];
  if (!picked) {
    const total = map.features.reduce((sum, feature) => sum + feature.uses.length, 0);
    const shared = map.stations.map((station) => ({ station, count: drawnFeatures(map).filter((feature) => feature.stations.includes(station.part)).length })).sort((a, b) => b.count - a.count)[0];
    return (
      <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
        {map.source === 'requests' ? `${plural(map.features.length + map.hiddenFeatures, 'feature')} with ${plural(total, noun)}.` : `${plural(total + map.hiddenFeatures, noun)}.`}
        {shared.count > 1 && (
          <>
            {' '}
            The busiest station is <strong className="font-semibold text-white">{shared.station.name}</strong>, where {shared.count} lines meet.
          </>
        )}
      </p>
    );
  }
  if ('line' in picked) {
    const feature = map.features.find((item) => item.id === picked.line)!;
    return (
      <div className="grid gap-6 md:grid-cols-[14rem_minmax(0,1fr)]">
        <div>
          <h3 className="text-lg font-semibold text-white">{feature.name}</h3>
          <p className="mt-1 text-sm text-slate-400">
            {plural(feature.uses.length, noun)}, {plural(feature.files, 'file')} and data models behind {feature.uses.length === 1 ? 'it' : 'them'}
          </p>
        </div>
        <Uses uses={feature.uses} />
      </div>
    );
  }
  const station = map.stations.find((item) => item.part === picked.station)!;
  const features = map.features.filter((feature) => feature.uses.some((use) => use.needs.includes(station.part)));
  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <h3 className="text-lg font-semibold text-white [overflow-wrap:anywhere]">{station.name}</h3>
        <p className="mt-1 text-sm text-slate-400">{IS[station.kind]}</p>
        <FilePath className="mt-2 block text-slate-300">{station.file}</FilePath>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <button type="button" onClick={() => onBreak(station.part)} className={TEXT_LINK}>
            Break it
          </button>
          <Link to={simulatorLink(station.file)} className={TEXT_LINK}>
            Simulate a change
          </Link>
        </div>
      </div>
      <div className="min-w-0">
        <h4 className="text-xs text-slate-400">Needed for</h4>
        <ul className="mt-2 space-y-1.5 text-sm text-slate-200">
          {features.map((feature) => {
            const count = feature.uses.filter((use) => use.needs.includes(station.part)).length;
            return (
              <li key={feature.id}>
                {feature.name}
                <span className="text-xs text-slate-400">{count === feature.uses.length ? ', all of it' : `, ${count} of ${plural(feature.uses.length, noun)}`}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
};

interface BreakageProps {
  map: FeatureMap;
  part: number | null;
  outcome: Map<string, { failing: FeatureUse[]; state: string }>;
  example: FeatureMap['stations'][number];
  onPick: (part: number | null) => void;
}

const Breakage: React.FC<BreakageProps> = ({ map, part, outcome, example, onPick }) => {
  const [text, setText] = useState('');
  const names = useMemo(() => map.parts.map(partName), [map]);
  const total = map.features.length;
  const by = (state: string) => map.features.filter((feature) => outcome.get(feature.id)!.state === state);
  const [stops, partly, runs] = [by('stops'), by('partly'), by('runs')];
  const name = part === null ? '' : map.stations.find((station) => station.part === part)?.name ?? names[part].split('/').pop()!;
  const verdict = [stops.length > 0 && `${stops.length} of ${plural(total, 'feature')} ${stops.length === 1 ? 'stops' : 'stop'}`, partly.length > 0 && `${stops.length > 0 ? '' : `${partly.length} of ${plural(total, 'feature')} `}${stops.length > 0 ? `${partly.length} only partly ${partly.length === 1 ? 'works' : 'work'}` : `only partly ${partly.length === 1 ? 'works' : 'work'}`}`]
    .filter(Boolean)
    .join(', ');

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        {part === null ? (
          <p className="text-sm text-slate-300">
            Nothing is broken yet.{' '}
            <button type="button" onClick={() => onPick(example.part)} className={TEXT_LINK}>
              Try {example.name}
            </button>
          </p>
        ) : (
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-white [overflow-wrap:anywhere]">Without {name}</h3>
            <p className="mt-0.5 text-sm text-slate-300">{verdict || 'Every feature on the map keeps working'}.</p>
          </div>
        )}
        <label className="block w-full text-xs text-slate-400 sm:w-80">
          Break any other file
          <input
            list="breakable-files"
            value={text}
            placeholder="Type a file name"
            onChange={(event) => {
              setText(event.target.value);
              const index = names.indexOf(event.target.value);
              if (index < 0) return;
              onPick(index);
              setText('');
            }}
            className="mt-1 w-full rounded-lg border border-white/15 bg-void-950 px-3 py-2 text-sm text-white outline-none placeholder:text-slate-500 focus-visible:border-cyber-cyan"
          />
          <datalist id="breakable-files">
            {names.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </label>
      </div>
      {part !== null && (
        <>
          <div className="grid gap-x-8 gap-y-5 md:grid-cols-2 lg:grid-cols-3">
            {[...stops, ...partly].map((feature) => {
              const { failing, state } = outcome.get(feature.id)!;
              const Icon = state === 'stops' ? CircleSlash : TriangleAlert;
              return (
                <div key={feature.id} className="min-w-0">
                  <h4 className="flex items-center gap-2 text-sm font-medium text-white">
                    <Icon className={`h-4 w-4 shrink-0 ${state === 'stops' ? 'text-rose-400' : 'text-amber-400'}`} aria-hidden="true" />
                    {feature.name} {state === 'stops' ? 'stops' : 'partly works'}
                  </h4>
                  <ul className="mt-1.5 space-y-1 pl-6">
                    {failing.slice(0, 4).map((use) => (
                      <li key={`${labelOf(use)}${use.line}`}>
                        <FilePath className="text-slate-300">{labelOf(use)}</FilePath>
                      </li>
                    ))}
                    {failing.length > 4 && <li className="text-xs text-slate-400">and {failing.length - 4} more</li>}
                  </ul>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            {runs.length > 0 ? (
              <p className="flex items-start gap-2 text-sm text-slate-300">
                <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                <span>Still {runs.length === 1 ? 'works' : 'work'}: {runs.map((feature) => feature.name).join(', ')}</span>
              </p>
            ) : (
              <span />
            )}
            <span className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <button type="button" onClick={() => onPick(null)} className={TEXT_LINK}>
                Repair it
              </button>
              <Link to={simulatorLink(map.parts[part].split('#')[0])} className={TEXT_LINK}>
                Simulate a smaller change
              </Link>
            </span>
          </div>
        </>
      )}
    </div>
  );
};

const Attack: React.FC<{ map: FeatureMap }> = ({ map }) => {
  const [showAll, setShowAll] = useState(false);
  const uses = map.features.flatMap((feature) => feature.uses);
  const open = uses.filter((use) => use.access === 'open').sort((a, b) => Number(b.writes) - Number(a.writes) || b.data.length - a.data.length);
  const count = (...kinds: string[]) => uses.filter((use) => kinds.includes(use.access!)).length;
  const visible = showAll ? open : open.slice(0, 6);
  return (
    <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <div>
        <h3 className="text-lg font-semibold text-white">{open.length === 0 ? 'No open doors found' : `${plural(open.length, 'open door')} to check`}</h3>
        <ul className="mt-3 space-y-2 text-xs">
          {([['open', open.length], ['checked', count('checked', 'inside')], ['public', count('public')]] as const).map(([access, number]) => (
            <li key={access} className="flex justify-between gap-4">
              <AccessNote access={access} />
              <span className="tabular-nums text-white">{number}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs leading-relaxed text-slate-500">Found by reading the code. This is not a full security test, and some endpoints are open on purpose.</p>
      </div>
      {open.length > 0 && (
        <div className="min-w-0">
          <ul className="divide-y divide-white/10">
            {visible.map((use) => (
              <li key={`${labelOf(use)}${use.file}${use.line}`} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-2.5 first:pt-0">
                <div className="min-w-0">
                  <FilePath className="text-[12px] text-slate-100">{labelOf(use)}</FilePath>
                  <p className="mt-0.5 text-xs text-slate-300">
                    {use.data.length === 0 ? (use.writes ? 'Anybody can send this' : 'Anybody can read the answer') : `Anybody can ${use.writes ? 'reach code that works with' : 'read'} ${use.data.join(', ')}`}
                  </p>
                </div>
                <Link to={simulatorLink(use.file)} className="rounded outline-none hover:underline focus-visible:ring-2 focus-visible:ring-cyber-cyan">
                  <FilePath className="text-slate-400">
                    {use.file}:{use.line}
                  </FilePath>
                </Link>
              </li>
            ))}
          </ul>
          {open.length > 6 && (
            <button type="button" onClick={() => setShowAll((shown) => !shown)} className={`${TEXT_LINK} mt-2 text-xs`}>
              {showAll ? 'Show fewer' : `Show ${open.length - 6} more`}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
