import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { clsx } from 'clsx';
import { Network } from 'lucide-react';
import { FUNCTION_KINDS, kindLabel, itemRisk } from '../../types/changeImpact';
import type { ChangeImpactAnalysis, ChangedEntity, ImpactItem, ItemRisk } from '../../types/changeImpact';
import { Card } from '../ui/Card';
import { CodeText } from './CodeText';
import { DependencyPath } from './DependencyPath';
import { SourceInspector } from './SourceInspector';
import type { SourceView } from './SourceInspector';

type TypeFilter = 'ALL' | 'FILES' | 'FUNCTIONS' | 'APIS' | 'TESTS';
type RiskFilter = 'ANY' | ItemRisk;

const TYPE_FILTERS: TypeFilter[] = ['ALL', 'FILES', 'FUNCTIONS', 'APIS', 'TESTS'];
const RISK_FILTERS: RiskFilter[] = ['ANY', 'HIGH', 'MEDIUM', 'LOW'];
const RISK_ORDER: Record<ItemRisk, number> = { LOW: 0, MEDIUM: 1, HIGH: 2 };

const MAX_NODES = 120;
const NODE = { width: 184, height: 44, gapX: 52, gapY: 14, padding: 16 };

const ROLE_STYLE = {
  CHANGED: { stroke: '#F59E0B', fill: 'rgba(245,158,11,0.18)', label: 'Changed' },
  DIRECT: { stroke: '#F43F5E', fill: 'rgba(244,63,94,0.12)', label: 'Direct impact' },
  INDIRECT: { stroke: '#818CF8', fill: 'rgba(129,140,248,0.10)', label: 'Indirect impact' },
} as const;

type Role = keyof typeof ROLE_STYLE;

interface GraphNode {
  id: string;
  label: string;
  fullName: string;
  detail: string;
  role: Role;
  depth: number;
  matches: boolean;
  /** Entity selected when the node is clicked. */
  entityId: string;
  risk?: ItemRisk;
}

interface PlacedNode extends GraphNode {
  x: number;
  y: number;
}

interface ImpactGraphProps {
  analysis: ChangeImpactAnalysis;
  selectedId: string | null;
  onSelect: (entityId: string) => void;
  /** The edited file, needed to show code that is not on disk yet. */
  editedSource?: { filePath: string; text: string };
}

const fileName = (file: string) => file.split('/').pop() || file;
const clip = (text: string, length: number) => (text.length > length ? `${text.slice(0, length - 1)}…` : text);
/** `POST /api/v1/twin/simulate` -> `POST …/twin/simulate`: the end of a path tells routes apart. */
const clipRoute = (method: string, path: string, length: number) => {
  const room = length - method.length - 1;
  return `${method} ${path.length > room ? `…${path.slice(1 - room)}` : path}`;
};

export const ImpactGraph: React.FC<ImpactGraphProps> = ({ analysis, selectedId, onSelect, editedSource }) => {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('ANY');
  const markerId = useId();
  const viewport = useRef<HTMLDivElement>(null);

  const items = useMemo(() => new Map([...analysis.direct, ...analysis.indirect].map((item) => [item.entityId, item])), [analysis]);
  const changed = useMemo(() => new Map(analysis.changedEntities.map((entity) => [entity.entityId, entity])), [analysis]);

  const graph = useMemo(() => buildView(analysis, items, changed, typeFilter, riskFilter), [analysis, items, changed, typeFilter, riskFilter]);
  const placed = useMemo(() => layout(graph.nodes, graph.edges), [graph]);

  const selectedItem = selectedId ? items.get(selectedId) : undefined;
  const selectedChange = selectedId ? changed.get(selectedId) : undefined;
  const nodeIdOf = (entityId: string, file: string) => (typeFilter === 'FILES' ? file : entityId);
  const pathIds = selectedItem
    ? selectedItem.path.map((step) => nodeIdOf(step.entityId, step.file))
    : selectedChange
      ? [nodeIdOf(selectedChange.entityId, selectedChange.file)]
      : [];
  const onPath = new Set(pathIds);
  const pathEdges = new Set(pathIds.slice(1).map((id, index) => `${pathIds[index]}|${id}`));

  const selectedNode = placed.find((node) => node.id === pathIds[0]);
  const [selectedX, selectedY] = [selectedNode?.x, selectedNode?.y];
  useEffect(() => {
    const view = viewport.current;
    if (!view || selectedX === undefined || selectedY === undefined) return;
    const isVisible =
      selectedX >= view.scrollLeft && selectedX + NODE.width <= view.scrollLeft + view.clientWidth && selectedY >= view.scrollTop && selectedY + NODE.height <= view.scrollTop + view.clientHeight;
    if (!isVisible) view.scrollTo({ left: selectedX - (view.clientWidth - NODE.width) / 2, top: selectedY - (view.clientHeight - NODE.height) / 2, behavior: 'smooth' });
  }, [selectedX, selectedY]);

  const width = Math.max(...placed.map((node) => node.x + NODE.width), 0) + NODE.padding;
  const height = Math.max(...placed.map((node) => node.y + NODE.height), 0) + NODE.padding;
  const positions = new Map(placed.map((node) => [node.id, node]));

  const selectedFile = selectedItem?.file || selectedChange?.file;
  const siblings = selectedFile
    ? [...analysis.changedEntities, ...items.values()].filter((entity) => entity.file === selectedFile && entity.entityId !== selectedId)
    : [];

  return (
    <Card interactive={false} className="!p-0 bg-void-900 border border-cyber-cyan/30 shadow-xl font-mono text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 border-b border-white/10">
        <h3 className="text-white font-bold uppercase tracking-wide flex items-center gap-2">
          <Network className="w-4 h-4 text-cyber-cyan" /> IMPACT GRAPH
        </h3>
        <div className="flex flex-wrap items-center gap-4">
          <FilterGroup label="Show" options={TYPE_FILTERS} value={typeFilter} onChange={setTypeFilter} />
          <FilterGroup label="Risk" options={RISK_FILTERS} value={riskFilter} onChange={setRiskFilter} />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div className="min-w-0 border-b lg:border-b-0 lg:border-r border-white/10">
          <div className="flex flex-wrap gap-x-5 gap-y-1 px-4 pt-3 text-[11px] text-slate-400">
            {(Object.keys(ROLE_STYLE) as Role[]).map((role) => (
              <span key={role} className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded border" style={{ borderColor: ROLE_STYLE[role].stroke, background: ROLE_STYLE[role].fill }} />
                {ROLE_STYLE[role].label}
              </span>
            ))}
            <span className="font-sans">Arrows follow the impact from the change to its dependents.</span>
          </div>

          {placed.length === 0 ? (
            <p className="p-8 text-center text-slate-400 font-sans">
              {items.size === 0 ? 'Nothing in the repository was found to depend on this change.' : 'No affected code matches these filters.'}
            </p>
          ) : (
            <div ref={viewport} className="overflow-auto max-h-[36rem]">
              <svg width={width} height={height} role="group" aria-label="Impact graph">
                <defs>
                  {['idle', 'active'].map((state) => (
                    <marker key={state} id={`${markerId}-${state}`} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
                      <path d="M0,0 L8,4 L0,8 z" fill={state === 'active' ? '#38BDF8' : '#475569'} />
                    </marker>
                  ))}
                </defs>
                {graph.edges.map((edge) => {
                  const dependent = positions.get(edge.from);
                  const dependency = positions.get(edge.to);
                  if (!dependent || !dependency) return null;
                  const active = pathEdges.has(`${edge.from}|${edge.to}`);
                  return (
                    <path
                      key={`${edge.from}|${edge.to}`}
                      d={edgePath(dependency, dependent)}
                      fill="none"
                      stroke={active ? '#38BDF8' : '#475569'}
                      strokeWidth={active ? 2.5 : 1}
                      strokeDasharray={edge.confidence === 'high' ? undefined : '4 4'}
                      opacity={active || onPath.size === 0 ? 1 : 0.4}
                      markerEnd={`url(#${markerId}-${active ? 'active' : 'idle'})`}
                    >
                      <title>{edge.title}</title>
                    </path>
                  );
                })}
                {placed.map((node) => {
                  const style = ROLE_STYLE[node.role];
                  const isSelected = pathIds[0] === node.id;
                  const highlighted = onPath.has(node.id);
                  return (
                    <g
                      key={node.id}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSelected}
                      aria-label={`${node.fullName}, ${node.detail}, ${style.label}`}
                      transform={`translate(${node.x},${node.y})`}
                      opacity={highlighted || (node.matches && onPath.size === 0) ? 1 : node.matches ? 0.75 : 0.45}
                      className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-white"
                      onClick={() => onSelect(node.entityId)}
                      onKeyDown={(event) => {
                        if (event.key !== 'Enter' && event.key !== ' ') return;
                        event.preventDefault();
                        onSelect(node.entityId);
                      }}
                    >
                      <title>{`${node.fullName}\n${node.detail}`}</title>
                      <rect width={NODE.width} height={NODE.height} rx={10} fill="#07090E" />
                      <rect
                        width={NODE.width}
                        height={NODE.height}
                        rx={10}
                        fill={style.fill}
                        stroke={isSelected ? '#38BDF8' : style.stroke}
                        strokeWidth={isSelected || node.role === 'CHANGED' ? 2.5 : highlighted ? 2 : 1}
                      />
                      <text x={12} y={19} fill="#F1F5F9" fontSize={11} fontWeight={700}>
                        {clip(node.label, 24)}
                      </text>
                      <text x={12} y={34} fill="#94A3B8" fontSize={10}>
                        {clip(node.detail, 27)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
          <p className="px-4 pb-3 pt-2 text-[11px] text-slate-500 font-sans">
            {graph.hidden > 0 && `Showing the ${MAX_NODES} closest of ${graph.hidden + MAX_NODES} nodes; the lists below are complete. `}
            Dashed arrows are links the engine is less sure about. With a filter, faded nodes are kept to show how a match is reached.
          </p>
        </div>

        <div className="min-w-0">
          {selectedItem || selectedChange ? (
            <div className="divide-y divide-white/10">
              <div className="p-4 space-y-2">
                <div className="text-sm font-bold text-white break-words">{(selectedItem || selectedChange)!.qualifiedName}</div>
                <div className="text-[11px] text-slate-400">
                  {kindLabel((selectedItem || selectedChange)!.kind)} · {selectedItem ? `${selectedItem.impact.toLowerCase()} impact, depth ${selectedItem.depth}` : 'changed code'}
                </div>
                {selectedItem ? (
                  <DependencyPath item={selectedItem} />
                ) : (
                  <ul className="text-slate-300 font-sans space-y-1">
                    {selectedChange!.details.map((detail) => (
                      <li key={detail}><CodeText text={detail} /></li>
                    ))}
                  </ul>
                )}
              </div>
              <SourceInspector view={sourceViewOf(analysis, selectedItem, selectedChange, editedSource)} />
              {siblings.length > 0 && (
                <div className="p-4 space-y-2">
                  <div className="text-[11px] text-slate-400">Also in {fileName(selectedFile!)}</div>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                    {siblings.map((entity) => (
                      <button
                        key={entity.entityId}
                        onClick={() => onSelect(entity.entityId)}
                        className="px-2 py-1 rounded-lg bg-void-950 border border-white/10 text-slate-300 hover:border-cyber-cyan/50 hover:text-white break-all text-left"
                      >
                        {entity.qualifiedName}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="p-6 text-slate-400 font-sans">Select a node to read its source and see why it is affected.</p>
          )}
        </div>
      </div>
    </Card>
  );
};

function FilterGroup<T extends string>({ label, options, value, onChange }: { label: string; options: T[]; value: T; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      <span className="text-[11px] text-slate-500 mr-1">{label}</span>
      {options.map((option) => (
        <button
          key={option}
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={clsx(
            'px-2.5 py-1 rounded-lg border text-[11px]',
            option === value ? 'bg-cyber-cyan/15 border-cyber-cyan text-white' : 'border-white/10 text-slate-400 hover:text-white'
          )}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

interface ViewEdge {
  from: string;
  to: string;
  title: string;
  confidence: string;
}

/** Nodes that pass the filters, plus the ones their dependency paths run through. */
function buildView(
  analysis: ChangeImpactAnalysis,
  items: Map<string, ImpactItem>,
  changed: Map<string, ChangedEntity>,
  typeFilter: TypeFilter,
  riskFilter: RiskFilter
): { nodes: GraphNode[]; edges: ViewEdge[]; hidden: number } {
  const byFile = typeFilter === 'FILES';
  const nodes = new Map<string, GraphNode>();
  const matchesType = (item: ImpactItem) =>
    typeFilter === 'ALL' ||
    byFile ||
    (typeFilter === 'APIS' && item.kind === 'route') ||
    (typeFilter === 'TESTS' && item.isTest) ||
    (typeFilter === 'FUNCTIONS' && FUNCTION_KINDS.has(item.kind) && !item.isTest);

  const add = (node: GraphNode) => {
    const existing = nodes.get(node.id);
    if (!existing) {
      nodes.set(node.id, node);
      return;
    }
    existing.matches ||= node.matches;
    if (node.depth < existing.depth) Object.assign(existing, { depth: node.depth, role: node.role, entityId: node.entityId });
    if (node.risk && (!existing.risk || RISK_ORDER[node.risk] > RISK_ORDER[existing.risk])) existing.risk = node.risk;
  };

  const addEntity = (id: string, fallback: { name: string; file: string; line: number }, matches: boolean, depth = 0) => {
    const item = items.get(id);
    const file = item?.file || fallback.file;
    const route = item?.kind === 'route' && item.httpMethod ? { method: item.httpMethod, path: item.routePaths?.[0] || item.name.split(' ')[1] } : undefined;
    add({
      id: byFile ? file : id,
      label: byFile ? fileName(file) : route ? clipRoute(route.method, route.path, 24) : item?.name || changed.get(id)?.name || fallback.name,
      fullName: byFile ? file : route ? `${route.method} ${route.path}` : fallback.name,
      detail: byFile ? file.split('/').slice(0, -1).join('/') || '.' : `${fileName(file)}:${item?.line || fallback.line}`,
      // A file on the way is no item of its own when the code in it is listed.
      role: item?.impact || (depth === 0 ? 'CHANGED' : depth === 1 ? 'DIRECT' : 'INDIRECT'),
      depth: item?.depth || depth,
      entityId: id,
      matches,
      risk: item && itemRisk(item),
    });
  };

  for (const item of items.values()) {
    if (!matchesType(item) || (riskFilter !== 'ANY' && itemRisk(item) !== riskFilter)) continue;
    item.path.forEach((step, index) => addEntity(step.entityId, step, index === 0, item.depth - index));
  }
  // Changed code without dependents only matters when there is little else to draw.
  if (nodes.size === 0 && items.size === 0) {
    for (const entity of Array.from(changed.values()).slice(0, 20)) addEntity(entity.entityId, { name: entity.qualifiedName, file: entity.file, line: entity.line }, true);
  }

  const ordered = Array.from(nodes.values()).sort((a, b) => a.depth - b.depth);
  const kept = ordered.slice(0, MAX_NODES);
  const visible = new Set(kept.map((node) => node.id));

  const files = new Map<string, string>();
  for (const item of items.values()) for (const step of item.path) files.set(step.entityId, step.file);
  const edges = new Map<string, ViewEdge>();
  for (const edge of analysis.graph.edges) {
    const from = byFile ? files.get(edge.from) : edge.from;
    const to = byFile ? files.get(edge.to) : edge.to;
    if (!from || !to || from === to || !visible.has(from) || !visible.has(to)) continue;
    const key = `${from}|${to}`;
    const title = `${edge.description} (${edge.file}:${edge.line})`;
    const existing = edges.get(key);
    if (!existing) edges.set(key, { from, to, title, confidence: edge.confidence });
    else if (edge.confidence === 'high') existing.confidence = 'high';
  }
  return { nodes: kept, edges: Array.from(edges.values()), hidden: ordered.length - kept.length };
}

/** One column per dependency depth; inside a column, nodes sit close to what they depend on. */
function layout(nodes: GraphNode[], edges: ViewEdge[]): PlacedNode[] {
  const placed = new Map<string, PlacedNode>();
  const depths = Array.from(new Set(nodes.map((node) => node.depth))).sort((a, b) => a - b);
  const tallest = Math.max(...depths.map((depth) => nodes.filter((node) => node.depth === depth).length), 0);
  const rowHeight = NODE.height + NODE.gapY;

  const dependencies = new Map<string, string[]>();
  for (const edge of edges) dependencies.set(edge.from, [...(dependencies.get(edge.from) || []), edge.to]);
  const anchor = (node: GraphNode) => {
    const rows = (dependencies.get(node.id) || []).map((id) => placed.get(id)?.y).filter((y): y is number => y !== undefined);
    return rows.length > 0 ? rows.reduce((sum, y) => sum + y, 0) / rows.length : 0;
  };

  depths.forEach((depth, column) => {
    const members = nodes
      .filter((node) => node.depth === depth)
      .map((node) => ({ node, position: anchor(node) }))
      .sort((a, b) => a.position - b.position || a.node.id.localeCompare(b.node.id));
    const offset = ((tallest - members.length) * rowHeight) / 2;
    // A column that is much shorter than the tallest one stays near the top, where the reader starts.
    const top = NODE.padding + Math.min(offset, rowHeight * 3);
    members.forEach(({ node }, row) => {
      placed.set(node.id, { ...node, x: NODE.padding + column * (NODE.width + NODE.gapX), y: top + row * rowHeight });
    });
  });
  return Array.from(placed.values());
}

function edgePath(from: PlacedNode, to: PlacedNode): string {
  const startY = from.y + NODE.height / 2;
  const endY = to.y + NODE.height / 2;
  if (to.x > from.x) {
    const startX = from.x + NODE.width;
    const middle = (startX + to.x) / 2;
    return `M${startX},${startY} C${middle},${startY} ${middle},${endY} ${to.x},${endY}`;
  }
  // Same column or backwards: leave and enter on the right-hand side.
  const startX = from.x + NODE.width;
  const endX = to.x + NODE.width;
  const bend = Math.max(startX, endX) + NODE.gapX / 2;
  return `M${startX},${startY} C${bend},${startY} ${bend},${endY} ${endX},${endY}`;
}

function sourceViewOf(
  analysis: ChangeImpactAnalysis,
  item: ImpactItem | undefined,
  change: ChangedEntity | undefined,
  edited: ImpactGraphProps['editedSource']
): SourceView {
  const entity = (item || change)!;
  const isNew = change?.change === 'added';
  const status = analysis.changedFiles.find((file) => file.path === entity.file)?.status;
  const link = item?.path[0].via;
  const marked = item
    ? link && link.file === item.file
      ? [link.line]
      : []
    : change!.lines.map((line) => (isNew ? line.newLine : line.oldLine)).filter((line): line is number => line !== undefined);
  return {
    file: entity.file,
    from: entity.line,
    to: entity.endLine,
    marked,
    text: isNew && edited?.filePath === entity.file ? edited.text : undefined,
    committed: analysis.mode === 'git' && status !== undefined && status !== 'added' && !isNew,
  };
}
