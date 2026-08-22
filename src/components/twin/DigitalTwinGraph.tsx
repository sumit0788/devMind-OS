import React, { useState, useMemo } from 'react';
import { Search, Zap, Eye } from 'lucide-react';

export interface TwinNode {
  id: string;
  label: string;
  path: string;
  category: 'file' | 'folder' | 'function' | 'class' | 'api' | 'service' | 'db_table' | 'dependency' | 'test';
  size: number;
  linesOfCode: number;
  complexity: number;
  functionsCount: number;
  classesCount: number;
  dependenciesCount: number;
  dependentsCount: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  functions: string[];
  classes: string[];
  dependencies: string[];
  dependents: string[];
}

export interface TwinEdge {
  id: string;
  source: string;
  target: string;
  type: 'IMPORTS' | 'EXPORTS' | 'CALLS' | 'DEPENDS_ON' | 'ROUTES_TO' | 'USES' | 'EXTENDS' | 'IMPLEMENTS';
}

interface DigitalTwinGraphProps {
  nodes: TwinNode[];
  edges: TwinEdge[];
  selectedNodeId: string | null;
  impactedDirectIds?: string[];
  impactedIndirectIds?: string[];
  onSelectNode: (node: TwinNode) => void;
}

export const DigitalTwinGraph: React.FC<DigitalTwinGraphProps> = ({
  nodes,
  edges,
  selectedNodeId,
  impactedDirectIds = [],
  impactedIndirectIds = [],
  onSelectNode,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [impactOnlyView, setImpactOnlyView] = useState<boolean>(true);

  const directSet = useMemo(() => new Set(impactedDirectIds), [impactedDirectIds]);
  const indirectSet = useMemo(() => new Set(impactedIndirectIds), [impactedIndirectIds]);

  const targetNodeId = selectedNodeId || (nodes.length > 0 ? nodes[0].id : null);
  const hasImpactedNodes = impactedDirectIds.length > 0 || impactedIndirectIds.length > 0;

  // Filter & progressive node selection logic
  const visibleNodes = useMemo(() => {
    return nodes.filter((n) => {
      // 1. Search Filter
      const matchesSearch =
        !searchTerm ||
        n.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
        n.path.toLowerCase().includes(searchTerm.toLowerCase());

      if (!matchesSearch) return false;

      // 2. Impact Only Filter
      if (impactOnlyView && hasImpactedNodes) {
        const isTarget = n.id === targetNodeId;
        const isDirect = directSet.has(n.id);
        const isIndirect = indirectSet.has(n.id);
        if (!isTarget && !isDirect && !isIndirect) return false;
      }

      // 3. Category Filter
      if (categoryFilter === 'api') return n.category === 'api' || n.path.includes('controller') || n.path.includes('route');
      if (categoryFilter === 'service') return n.category === 'service' || n.path.includes('service');
      if (categoryFilter === 'db_table') return n.category === 'db_table' || n.path.includes('model') || n.path.includes('prisma');
      if (categoryFilter === 'test') return n.category === 'test' || n.path.includes('test') || n.path.includes('spec');
      if (categoryFilter === 'impacted') return directSet.has(n.id) || indirectSet.has(n.id) || n.id === targetNodeId;

      return true;
    });
  }, [nodes, searchTerm, categoryFilter, impactOnlyView, hasImpactedNodes, targetNodeId, directSet, indirectSet]);

  // Cap initial rendering to top 25 focal nodes for large 1,000-file repositories to avoid SVG hairballs
  const displayNodes = useMemo(() => {
    if (visibleNodes.length <= 25 || impactOnlyView) return visibleNodes;
    // Always include target and impacted nodes first
    const priority = visibleNodes.filter((n) => n.id === targetNodeId || directSet.has(n.id) || indirectSet.has(n.id));
    const remainder = visibleNodes.filter((n) => !priority.includes(n));
    return [...priority, ...remainder.slice(0, 25 - priority.length)];
  }, [visibleNodes, impactOnlyView, targetNodeId, directSet, indirectSet]);

  // Layout node coordinates in a circular lattice centered on the target
  const nodePositions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const total = displayNodes.length;
    if (total === 0) return map;

    const width = 850;
    const height = 500;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) * 0.38;

    displayNodes.forEach((node, idx) => {
      if (node.id === targetNodeId) {
        map.set(node.id, { x: centerX, y: centerY });
      } else {
        const angle = (idx / total) * 2 * Math.PI - Math.PI / 2;
        const x = centerX + radius * Math.cos(angle);
        const y = centerY + radius * Math.sin(angle);
        map.set(node.id, { x, y });
      }
    });

    return map;
  }, [displayNodes, targetNodeId]);

  const affectedCount = directSet.size + indirectSet.size + (targetNodeId ? 1 : 0);

  return (
    <div className="space-y-4 font-sans select-none">
      {/* 1. VISIBLE SUMMARY BANNER & LEGEND */}
      <div className="p-4 rounded-2xl bg-void-950 border border-cyber-cyan/30 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 font-mono text-xs shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-cyber-cyan/15 text-cyber-cyan border border-cyber-cyan/30">
            <Zap className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <div className="font-extrabold text-white text-sm">PROGRESSIVE AST GRAPH ENGINE</div>
            <div className="text-slate-300 font-sans text-xs">
              Showing <strong className="text-cyber-cyan font-mono">{displayNodes.length}</strong> of {nodes.length} nodes •{' '}
              <strong className="text-rose-400 font-mono">{affectedCount} impacted</strong>.
            </div>
          </div>
        </div>

        {/* Impact Only Toggle */}
        <div className="flex items-center gap-2">
          {hasImpactedNodes && (
            <button
              onClick={() => setImpactOnlyView(!impactOnlyView)}
              className={`px-3 py-1.5 rounded-lg border font-mono text-xs font-bold transition-all flex items-center gap-1.5 ${
                impactOnlyView
                  ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 shadow-neon-glow'
                  : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{impactOnlyView ? 'IMPACT ONLY' : '[ SHOW FULL GRAPH ]'}</span>
            </button>
          )}

          {/* Legend Badges */}
          <div className="flex items-center gap-1.5 font-mono text-[10px]">
            <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
              TARGET
            </span>
            <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 font-bold">
              DIRECT
            </span>
            <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40 font-bold">
              INDIRECT
            </span>
          </div>
        </div>
      </div>

      {/* 2. FILTER TOOLBAR & CATEGORIES */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-3 bg-void-950/80 p-3 rounded-xl border border-white/10 font-mono text-xs">
        {/* Category Filters */}
        <div className="flex items-center gap-1 overflow-x-auto w-full md:w-auto">
          {[
            { id: 'all', label: 'All' },
            { id: 'api', label: 'API' },
            { id: 'service', label: 'Services' },
            { id: 'db_table', label: 'Database' },
            { id: 'test', label: 'Tests' },
            { id: 'impacted', label: 'Impacted' },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setCategoryFilter(cat.id)}
              className={`px-2.5 py-1 rounded-lg transition-all font-semibold text-[11px] whitespace-nowrap ${
                categoryFilter === cat.id
                  ? 'bg-cyber-cyan text-void-950 font-bold shadow-neon-glow'
                  : 'text-slate-400 hover:text-white bg-white/5'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Live Search Input */}
        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search symbol, file, route..."
            className="w-full bg-void-900 border border-white/15 text-white rounded-lg text-xs pl-8 pr-3 py-1.5 outline-none focus:border-cyber-cyan"
          />
        </div>
      </div>

      {/* 3. SVG GRAPH CANVAS */}
      <div className="relative w-full h-[500px] bg-void-950 border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
        <svg className="w-full h-full">
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#38bdf8" />
            </marker>
          </defs>

          {/* Render Connections */}
          {edges.map((edge) => {
            const sourcePos = nodePositions.get(edge.source);
            const targetPos = nodePositions.get(edge.target);
            if (!sourcePos || !targetPos) return null;

            const isImpacted = directSet.has(edge.source) || directSet.has(edge.target);
            return (
              <line
                key={edge.id}
                x1={sourcePos.x}
                y1={sourcePos.y}
                x2={targetPos.x}
                y2={targetPos.y}
                stroke={isImpacted ? '#f43f5e' : '#334155'}
                strokeWidth={isImpacted ? 2 : 1}
                strokeDasharray={isImpacted ? '4' : undefined}
                markerEnd="url(#arrow)"
                className="transition-all"
              />
            );
          })}

          {/* Render Nodes */}
          {displayNodes.map((node) => {
            const pos = nodePositions.get(node.id);
            if (!pos) return null;

            const isTarget = node.id === targetNodeId;
            const isDirect = directSet.has(node.id);
            const isIndirect = indirectSet.has(node.id);

            let nodeColor = '#38bdf8'; // Default cyan
            if (isTarget) nodeColor = '#f59e0b'; // Amber
            else if (isDirect) nodeColor = '#f43f5e'; // Rose
            else if (isIndirect) nodeColor = '#c084fc'; // Purple

            return (
              <g
                key={node.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                onClick={() => onSelectNode(node)}
                className="cursor-pointer group"
              >
                {/* Node Ring */}
                <circle
                  r={isTarget ? 18 : 12}
                  fill="#090d16"
                  stroke={nodeColor}
                  strokeWidth={isTarget ? 3 : 2}
                  className="transition-all duration-300 group-hover:scale-125"
                />
                <circle r={isTarget ? 6 : 4} fill={nodeColor} />

                {/* Node Label */}
                <text
                  y={isTarget ? 32 : 24}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize={isTarget ? '11px' : '10px'}
                  fontFamily="monospace"
                  fontWeight={isTarget ? 'bold' : 'normal'}
                >
                  {node.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
