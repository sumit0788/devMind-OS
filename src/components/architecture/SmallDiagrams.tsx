import React, { useMemo, useState } from 'react';
import { Folder, Lock, Radio } from 'lucide-react';
import type { Architecture, DataTable, FeatureMap } from '../../types/overview';
import { plural } from '../../utils/format';
import { AccessNote, FilePath, Panel, PanelTitle, TEXT_LINK } from '../overview/shared';
import { Connectors, type Connection } from './Connectors';

const fileName = (file: string) => file.split('/').pop();

/** Linked models next to each other. */
function nearby(tables: DataTable[]): DataTable[] {
  const byName = new Map(tables.map((table) => [table.name, table]));
  const linked = (table: DataTable) => [...table.links.map((link) => byName.get(link.to)!), ...tables.filter((other) => other.links.some((link) => link.to === table.name))].filter(Boolean);
  const order = new Set<DataTable>();
  const visit = (table: DataTable) => {
    if (order.has(table)) return;
    order.add(table);
    linked(table).forEach(visit);
  };
  [...tables].sort((a, b) => linked(b).length - linked(a).length).forEach(visit);
  return [...order];
}

export const DataDiagram: React.FC<{ tables: DataTable[] }> = ({ tables }) => {
  const [hovered, setHovered] = useState<string | null>(null);
  const ordered = useMemo(() => nearby(tables), [tables]);
  const links = useMemo((): Connection[] => {
    const seen = new Set<string>();
    return tables.flatMap((table) =>
      table.links.flatMap(({ to, many }) => {
        // Written down on both sides, but one relation. The arrow goes to the single one.
        const [from, target] = many ? [to, table.name] : [table.name, to];
        const key = [from, target].sort().join();
        if (from === target || seen.has(key)) return [];
        seen.add(key);
        return [{ from, to: target, width: 1.5, color: '#2f9fd3' }];
      })
    );
  }, [tables]);
  const highlighted = useMemo(() => (hovered ? links.filter((link) => link.from === hovered || link.to === hovered) : undefined), [links, hovered]);
  return (
    <Panel>
      <PanelTitle title="Data" note={`${plural(tables.length, 'data model')} and how they belong together. An arrow goes from a model to the one it belongs to.`} />
      <div data-diagram className="relative mt-5 flex flex-wrap items-start gap-x-12 gap-y-14 pb-4">
        <Connectors links={links} highlighted={highlighted} />
        {ordered.map((table) => (
          <div
            key={table.name}
            data-box={table.name}
            title={`${table.file}:${table.line}`}
            onMouseEnter={() => setHovered(table.name)}
            onMouseLeave={() => setHovered(null)}
            className="relative z-10 w-full rounded-xl border border-white/20 bg-void-850 sm:w-52"
          >
            <h3 className="border-b border-white/10 px-3.5 py-2 text-sm font-medium text-white [overflow-wrap:anywhere]">{table.name}</h3>
            <dl className="space-y-1 px-3.5 py-2.5 text-xs">
              {table.fields.slice(0, 7).map((field) => (
                <div key={field.name} className="flex justify-between gap-3">
                  <dt className="min-w-0 text-slate-200 [overflow-wrap:anywhere]">{field.name}</dt>
                  <dd className="shrink-0 text-slate-500">{field.type}</dd>
                </div>
              ))}
              {table.fields.length === 0 && <p className="text-slate-500">Its fields could not be read</p>}
              {table.fields.length + table.moreFields > 7 && <p className="text-slate-500">and {table.fields.length + table.moreFields - 7} more</p>}
            </dl>
          </div>
        ))}
      </div>
    </Panel>
  );
};

/** Shows the start of a long list. */
function useMore<T>(items: T[], first: number): { visible: T[]; more: React.ReactNode } {
  const [showAll, setShowAll] = useState(false);
  return {
    visible: showAll ? items : items.slice(0, first),
    more: items.length > first && (
      <button type="button" onClick={() => setShowAll((shown) => !shown)} className={`${TEXT_LINK} mt-4 text-xs`}>
        {showAll ? 'Show fewer' : `Show ${items.length - first} more`}
      </button>
    ),
  };
}

export const ScreensDiagram: React.FC<{ screens: Architecture['screens'] }> = ({ screens }) => {
  const { visible, more } = useMore(screens, 10);
  return (
    <Panel>
      <PanelTitle title="Screens" note="The address, the component it shows, and the requests that component leads to." />
      <ul className="mt-4 space-y-3">
        {visible.map((screen) => (
          <li key={screen.path} className="text-sm">
            <div className="flex items-center gap-2">
              <FilePath className="rounded-md bg-white/10 px-2 py-0.5 text-[12px] text-white">{screen.path}</FilePath>
              <span className="h-px w-5 shrink-0 bg-white/25" aria-hidden="true" />
              <span className="min-w-0 text-slate-200 [overflow-wrap:anywhere]" title={screen.file}>
                {screen.component}
              </span>
              {screen.guard && (
                <span title={`Only through ${screen.guard}`}>
                  <Lock className="h-3.5 w-3.5 text-emerald-400" aria-label={`Only through ${screen.guard}`} />
                </span>
              )}
            </div>
            {screen.requests.length > 0 && (
              <ul className="ml-4 mt-1.5 space-y-1 border-l border-white/15 pl-4">
                {screen.requests.slice(0, 5).map((request) => (
                  <li key={request}>
                    <FilePath className="text-slate-400">{request}</FilePath>
                  </li>
                ))}
                {screen.requests.length > 5 && <li className="text-xs text-slate-500">and {screen.requests.length - 5} more</li>}
              </ul>
            )}
          </li>
        ))}
      </ul>
      {more}
    </Panel>
  );
};

export const ApiDiagram: React.FC<{ map: FeatureMap }> = ({ map }) => {
  const { visible, more } = useMore(map.features, 6);
  return (
    <Panel>
      <PanelTitle title="API" note="Every endpoint by area. The sign shows if somebody has to be signed in." />
      <ul className="mt-4 space-y-4">
        {visible.map((feature) => (
          <li key={feature.id}>
            <h3 className="text-sm font-medium text-white">{feature.name}</h3>
            <ul className="ml-1.5 mt-1.5 space-y-1.5 border-l border-white/15 pl-4">
              {feature.uses.map((use) => (
                <li key={`${use.method}${use.path}${use.line}`} className="flex items-center gap-2">
                  {use.access && <AccessNote access={use.access} by={use.by} short />}
                  <span className="w-12 shrink-0 text-[11px] font-medium text-slate-400">{use.method}</span>
                  <FilePath className="min-w-0 text-slate-200">{use.path}</FilePath>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {more}
      <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 border-t border-white/10 pt-4 text-xs">
        {(['checked', 'inside', 'public', 'open'] as const)
          .filter((access) => map.features.some((feature) => feature.uses.some((use) => use.access === access)))
          .map((access) => (
            <li key={access}>
              <AccessNote access={access} />
            </li>
          ))}
      </ul>
    </Panel>
  );
};

export const MessagesDiagram: React.FC<{ messages: Architecture['messages'] }> = ({ messages }) => {
  const { visible, more } = useMore(messages, 6);
  return (
    <Panel>
      <PanelTitle title="Live messages" note="Sent while the app is open, without a request." />
      <ul className="mt-4 space-y-3">
        {visible.map((message) => (
          <li key={message.name} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 text-xs">
            <FilePath className="text-right text-slate-300">{message.senders.map(fileName).join(', ')}</FilePath>
            <span className="flex max-w-[13rem] items-center gap-1.5 rounded-full border border-cyber-cyan/40 px-2.5 py-1 text-slate-100">
              <Radio className="h-3 w-3 shrink-0 text-cyber-cyan" aria-hidden="true" />
              <span className="min-w-0 [overflow-wrap:anywhere]">{message.name}</span>
            </span>
            <FilePath className="text-slate-300">{message.listeners.map(fileName).join(', ')}</FilePath>
          </li>
        ))}
      </ul>
      {more}
    </Panel>
  );
};

export const SettingsList: React.FC<{ settings: Architecture['settings'] }> = ({ settings }) => {
  const { visible, more } = useMore(settings, 10);
  return (
    <Panel>
      <PanelTitle title="Settings it needs" note="Environment variables the code reads, and where. Only the names are shown." />
      <dl className="mt-4 space-y-2.5">
        {visible.map((setting) => (
          <div key={setting.name} className="grid gap-x-4 sm:grid-cols-2">
            <dt>
              <FilePath className="text-slate-100">{setting.name}</FilePath>
            </dt>
            <dd>
              <FilePath className="text-slate-400">{setting.files.map(fileName).join(', ')}</FilePath>
            </dd>
          </div>
        ))}
      </dl>
      {more}
    </Panel>
  );
};

export const FolderTree: React.FC<{ folders: Architecture['folders'] }> = ({ folders }) => {
  const { visible, more } = useMore(folders, 14);
  const most = Math.max(...folders.map((folder) => folder.lines), 1);
  return (
    <Panel>
      <PanelTitle title="Folders" note="Where the code lives. The bar shows how many lines are inside." />
      <ul className="mt-4 space-y-1.5 text-xs">
        {visible.map((folder) => {
          const depth = folder.path.split('/').length - 1;
          return (
            <li key={folder.path} className="grid grid-cols-[minmax(0,1fr)_5rem_4rem] items-center gap-3">
              <span className="flex min-w-0 items-center gap-1.5 text-slate-200" style={{ paddingLeft: depth * 18 }}>
                <Folder className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                <span className="truncate">{fileName(folder.path)}</span>
              </span>
              <span className="h-2" aria-hidden="true">
                <span className="block h-full rounded-r bg-[#2888bd]" style={{ width: `${Math.max(2, (folder.lines / most) * 100)}%` }} />
              </span>
              <span className="text-right tabular-nums text-slate-400">{plural(folder.files, 'file')}</span>
            </li>
          );
        })}
      </ul>
      {more}
    </Panel>
  );
};
