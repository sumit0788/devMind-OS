import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cloud, Database, Globe, Server, SquareTerminal } from 'lucide-react';
import type { Architecture, ArchitectureBox, ArchitectureLayer, LayerId } from '../../types/overview';
import { withoutShortcuts } from '../../utils/connectors';
import { plural, simulatorLink } from '../../utils/format';
import { FilePath, Panel, TEXT_LINK } from '../overview/shared';
import { Connectors, type Connection } from './Connectors';

const EXPLAINED: Record<LayerId, string> = {
  screens: 'What people see',
  components: 'Parts that screens are made of',
  client: 'State, helpers and requests',
  endpoints: 'Where requests arrive',
  checks: 'What happens before the work',
  logic: 'Where the work is done',
  data: 'What is stored',
  services: 'Run by somebody else',
  programs: 'Started by hand, or used by nothing',
};
const SIDES: { side: ArchitectureLayer['side']; title: string; icon: typeof Globe }[] = [
  { side: 'browser', title: 'In the browser', icon: Globe },
  { side: 'server', title: 'On the server', icon: Server },
  { side: 'outside', title: 'Behind the server', icon: Database },
  { side: 'other', title: 'On the side', icon: SquareTerminal },
];
const REQUEST = '#38BDF8';
const USE = '#7d8da5';

const connectionOf = (link: Architecture['links'][number]): Connection => ({
  from: link.from,
  to: link.to,
  width: link.count >= 10 ? 2.25 : link.count >= 4 ? 1.75 : 1.25,
  color: link.requests ? REQUEST : USE,
});

/** Boxes close to the ones they are linked to, so that fewer lines cross. */
function arrange(layers: ArchitectureLayer[], links: Architecture['links']): ArchitectureLayer[] {
  const place = new Map<string, number>();
  const settle = (boxes: ArchitectureBox[]) => boxes.forEach((box, index) => place.set(box.id, (index + 1) / (boxes.length + 1)));
  let arranged = layers;
  layers.forEach((layer) => settle(layer.boxes));
  for (let round = 0; round < 6; round++) {
    arranged = arranged.map((layer) => {
      const pull = (box: ArchitectureBox) => {
        const near = links.flatMap((link) => (link.from === box.id ? [place.get(link.to)!] : link.to === box.id ? [place.get(link.from)!] : []));
        return near.length === 0 ? place.get(box.id)! : near.reduce((sum, value) => sum + value, 0) / near.length;
      };
      const pulls = new Map(layer.boxes.map((box) => [box.id, pull(box)]));
      const boxes = [...layer.boxes].sort((a, b) => pulls.get(a.id)! - pulls.get(b.id)!);
      settle(boxes);
      return { ...layer, boxes };
    });
  }
  return arranged;
}

export const ProjectDiagram: React.FC<{ architecture: Architecture }> = ({ architecture }) => {
  const { links } = architecture;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const layers = useMemo(() => arrange(architecture.layers, links), [architecture.layers, links]);
  const boxes = useMemo(() => new Map(layers.flatMap((layer) => layer.boxes.map((box) => [box.id, { box, layer }]))), [layers]);
  const focusId = hoveredId ?? selectedId;
  const near = useMemo(() => new Set(links.flatMap((link) => (link.from === focusId || link.to === focusId ? [link.from, link.to] : []))), [links, focusId]);

  // Requests are always shown. Other arrows only when they say something that no longer way already says.
  const essential = useMemo(() => {
    const isRequest = (link: Architecture['links'][number]) => link.requests;
    return [...links.filter(isRequest), ...withoutShortcuts(links.filter((link) => !isRequest(link)))];
  }, [links]);
  const connections = useMemo(() => essential.map(connectionOf), [essential]);
  const highlighted = useMemo(() => (focusId ? links.filter((link) => link.from === focusId || link.to === focusId).map(connectionOf) : undefined), [links, focusId]);
  const selected = selectedId ? boxes.get(selectedId) : undefined;

  return (
    <Panel>
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
        <div className="max-w-2xl">
          <h2 className="text-xl font-semibold tracking-tight text-white">The whole project</h2>
          <p className="mt-1 text-sm leading-relaxed text-slate-400">Each box is a folder or a file. <span className="hidden md:inline">An arrow points to what it needs. </span>Pick a box to see what it needs and what needs it.{essential.length < links.length && <span className="hidden md:inline"> {plural(links.length - essential.length, 'arrow')} that only {links.length - essential.length === 1 ? 'repeats' : 'repeat'} a longer way {links.length - essential.length === 1 ? 'is' : 'are'} left out until then.</span>}</p>
        </div>
        <ul className="hidden flex-wrap gap-x-5 gap-y-1 pt-1 text-xs text-slate-300 md:flex">
          {[
            [REQUEST, 'Sends requests to'],
            [USE, 'Uses'],
          ].map(([color, label]) => (
            <li key={label} className="flex items-center gap-2">
              <span className="h-0.5 w-5 rounded" style={{ backgroundColor: color }} aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </div>

      <div data-diagram className="relative mt-6 space-y-10">
        <div className="absolute inset-0 hidden md:block" aria-hidden="true">
          <Connectors links={connections} highlighted={highlighted} />
        </div>
        {SIDES.map(({ side, title, icon: Icon }) => {
          const own = layers.filter((layer) => layer.side === side);
          if (own.length === 0) return null;
          return (
            <section key={side} aria-label={title} className="rounded-2xl border border-white/10 bg-white/[0.02] px-3 pb-8 pt-4 sm:px-5">
              <h3 className="flex items-center gap-2 text-sm font-medium text-slate-200">
                <Icon className="h-4 w-4 text-slate-400" aria-hidden="true" />
                {title}
              </h3>
              <div className="mt-4 space-y-9 md:mt-6 md:space-y-16">
                {own.map((layer) => (
                  <div key={layer.id} className="grid gap-x-4 gap-y-2 md:grid-cols-[8.5rem_minmax(0,1fr)] md:items-center">
                    <div>
                      <h4 className="text-sm text-white">{layer.title}</h4>
                      <p className="text-xs text-slate-500">{EXPLAINED[layer.id]}</p>
                    </div>
                    <div className="flex flex-wrap gap-x-5 gap-y-4 md:justify-center md:gap-x-11 md:gap-y-14 md:px-5">
                      {layer.boxes.map((box) => (
                        <Box
                          key={box.id}
                          box={box}
                          isSelected={box.id === selectedId}
                          isDim={focusId !== null && box.id !== focusId && !near.has(box.id)}
                          onSelect={() => setSelectedId(box.id === selectedId ? null : box.id)}
                          onHover={(isOver) => setHoveredId(isOver ? box.id : null)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      {selected && (
        <div aria-live="polite" className="sticky bottom-3 z-20 mt-6 rounded-xl border border-white/20 bg-void-850 p-4 shadow-2xl">
          <Details box={selected.box} layer={selected.layer} architecture={architecture} nameOf={(id) => boxes.get(id)!.box.name} onSelect={setSelectedId} />
        </div>
      )}
    </Panel>
  );
};

interface BoxProps {
  box: ArchitectureBox;
  isSelected: boolean;
  isDim: boolean;
  onSelect: () => void;
  onHover: (isOver: boolean) => void;
}

const Box: React.FC<BoxProps> = ({ box, isSelected, isDim, onSelect, onHover }) => {
  const names = box.files.slice(0, 3).map((file) => file.split('/').pop());
  const Icon = { service: Cloud, 'data model': Database, file: null }[box.unit];
  // A box for one file is already named after it.
  const listed = names.join(', ') + (box.count > names.length ? ', …' : '');
  const contents = box.unit === 'file' && box.count === 1 ? plural(box.lines, 'line') : box.unit === 'data model' && box.count > 0 ? `${plural(box.count, box.unit)}: ${listed}` : listed;
  return (
    <button
      type="button"
      data-box={box.id}
      aria-pressed={isSelected}
      onClick={onSelect}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      className={`relative z-10 w-full max-w-[13rem] rounded-xl border bg-void-850 px-3.5 py-2.5 text-left outline-none transition-[border-color,color] duration-200 focus-visible:ring-2 focus-visible:ring-cyber-cyan motion-reduce:transition-none sm:w-auto sm:min-w-[9rem] ${
        isSelected ? 'border-cyber-cyan' : 'border-white/20 hover:border-white/50'
      }`}
    >
      <span className={`block transition-opacity duration-200 motion-reduce:transition-none ${isDim ? 'opacity-30' : ''}`}>
        <span className="flex items-center gap-1.5 text-sm font-medium text-white">
          {Icon && <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />}
          <span className="min-w-0 [overflow-wrap:anywhere]">{box.name}</span>
          {box.unit === 'file' && box.count > 1 && <span className="ml-auto pl-2 text-xs font-normal tabular-nums text-slate-400">{plural(box.count, box.unit)}</span>}
        </span>
        {contents && <span className="mt-1 line-clamp-2 block text-[11px] leading-snug text-slate-400 [overflow-wrap:anywhere]">{contents}</span>}
      </span>
    </button>
  );
};

interface DetailsProps {
  box: ArchitectureBox;
  layer: ArchitectureLayer;
  architecture: Architecture;
  nameOf: (id: string) => string;
  onSelect: (id: string | null) => void;
}

const Details: React.FC<DetailsProps> = ({ box, layer, architecture, nameOf, onSelect }) => {
  const needs = architecture.links.filter((link) => link.from === box.id).map((link) => link.to);
  const neededBy = architecture.links.filter((link) => link.to === box.id).map((link) => link.from);
  const list = (title: string, ids: string[]) =>
    ids.length > 0 && (
      <div>
        <h4 className="text-xs text-slate-400">{title}</h4>
        <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-sm">
          {ids.map((id) => (
            <li key={id}>
              <button type="button" onClick={() => onSelect(id)} className={TEXT_LINK}>
                {nameOf(id)}
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  return (
    <div className="grid gap-5 md:grid-cols-[13rem_minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <h3 className="font-semibold text-white [overflow-wrap:anywhere]">{box.name}</h3>
        <p className="mt-0.5 text-xs text-slate-400">
          {box.unit === 'service' ? box.files[0] : `${layer.title}, ${plural(box.count, box.unit)}${box.lines > 0 ? `, ${plural(box.lines, 'line')}` : ''}`}
        </p>
        {box.folder && <FilePath className="mt-1 block text-slate-400">{box.folder}</FilePath>}
        <button type="button" onClick={() => onSelect(null)} className="mt-3 rounded text-xs text-slate-300 underline-offset-4 outline-none hover:text-white hover:underline focus-visible:ring-2 focus-visible:ring-cyber-cyan">
          Close
        </button>
      </div>
      <div className="space-y-3">
        {list('Needs', needs)}
        {list('Needed by', neededBy)}
      </div>
      {box.unit !== 'service' && box.files.length > 0 && (
        <div className="min-w-0">
          <h4 className="text-xs text-slate-400">Inside</h4>
          <ul className="mt-1.5 max-h-40 space-y-1 overflow-y-auto">
            {box.files.map((file) => (
              <li key={file}>
                {box.unit === 'file' ? (
                  <Link to={simulatorLink(file)} title="Open in the change simulator" className="rounded outline-none hover:underline focus-visible:ring-2 focus-visible:ring-cyber-cyan">
                    <FilePath className="text-slate-200">{file}</FilePath>
                  </Link>
                ) : (
                  <span className="text-xs text-slate-200">{file}</span>
                )}
              </li>
            ))}
            {box.count > box.files.length && <li className="text-xs text-slate-400">and {box.count - box.files.length} more</li>}
          </ul>
        </div>
      )}
    </div>
  );
};
