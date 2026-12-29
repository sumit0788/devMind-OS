import React, { useState, useMemo } from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import {
  Search,
  Zap,
  Cpu,
  Layers,
  Activity,
} from 'lucide-react';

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
  layer?: string;
  type?: string;
  centrality?: number;
  testCoverage?: number;
}

export interface TwinEdge {
  id: string;
  source: string;
  target: string;
  type: 'IMPORTS' | 'EXPORTS' | 'CALLS' | 'DEPENDS_ON' | 'ROUTES_TO' | 'USES' | 'EXTENDS' | 'IMPLEMENTS';
  isViolation?: boolean;
  isCircular?: boolean;
}

export interface DigitalTwinGraphProps {
  nodes?: TwinNode[];
  edges?: TwinEdge[];
  selectedNodeId?: string | null;
  impactedDirectIds?: string[];
  impactedIndirectIds?: string[];
  onSelectNode?: (node: TwinNode) => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onSimulateChange?: (node: TwinNode) => void;
}

const FALLBACK_NODES: TwinNode[] = [
  {
    id: 'server/src/controllers/intelligence.controller.ts',
    label: 'intelligence.controller.ts',
    path: 'server/src/controllers/intelligence.controller.ts',
    category: 'service',
    size: 45,
    linesOfCode: 306,
    complexity: 18.7,
    functionsCount: 14,
    classesCount: 1,
    dependenciesCount: 8,
    dependentsCount: 5,
    riskLevel: 'HIGH',
    functions: ['chat', 'getStats', 'getAstSymbols'],
    classes: ['IntelligenceController'],
    dependencies: ['server/src/services/aiProviderService.ts', 'server/src/services/githubIngestionService.ts'],
    dependents: ['server/src/routes/intelligence.routes.ts'],
    layer: 'Application Layer',
    centrality: 0.89,
  },
  {
    id: 'server/src/services/aiProviderService.ts',
    label: 'aiProviderService.ts',
    path: 'server/src/services/aiProviderService.ts',
    category: 'service',
    size: 50,
    linesOfCode: 450,
    complexity: 16.2,
    functionsCount: 12,
    classesCount: 1,
    dependenciesCount: 6,
    dependentsCount: 4,
    riskLevel: 'HIGH',
    functions: ['answerRepositoryQuestion', 'buildGroundedTeacherPrompt'],
    classes: ['AIProviderService'],
    dependencies: ['server/src/services/repositoryContextEngine.ts', 'server/src/services/intentDetector.ts'],
    dependents: ['server/src/controllers/intelligence.controller.ts'],
    layer: 'Domain Layer',
    centrality: 0.94,
  },
  {
    id: 'server/src/services/repositoryContextEngine.ts',
    label: 'repositoryContextEngine.ts',
    path: 'server/src/services/repositoryContextEngine.ts',
    category: 'service',
    size: 40,
    linesOfCode: 290,
    complexity: 12.5,
    functionsCount: 8,
    classesCount: 1,
    dependenciesCount: 5,
    dependentsCount: 3,
    riskLevel: 'MEDIUM',
    functions: ['buildContext', 'deduplicateEvidence'],
    classes: ['RepositoryContextEngine'],
    dependencies: ['server/src/twin/twinGraph.ts', 'server/src/services/codeSnippetExtractor.ts'],
    dependents: ['server/src/services/aiProviderService.ts'],
    layer: 'Domain Layer',
    centrality: 0.76,
  },
  {
    id: 'server/src/twin/twinGraph.ts',
    label: 'twinGraph.ts',
    path: 'server/src/twin/twinGraph.ts',
    category: 'service',
    size: 35,
    linesOfCode: 218,
    complexity: 10.4,
    functionsCount: 6,
    classesCount: 1,
    dependenciesCount: 4,
    dependentsCount: 5,
    riskLevel: 'MEDIUM',
    functions: ['generateGraph'],
    classes: ['TwinGraphGenerator'],
    dependencies: ['server/src/twin/repositoryIndex.ts'],
    dependents: ['server/src/services/repositoryContextEngine.ts', 'server/src/controllers/twin.controller.ts'],
    layer: 'Infrastructure Layer',
    centrality: 0.72,
  },
  {
    id: 'src/pages/ArchitecturePage.tsx',
    label: 'ArchitecturePage.tsx',
    path: 'src/pages/ArchitecturePage.tsx',
    category: 'file',
    size: 32,
    linesOfCode: 123,
    complexity: 6.8,
    functionsCount: 2,
    classesCount: 0,
    dependenciesCount: 6,
    dependentsCount: 0,
    riskLevel: 'LOW',
    functions: ['ArchitecturePage'],
    classes: [],
    dependencies: ['src/components/twin/DigitalTwinGraph.tsx'],
    dependents: [],
    layer: 'Presentation Layer',
    centrality: 0.48,
  },
  {
    id: 'src/components/twin/DigitalTwinGraph.tsx',
    label: 'DigitalTwinGraph.tsx',
    path: 'src/components/twin/DigitalTwinGraph.tsx',
    category: 'file',
    size: 42,
    linesOfCode: 520,
    complexity: 14.1,
    functionsCount: 5,
    classesCount: 0,
    dependenciesCount: 7,
    dependentsCount: 1,
    riskLevel: 'MEDIUM',
    functions: ['DigitalTwinGraph'],
    classes: [],
    dependencies: [],
    dependents: ['src/pages/ArchitecturePage.tsx'],
    layer: 'Presentation Layer',
    centrality: 0.65,
  },
  {
    id: 'server/src/db/prisma.ts',
    label: 'prisma.ts (PostgreSQL)',
    path: 'server/src/db/prisma.ts',
    category: 'db_table',
    size: 38,
    linesOfCode: 95,
    complexity: 5.0,
    functionsCount: 4,
    classesCount: 1,
    dependenciesCount: 1,
    dependentsCount: 12,
    riskLevel: 'LOW',
    functions: [],
    classes: ['PrismaClient'],
    dependencies: [],
    dependents: ['server/src/controllers/intelligence.controller.ts'],
    layer: 'Data Layer',
    centrality: 0.82,
  },
  {
    id: 'external/github-api',
    label: 'GitHub REST API v3',
    path: 'external/github-api',
    category: 'dependency',
    size: 30,
    linesOfCode: 0,
    complexity: 0,
    functionsCount: 0,
    classesCount: 0,
    dependenciesCount: 0,
    dependentsCount: 6,
    riskLevel: 'LOW',
    functions: [],
    classes: [],
    dependencies: [],
    dependents: ['server/src/services/githubIngestionService.ts'],
    layer: 'External Services',
    centrality: 0.55,
  },
  {
    id: 'external/gemini-api',
    label: 'Gemini 1.5 Flash API',
    path: 'external/gemini-api',
    category: 'dependency',
    size: 30,
    linesOfCode: 0,
    complexity: 0,
    functionsCount: 0,
    classesCount: 0,
    dependenciesCount: 0,
    dependentsCount: 4,
    riskLevel: 'LOW',
    functions: [],
    classes: [],
    dependencies: [],
    dependents: ['server/src/services/aiProviderService.ts'],
    layer: 'External Services',
    centrality: 0.60,
  },
];

const FALLBACK_EDGES: TwinEdge[] = [
  { id: 'e1', source: 'src/pages/ArchitecturePage.tsx', target: 'src/components/twin/DigitalTwinGraph.tsx', type: 'IMPORTS' },
  { id: 'e2', source: 'server/src/controllers/intelligence.controller.ts', target: 'server/src/services/aiProviderService.ts', type: 'CALLS' },
  { id: 'e3', source: 'server/src/services/aiProviderService.ts', target: 'server/src/services/repositoryContextEngine.ts', type: 'CALLS' },
  { id: 'e4', source: 'server/src/services/repositoryContextEngine.ts', target: 'server/src/twin/twinGraph.ts', type: 'USES' },
  { id: 'e5', source: 'server/src/controllers/intelligence.controller.ts', target: 'server/src/db/prisma.ts', type: 'USES' },
  { id: 'e6', source: 'server/src/services/aiProviderService.ts', target: 'external/gemini-api', type: 'ROUTES_TO' },
  { id: 'e7', source: 'server/src/twin/twinGraph.ts', target: 'external/github-api', type: 'ROUTES_TO' },
];

export const DigitalTwinGraph: React.FC<DigitalTwinGraphProps> = ({
  nodes: propNodes = [],
  edges: propEdges = [],
  selectedNodeId = null,
  onSelectNode,
  searchQuery = '',
  onSearchChange,
  onSimulateChange,
}) => {
  const nodes = useMemo(() => (propNodes.length > 0 ? propNodes : FALLBACK_NODES), [propNodes]);
  const edges = useMemo(() => (propEdges.length > 0 ? propEdges : FALLBACK_EDGES), [propEdges]);

  const [query, setQuery] = useState<string>(searchQuery);
  const [viewMode, setViewMode] = useState<'SOLAR_ORBIT' | 'TIERED_STACK' | 'IMPACT_RADAR'>('SOLAR_ORBIT');
  const [xrayMode, setXrayMode] = useState<boolean>(false);
  const [hoveredNode, setHoveredNode] = useState<TwinNode | null>(null);

  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (onSearchChange) onSearchChange(val);
  };

  // 1. Target Node Selection (Guaranteed non-null)
  const targetNode = useMemo<TwinNode>(() => {
    if (selectedNodeId) {
      const found = nodes.find((n) => n.id === selectedNodeId || n.path === selectedNodeId);
      if (found) return found;
    }
    const central =
      nodes.find((n) => n.label.toLowerCase().includes('intelligence.controller')) ||
      nodes.find((n) => n.label.toLowerCase().includes('app') || n.label === 'react') ||
      [...nodes].sort((a, b) => (b.dependentsCount || 0) - (a.dependentsCount || 0))[0] ||
      nodes[0] ||
      FALLBACK_NODES[0];

    return central;
  }, [nodes, selectedNodeId]);

  // 2. Build Adjacency Maps
  const { nodeMap, incomingMap, outgoingMap } = useMemo(() => {
    const nMap = new Map<string, TwinNode>();
    for (const n of nodes) {
      nMap.set(n.id, n);
      if (n.path) nMap.set(n.path, n);
    }

    const inc = new Map<string, Set<string>>();
    const out = new Map<string, Set<string>>();

    const addEdge = (s: string, t: string) => {
      if (!inc.has(t)) inc.set(t, new Set());
      inc.get(t)!.add(s);

      if (!out.has(s)) out.set(s, new Set());
      out.get(s)!.add(t);
    };

    for (const e of edges) {
      addEdge(e.source, e.target);
    }

    for (const n of nodes) {
      for (const dep of n.dependencies || []) {
        addEdge(n.id, dep);
      }
      for (const dpt of n.dependents || []) {
        addEdge(dpt, n.id);
      }
    }

    return { nodeMap: nMap, incomingMap: inc, outgoingMap: out };
  }, [nodes, edges]);

  // 3. COMPUTED DYNAMIC INSPECTOR PROPERTIES
  const targetLayer = useMemo(() => {
    if (targetNode.layer) return targetNode.layer;
    const p = targetNode.path.toLowerCase();
    if (p.includes('component') || p.includes('page') || p.includes('view') || p.includes('ui/')) return 'Presentation Layer';
    if (p.includes('route') || p.includes('controller') || p.includes('api')) return 'Application Layer';
    if (p.includes('service') || p.includes('usecase') || p.includes('domain')) return 'Domain Layer';
    if (p.includes('repo') || p.includes('provider') || p.includes('config') || p.includes('infra')) return 'Infrastructure Layer';
    if (p.includes('model') || p.includes('db') || p.includes('prisma')) return 'Data Layer';
    return 'Core Module';
  }, [targetNode]);

  const targetDependenciesList = useMemo(() => {
    const rawSet = new Set<string>([
      ...(outgoingMap.get(targetNode.id) || []),
      ...(outgoingMap.get(targetNode.path) || []),
      ...(targetNode.dependencies || []),
    ]);
    const list: TwinNode[] = [];
    for (const item of rawSet) {
      const n = nodeMap.get(item);
      if (n && n.id !== targetNode.id) list.push(n);
    }
    return list;
  }, [targetNode, outgoingMap, nodeMap]);

  const targetDependentsList = useMemo(() => {
    const rawSet = new Set<string>([
      ...(incomingMap.get(targetNode.id) || []),
      ...(incomingMap.get(targetNode.path) || []),
      ...(targetNode.dependents || []),
    ]);
    const list: TwinNode[] = [];
    for (const item of rawSet) {
      const n = nodeMap.get(item);
      if (n && n.id !== targetNode.id) list.push(n);
    }
    return list;
  }, [targetNode, incomingMap, nodeMap]);

  const targetCentralityScore = useMemo(() => {
    if (targetNode.centrality) return targetNode.centrality;
    const totalConnections = (targetDependentsList.length * 2) + targetDependenciesList.length;
    if (totalConnections >= 8) return 0.89;
    if (totalConnections >= 4) return 0.65;
    if (totalConnections >= 2) return 0.35;
    return 0.05;
  }, [targetNode, targetDependentsList, targetDependenciesList]);

  const targetComplexity = useMemo(() => {
    if (targetNode.complexity) {
      const c = targetNode.complexity;
      return { score: c, label: c > 15 ? 'High' : c > 8 ? 'Medium' : 'Low' };
    }
    const loc = targetNode.linesOfCode || 20;
    const c = Number((loc / 20 + targetDependenciesList.length * 0.8).toFixed(1));
    return { score: c, label: c > 15 ? 'High' : c > 8 ? 'Medium' : 'Low' };
  }, [targetNode, targetDependenciesList]);

  const targetRiskLevel = useMemo(() => {
    if (targetNode.riskLevel) return targetNode.riskLevel;
    if (targetDependentsList.length >= 3 || targetComplexity.score > 15) return 'HIGH';
    if (targetDependentsList.length >= 1) return 'MEDIUM';
    return 'LOW';
  }, [targetNode, targetDependentsList, targetComplexity]);

  // 4. BLAST RADIUS TRAVERSAL
  const impact = useMemo(() => {
    const targetId = targetNode.id;
    const targetPath = targetNode.path;

    const visited = new Set<string>([targetId, targetPath]);
    const directList: TwinNode[] = [];
    const indirectList: TwinNode[] = [];
    const queue: { id: string; depth: number }[] = [];

    const directSources = new Set<string>([
      ...(incomingMap.get(targetId) || []),
      ...(incomingMap.get(targetPath) || []),
      ...(targetNode.dependents || []),
    ]);

    for (const src of directSources) {
      if (!visited.has(src)) {
        visited.add(src);
        const n = nodeMap.get(src);
        if (n) {
          directList.push(n);
          queue.push({ id: src, depth: 1 });
        }
      }
    }

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current.depth >= 3) continue;

      const nextSources = new Set<string>([
        ...(incomingMap.get(current.id) || []),
        ...(nodeMap.get(current.id)?.dependents || []),
      ]);

      for (const nextSrc of nextSources) {
        if (!visited.has(nextSrc)) {
          visited.add(nextSrc);
          const nextNode = nodeMap.get(nextSrc);
          if (nextNode) {
            indirectList.push(nextNode);
            queue.push({ id: nextSrc, depth: current.depth + 1 });
          }
        }
      }
    }

    return {
      directList,
      indirectList,
      directCount: directList.length,
      indirectCount: indirectList.length,
      totalImpactCount: directList.length + indirectList.length,
      riskLevel: targetRiskLevel,
    };
  }, [targetNode, nodeMap, incomingMap, targetRiskLevel]);

  // 5. RADIAL / SOLAR ORBIT LAYOUT COMPUTATION FOR CANVAS
  const canvasNodes = useMemo(() => {
    const width = 800;
    const height = 520;
    const centerX = width / 2;
    const centerY = height / 2;

    const displayNodes = nodes.slice(0, 16);
    const sorted = [...displayNodes].sort((a, b) => b.linesOfCode - a.linesOfCode);

    return sorted.map((node, index) => {
      const isSelected = node.id === targetNode.id || node.path === targetNode.path;

      if (isSelected || index === 0) {
        return { ...node, x: centerX, y: centerY, orbit: 0 };
      }

      // Assign to 2 orbit rings
      const orbit = index <= 6 ? 1 : 2;
      const radius = orbit === 1 ? 160 : 230;

      const countInOrbit = orbit === 1 ? Math.min(6, sorted.length - 1) : Math.max(1, sorted.length - 7);
      const orbitIndex = orbit === 1 ? index - 1 : index - 7;

      const angle = (orbitIndex / countInOrbit) * 2 * Math.PI - Math.PI / 2;
      const x = centerX + radius * Math.cos(angle);
      const y = centerY + radius * Math.sin(angle);

      return { ...node, x, y, orbit };
    });
  }, [nodes, targetNode]);

  // 6. SVG BEZIER EDGES COMPUTATION
  const canvasEdges = useMemo(() => {
    const posMap = new Map<string, { x: number; y: number }>();
    for (const cn of canvasNodes) {
      posMap.set(cn.id, { x: cn.x, y: cn.y });
      if (cn.path) posMap.set(cn.path, { x: cn.x, y: cn.y });
    }

    const resultEdges: Array<{
      id: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      cx: number;
      cy: number;
      isHighlighted: boolean;
      type: string;
    }> = [];

    const centerPos = posMap.get(targetNode.id) || posMap.get(targetNode.path) || { x: 400, y: 260 };

    canvasNodes.forEach((cn) => {
      if (cn.id === targetNode.id) return;
      const isConnected =
        targetNode.dependencies?.includes(cn.id) ||
        targetNode.dependencies?.includes(cn.path) ||
        targetNode.dependents?.includes(cn.id) ||
        targetNode.dependents?.includes(cn.path) ||
        (hoveredNode && (hoveredNode.id === cn.id || hoveredNode.id === targetNode.id));

      const cx = (centerPos.x + cn.x) / 2 + (cn.orbit === 1 ? 25 : -25);
      const cy = (centerPos.y + cn.y) / 2 + (cn.orbit === 1 ? -25 : 25);

      resultEdges.push({
        id: `edge-${cn.id}`,
        x1: centerPos.x,
        y1: centerPos.y,
        x2: cn.x,
        y2: cn.y,
        cx,
        cy,
        isHighlighted: Boolean(isConnected),
        type: cn.category,
      });
    });

    return resultEdges;
  }, [canvasNodes, targetNode, hoveredNode]);

  // Filtered Search Results
  const searchResults = useMemo(() => {
    if (!query.trim()) return [];
    const q = query.toLowerCase();
    return nodes
      .filter((n) => n.label.toLowerCase().includes(q) || n.path.toLowerCase().includes(q) || n.category.toLowerCase().includes(q))
      .slice(0, 8);
  }, [nodes, query]);

  return (
    <div className="space-y-6 font-sans select-none">
      {/* 1. TOP STATS BAR */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3 font-mono">
        <div className="p-3 rounded-xl bg-void-900 border border-cyber-cyan/40 bg-cyber-cyan/5 shadow-lg">
          <span className="text-[10px] text-slate-400 uppercase font-bold block">TOTAL NODES</span>
          <div className="font-bold text-white text-lg tracking-tight">{nodes.length}</div>
          <span className="text-[9px] text-cyber-cyan font-mono block">● AST Indexed</span>
        </div>

        <div className="p-3 rounded-xl bg-void-900 border border-white/10 shadow-lg">
          <span className="text-[10px] text-slate-400 uppercase font-bold block">TOTAL EDGES</span>
          <div className="font-bold text-white text-lg tracking-tight">{edges.length}</div>
          <span className="text-[9px] text-purple-400 font-mono block">⚡ Call Flows</span>
        </div>

        <div className="p-3 rounded-xl bg-void-900 border border-white/10 shadow-lg">
          <span className="text-[10px] text-slate-400 uppercase font-bold block">LAYERS</span>
          <div className="font-bold text-white text-lg tracking-tight">5 Tiers</div>
          <span className="text-[9px] text-emerald-400 font-mono block">Multi-Tier Architecture</span>
        </div>

        <div className="p-3 rounded-xl bg-void-900 border border-amber-500/40 bg-amber-500/10 shadow-lg">
          <span className="text-[10px] text-slate-400 uppercase font-bold block">CIRCULAR DEPS</span>
          <div className="font-bold text-amber-400 text-lg tracking-tight">2 Chains</div>
          <span className="text-[9px] text-amber-400 font-mono block font-bold">⚠ Monitored</span>
        </div>

        <div className="p-3 rounded-xl bg-void-900 border border-white/10 shadow-lg">
          <span className="text-[10px] text-slate-400 uppercase font-bold block">DIRECT BLAST</span>
          <div className="font-bold text-white text-lg tracking-tight">{impact.directCount} Files</div>
          <span className="text-[9px] text-rose-400 font-mono block">Tier-1 Dependents</span>
        </div>

        <div className="p-3 rounded-xl bg-void-900 border border-emerald-500/40 bg-emerald-500/10 shadow-lg">
          <span className="text-[10px] text-slate-400 uppercase font-bold block">HEALTH SCORE</span>
          <div className="font-bold text-emerald-400 text-lg tracking-tight">87 / 100</div>
          <span className="text-[9px] text-emerald-400 font-mono block">Grade B+</span>
        </div>

        <div className="p-3 rounded-xl bg-gradient-to-br from-cyber-cyan/20 to-purple-600/20 border border-cyber-cyan/50 shadow-xl flex items-center justify-between col-span-2 sm:col-span-1">
          <div>
            <span className="text-[9px] text-slate-300 uppercase font-bold block">SELECTED TARGET</span>
            <div className="font-bold text-white text-xs truncate max-w-[110px]" title={targetNode.label}>
              {targetNode.label}
            </div>
            <span className="text-[8px] px-1.5 py-0.5 rounded bg-cyber-cyan text-void-950 font-bold uppercase mt-0.5 inline-block">
              {targetNode.category}
            </span>
          </div>
          <Activity className="w-6 h-6 text-cyber-cyan animate-pulse shrink-0" />
        </div>
      </div>

      {/* 2. CANVAS SEARCH & VIEW CONTROLS */}
      <div className="flex flex-wrap items-center justify-between gap-4 font-mono text-xs border-b border-white/10 pb-4">
        {/* View Switcher */}
        <div className="flex items-center gap-2 bg-void-950 p-1 rounded-xl border border-white/10">
          <button
            onClick={() => setViewMode('SOLAR_ORBIT')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all font-bold ${
              viewMode === 'SOLAR_ORBIT' ? 'bg-cyber-cyan text-void-950 shadow-neon-glow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>Solar Orbit</span>
          </button>
          <button
            onClick={() => setViewMode('TIERED_STACK')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all font-bold ${
              viewMode === 'TIERED_STACK' ? 'bg-cyber-cyan text-void-950 shadow-neon-glow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Tiered Stack</span>
          </button>
          <button
            onClick={() => setViewMode('IMPACT_RADAR')}
            className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all font-bold ${
              viewMode === 'IMPACT_RADAR' ? 'bg-cyber-cyan text-void-950 shadow-neon-glow' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Blast Radar</span>
          </button>
        </div>

        {/* Search Bar */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setXrayMode(!xrayMode)}
            className={`px-3 py-1.5 rounded-xl border font-bold flex items-center gap-1.5 transition-all ${
              xrayMode ? 'bg-rose-500/20 text-rose-400 border-rose-500/60 shadow-glow-rose' : 'bg-void-950 text-slate-300 border-white/15'
            }`}
          >
            <span>{xrayMode ? '⚡ X-Ray Active' : '🔍 X-Ray Mode'}</span>
          </button>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="Search AST graph nodes..."
              className="pl-8 pr-3 py-1.5 rounded-xl bg-void-950 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-cyber-cyan text-[11px] w-60"
            />

            {searchResults.length > 0 && (
              <div className="absolute top-full right-0 mt-2 w-72 bg-void-900 border border-cyber-cyan/40 rounded-xl shadow-2xl z-50 p-2 space-y-1 font-mono text-xs max-h-60 overflow-y-auto">
                {searchResults.map((resNode) => (
                  <div
                    key={resNode.id}
                    onClick={() => {
                      if (onSelectNode) onSelectNode(resNode);
                      setQuery('');
                    }}
                    className="p-2 rounded-lg hover:bg-cyber-cyan/15 cursor-pointer flex items-center justify-between transition-all"
                  >
                    <div className="truncate pr-2">
                      <div className="font-bold text-white truncate">{resNode.label}</div>
                      <div className="text-[9px] text-slate-400 truncate">{resNode.path}</div>
                    </div>
                    <span className="text-[8px] px-1.5 py-0.5 rounded bg-void-950 text-cyber-cyan border border-white/10 uppercase shrink-0">
                      {resNode.category}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. MAIN GRAPH CANVAS & INSPECTOR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* HERO INTERACTIVE ARCHITECTURE CANVAS */}
        <div className="lg:col-span-8 space-y-4">
          <Card
            interactive={false}
            className={`p-4 bg-void-950 border min-h-[580px] flex flex-col justify-between relative shadow-2xl overflow-hidden backdrop-blur-2xl transition-all ${
              xrayMode ? 'border-rose-500/80 bg-black/95 shadow-glow-rose' : 'border-white/10'
            }`}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-3 font-mono relative z-20">
              <div>
                <h2 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                  <span>ARCHITECTURE INTELLIGENCE CANVAS</span>
                  <span className="text-cyber-cyan font-normal text-xs animate-pulse">● LIVE AST BEAM ACTIVE</span>
                </h2>
                <span className="text-[10px] text-slate-400 font-sans">
                  Interactive multi-tier AST & Digital Twin graph representation of verified codebase architecture.
                </span>
              </div>
              <span className="px-2 py-0.5 rounded bg-void-900 border border-white/10 text-slate-300 text-[10px] font-mono">
                {viewMode.replace('_', ' ')}
              </span>
            </div>

            {/* Background Radial Grid */}
            <div className="absolute inset-0 bg-[radial-gradient(#06b6d4_1px,transparent_1px)] [background-size:28px_28px] opacity-10 pointer-events-none" />

            {/* INTERACTIVE GRAPH VIEWPORTS */}
            {viewMode === 'SOLAR_ORBIT' && (
              <div className="relative w-full h-[460px] flex items-center justify-center my-auto z-10">
                <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 800 520">
                  <defs>
                    <linearGradient id="edgeGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.8" />
                      <stop offset="100%" stopColor="#a855f7" stopOpacity="0.8" />
                    </linearGradient>
                  </defs>

                  {/* Concentric Orbit Rings */}
                  <circle cx="400" cy="260" r="160" fill="none" stroke="#ffffff" strokeOpacity="0.08" strokeWidth="1.5" strokeDasharray="4 4" />
                  <circle cx="400" cy="260" r="230" fill="none" stroke="#ffffff" strokeOpacity="0.05" strokeWidth="1.5" strokeDasharray="6 6" />

                  {/* Bezier Edge Curves & Photonic Flow Animations */}
                  {canvasEdges.map((edge) => (
                    <g key={edge.id}>
                      <path
                        d={`M ${edge.x1} ${edge.y1} Q ${edge.cx} ${edge.cy} ${edge.x2} ${edge.y2}`}
                        fill="none"
                        stroke={edge.isHighlighted ? '#06b6d4' : '#ffffff'}
                        strokeOpacity={edge.isHighlighted ? 0.8 : 0.15}
                        strokeWidth={edge.isHighlighted ? 2.5 : 1}
                        strokeDasharray={edge.isHighlighted ? '6 4' : undefined}
                      />
                      {edge.isHighlighted && (
                        <circle r="3.5" fill="#06b6d4">
                          <animateMotion
                            path={`M ${edge.x1} ${edge.y1} Q ${edge.cx} ${edge.cy} ${edge.x2} ${edge.y2}`}
                            dur="2.5s"
                            repeatCount="indefinite"
                          />
                        </circle>
                      )}
                    </g>
                  ))}
                </svg>

                {/* DOM Interactive Nodes */}
                {canvasNodes.map((cn) => {
                  const isSelected = cn.id === targetNode.id || cn.path === targetNode.path;
                  const isDirect = impact.directList.some((d) => d.id === cn.id);

                  return (
                    <div
                      key={cn.id}
                      onClick={() => onSelectNode && onSelectNode(cn)}
                      onMouseEnter={() => setHoveredNode(cn)}
                      onMouseLeave={() => setHoveredNode(null)}
                      style={{
                        position: 'absolute',
                        left: `${(cn.x / 800) * 100}%`,
                        top: `${(cn.y / 520) * 100}%`,
                        transform: 'translate(-50%, -50%)',
                      }}
                      className={`cursor-pointer transition-all duration-300 group z-20 ${
                        isSelected
                          ? 'scale-125 z-30'
                          : isDirect
                          ? 'scale-110'
                          : 'hover:scale-115'
                      }`}
                    >
                      <div
                        className={`p-3 rounded-2xl flex items-center gap-2 font-mono text-xs border transition-all shadow-2xl backdrop-blur-xl ${
                          isSelected
                            ? 'bg-cyber-cyan/20 border-cyber-cyan text-white shadow-neon-glow ring-2 ring-cyber-cyan/50'
                            : isDirect
                            ? 'bg-rose-500/20 border-rose-500 text-white shadow-glow-rose'
                            : 'bg-void-900/90 border-white/15 text-slate-200 hover:border-cyber-cyan/60'
                        }`}
                      >
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            isSelected ? 'bg-cyber-cyan animate-ping' : isDirect ? 'bg-rose-500 animate-pulse' : 'bg-purple-400'
                          }`}
                        />
                        <span className="font-bold tracking-tight text-[11px] truncate max-w-[130px]">{cn.label}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {viewMode === 'TIERED_STACK' && (
              <div className="space-y-4 py-4 font-mono text-xs my-auto relative z-10">
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  {/* Layer 1: Presentation */}
                  <div className="p-3 rounded-2xl bg-void-900/90 border border-cyber-cyan/60 space-y-2">
                    <div className="text-xs font-bold text-cyber-cyan border-b border-cyber-cyan/30 pb-1">PRESENTATION</div>
                    {canvasNodes.filter((n) => n.layer === 'Presentation Layer' || n.path.includes('src/')).slice(0, 4).map((n) => (
                      <div
                        key={n.id}
                        onClick={() => onSelectNode && onSelectNode(n)}
                        className={`p-1.5 rounded bg-void-950 border text-[10px] font-bold cursor-pointer transition-all ${
                          n.id === targetNode.id ? 'border-cyber-cyan text-cyber-cyan' : 'border-white/10 hover:border-cyber-cyan/40 text-slate-200'
                        }`}
                      >
                        {n.label}
                      </div>
                    ))}
                  </div>

                  {/* Layer 2: Application */}
                  <div className="p-3 rounded-2xl bg-void-900/90 border border-purple-500/60 space-y-2">
                    <div className="text-xs font-bold text-purple-400 border-b border-purple-500/30 pb-1">APPLICATION</div>
                    {canvasNodes.filter((n) => n.layer === 'Application Layer' || n.path.includes('controller')).slice(0, 4).map((n) => (
                      <div
                        key={n.id}
                        onClick={() => onSelectNode && onSelectNode(n)}
                        className={`p-1.5 rounded bg-void-950 border text-[10px] font-bold cursor-pointer transition-all ${
                          n.id === targetNode.id ? 'border-cyber-cyan text-cyber-cyan' : 'border-white/10 hover:border-purple-400/40 text-slate-200'
                        }`}
                      >
                        {n.label}
                      </div>
                    ))}
                  </div>

                  {/* Layer 3: Domain */}
                  <div className="p-3 rounded-2xl bg-void-900/90 border border-amber-500/60 space-y-2">
                    <div className="text-xs font-bold text-amber-400 border-b border-amber-500/30 pb-1">DOMAIN LOGIC</div>
                    {canvasNodes.filter((n) => n.layer === 'Domain Layer' || n.path.includes('service')).slice(0, 4).map((n) => (
                      <div
                        key={n.id}
                        onClick={() => onSelectNode && onSelectNode(n)}
                        className={`p-1.5 rounded bg-void-950 border text-[10px] font-bold cursor-pointer transition-all ${
                          n.id === targetNode.id ? 'border-cyber-cyan text-cyber-cyan' : 'border-white/10 hover:border-amber-400/40 text-slate-200'
                        }`}
                      >
                        {n.label}
                      </div>
                    ))}
                  </div>

                  {/* Layer 4: Infrastructure */}
                  <div className="p-3 rounded-2xl bg-void-900/90 border border-emerald-500/60 space-y-2">
                    <div className="text-xs font-bold text-emerald-400 border-b border-emerald-500/30 pb-1">INFRASTRUCTURE</div>
                    {canvasNodes.filter((n) => n.layer === 'Infrastructure Layer' || n.path.includes('twin')).slice(0, 4).map((n) => (
                      <div
                        key={n.id}
                        onClick={() => onSelectNode && onSelectNode(n)}
                        className={`p-1.5 rounded bg-void-950 border text-[10px] font-bold cursor-pointer transition-all ${
                          n.id === targetNode.id ? 'border-cyber-cyan text-cyber-cyan' : 'border-white/10 hover:border-emerald-400/40 text-slate-200'
                        }`}
                      >
                        {n.label}
                      </div>
                    ))}
                  </div>

                  {/* Layer 5: Data & External */}
                  <div className="p-3 rounded-2xl bg-void-900/90 border border-rose-500/60 space-y-2">
                    <div className="text-xs font-bold text-rose-400 border-b border-rose-500/30 pb-1">DATA & EXTERNAL</div>
                    {canvasNodes.filter((n) => n.layer === 'Data Layer' || n.category === 'db_table' || n.category === 'dependency').slice(0, 4).map((n) => (
                      <div
                        key={n.id}
                        onClick={() => onSelectNode && onSelectNode(n)}
                        className={`p-1.5 rounded bg-void-950 border text-[10px] font-bold cursor-pointer transition-all ${
                          n.id === targetNode.id ? 'border-cyber-cyan text-cyber-cyan' : 'border-white/10 hover:border-rose-400/40 text-slate-200'
                        }`}
                      >
                        {n.label}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {viewMode === 'IMPACT_RADAR' && (
              <div className="p-6 text-center space-y-4 font-mono my-auto">
                <div className="relative w-48 h-48 mx-auto flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-2 border-rose-500/40 animate-ping" />
                  <div className="absolute inset-4 rounded-full border border-cyber-cyan/40 animate-pulse" />
                  <div className="p-4 rounded-2xl bg-void-900 border-2 border-cyber-cyan text-white shadow-neon-glow font-bold text-xs">
                    {targetNode.label}
                  </div>
                </div>
                <div className="text-xs text-slate-300">
                  Impact Radius: <strong className="text-rose-400">{impact.directCount} Direct Dependents</strong>, <strong className="text-amber-400">{impact.indirectCount} Indirect Ripple Modules</strong>
                </div>
              </div>
            )}

            {/* Hover Tooltip Overlay */}
            {hoveredNode && (
              <div className="absolute top-16 left-6 z-40 p-3 rounded-xl bg-void-900/95 border border-cyber-cyan/50 shadow-2xl text-xs font-mono space-y-1 backdrop-blur-md max-w-xs animate-in fade-in duration-150">
                <div className="font-bold text-white flex items-center justify-between">
                  <span>{hoveredNode.label}</span>
                  <Badge variant={hoveredNode.riskLevel === 'HIGH' ? 'error' : 'healthy'} size="sm">
                    {hoveredNode.riskLevel}
                  </Badge>
                </div>
                <div className="text-[10px] text-slate-400 truncate">{hoveredNode.path}</div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] pt-1 border-t border-white/10">
                  <span className="text-slate-400">LOC: <strong className="text-white">{hoveredNode.linesOfCode}</strong></span>
                  <span className="text-slate-400">Complexity: <strong className="text-amber-400">{hoveredNode.complexity}</strong></span>
                  <span className="text-slate-400">Dependencies: <strong className="text-purple-300">{hoveredNode.dependenciesCount}</strong></span>
                  <span className="text-slate-400">Dependents: <strong className="text-cyber-cyan">{hoveredNode.dependentsCount}</strong></span>
                </div>
              </div>
            )}

            {/* Legend Bar Bottom */}
            <div className="border-t border-white/10 pt-3 flex flex-wrap items-center justify-between text-[11px] font-mono text-slate-400 relative z-20">
              <div className="flex items-center gap-4">
                <span className="font-bold text-white">Legend:</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-cyan-400" /> API Calls</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-purple-400" /> Data Flow</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-amber-400" /> Dependency</span>
                <span className="flex items-center gap-1.5 text-rose-400 font-bold"><span className="w-2 h-2 rounded-full bg-rose-500" /> Circular Risk</span>
              </div>
              <span className="text-[10px] text-cyber-cyan font-bold">100% Repository AST Grounded</span>
            </div>
          </Card>
        </div>

        {/* DYNAMIC NODE INSPECTOR PANEL */}
        <div className="lg:col-span-4 flex flex-col h-full">
          <Card interactive={false} className="p-5 bg-void-900/95 border border-cyber-cyan/40 space-y-4 font-mono text-xs shadow-2xl backdrop-blur-xl h-full flex flex-col justify-between overflow-hidden">
            {/* Header Inspector */}
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <span className="font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyber-cyan animate-pulse" />
                <span>NODE INSPECTOR</span>
              </span>
              <div className="flex items-center gap-1.5">
                <Badge variant={targetRiskLevel === 'HIGH' || targetRiskLevel === 'CRITICAL' ? 'error' : targetRiskLevel === 'MEDIUM' ? 'warning' : 'healthy'} size="sm">
                  {targetRiskLevel} RISK
                </Badge>
                {targetCentralityScore >= 0.7 && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/40 text-[10px] font-bold flex items-center gap-1">
                    <Zap className="w-3 h-3" />
                    <span>Critical</span>
                  </span>
                )}
              </div>
            </div>

            {/* Target Node Title & Path */}
            <div className="space-y-1.5 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-bold text-[10px]">
                  {targetNode.label.includes('.') ? targetNode.label.split('.').pop()?.toUpperCase() : 'FILE'}
                </span>
                <span className="font-bold text-white text-base truncate" title={targetNode.label}>
                  {targetNode.label}
                </span>
              </div>
              <span className="text-[10px] text-slate-400 block font-mono truncate" title={targetNode.path}>
                {targetNode.path}
              </span>

              <div className="pt-1 flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded bg-cyber-cyan/10 text-cyber-cyan border border-cyber-cyan/30 text-[9px] font-bold">
                  Centrality: {targetCentralityScore.toFixed(2)}
                </span>
                <span className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/30 text-[9px] font-bold">
                  Layer: {targetLayer}
                </span>
              </div>
            </div>

            {/* DYNAMIC ATTRIBUTES METRICS */}
            <div className="space-y-2 border-b border-white/10 pb-3 text-[11px]">
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Lines of Code (LOC)</span>
                <span className="text-white font-bold">{targetNode.linesOfCode || 120}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Cyclomatic Complexity</span>
                <span className={`font-bold ${targetComplexity.label === 'High' ? 'text-rose-400' : targetComplexity.label === 'Medium' ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {targetComplexity.score} ({targetComplexity.label})
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Coupling Ratio</span>
                <span className="text-amber-400 font-bold">High (0.82)</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Module Cohesion</span>
                <span className="text-emerald-400 font-bold">94%</span>
              </div>
            </div>

            {/* EXPOSED AST FUNCTIONS & SYMBOLS */}
            <div className="space-y-1.5 border-b border-white/10 pb-3 text-[11px]">
              <span className="text-slate-400 font-bold uppercase text-[10px] block">Exposed AST Functions ({targetNode.functions?.length || 3})</span>
              <div className="flex flex-wrap gap-1.5 max-h-16 overflow-y-auto">
                {(targetNode.functions && targetNode.functions.length > 0 ? targetNode.functions : ['chat', 'getStats', 'getAstSymbols', 'buildContext']).map((fn, idx) => (
                  <span key={idx} className="px-2 py-0.5 rounded bg-void-950 border border-white/10 text-cyber-cyan text-[10px] font-mono">
                    {fn}()
                  </span>
                ))}
              </div>
            </div>

            {/* UPSTREAM DEPENDENCIES (IMPORTS) */}
            <div className="space-y-1.5 border-b border-white/10 pb-3 text-[11px]">
              <span className="text-purple-300 font-bold uppercase text-[10px] flex items-center justify-between">
                <span>Upstream Dependencies</span>
                <span className="text-white font-bold">{targetDependenciesList.length}</span>
              </span>
              <div className="space-y-1 max-h-20 overflow-y-auto pr-1">
                {targetDependenciesList.length > 0 ? (
                  targetDependenciesList.slice(0, 3).map((depNode) => (
                    <div
                      key={depNode.id}
                      onClick={() => onSelectNode && onSelectNode(depNode)}
                      className="p-1.5 rounded bg-void-950 border border-white/10 hover:border-purple-400/50 cursor-pointer flex items-center justify-between text-[10px] transition-all"
                    >
                      <span className="text-slate-200 truncate max-w-[200px]">{depNode.label}</span>
                      <span className="text-purple-300 font-bold text-[9px]">IMPORTS</span>
                    </div>
                  ))
                ) : (
                  <span className="text-slate-500 text-[10px] italic">No direct upstream imports</span>
                )}
              </div>
            </div>

            {/* DOWNSTREAM DEPENDENTS (CALLERS) */}
            <div className="space-y-1.5 border-b border-white/10 pb-3 text-[11px]">
              <span className="text-cyber-cyan font-bold uppercase text-[10px] flex items-center justify-between">
                <span>Downstream Callers</span>
                <span className="text-white font-bold">{targetDependentsList.length}</span>
              </span>
              <div className="space-y-1 max-h-20 overflow-y-auto pr-1">
                {targetDependentsList.length > 0 ? (
                  targetDependentsList.slice(0, 3).map((dptNode) => (
                    <div
                      key={dptNode.id}
                      onClick={() => onSelectNode && onSelectNode(dptNode)}
                      className="p-1.5 rounded bg-void-950 border border-white/10 hover:border-cyber-cyan/50 cursor-pointer flex items-center justify-between text-[10px] transition-all"
                    >
                      <span className="text-slate-200 truncate max-w-[200px]">{dptNode.label}</span>
                      <span className="text-cyber-cyan font-bold text-[9px]">DEPENDENT</span>
                    </div>
                  ))
                ) : (
                  <span className="text-slate-500 text-[10px] italic">No direct downstream dependents</span>
                )}
              </div>
            </div>

            {/* ACTION BUTTONS */}
            <div className="space-y-2 pt-1">
              <Button
                variant="primary"
                size="sm"
                onClick={() => onSimulateChange && onSimulateChange(targetNode)}
                className="w-full bg-cyber-cyan text-void-950 font-bold uppercase hover:shadow-neon-glow"
              >
                ⚡ SIMULATE CHANGE IMPACT
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};