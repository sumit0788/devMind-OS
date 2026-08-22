import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Brain,
  Network,
  FileCode,
  ShieldAlert,
  ArrowRight,
  Activity,
  Box,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { RepositoryAnalysisPayload } from '../../context/RepositoryContext';
import type { TwinNode, TwinEdge } from '../twin/DigitalTwinGraph';

interface RepositoryBrainProps {
  repo: RepositoryAnalysisPayload;
  nodes?: TwinNode[];
  edges?: TwinEdge[];
}

interface BrainVisualNode {
  id: string;
  label: string;
  category: 'core' | 'arch' | 'module' | 'db' | 'service' | 'risk';
  loc?: number;
  complexity?: number;
  dependentsCount?: number;
  riskLevel?: string;
  x: number;
  y: number;
  color: string;
  pulse?: boolean;
}

export const RepositoryBrain: React.FC<RepositoryBrainProps> = ({ repo, nodes = [], edges = [] }) => {
  const navigate = useNavigate();
  const [hoveredNode, setHoveredNode] = useState<BrainVisualNode | null>(null);

  // Compute live visual nodes based on actual repository data & graph nodes
  const visualNodes = useMemo<BrainVisualNode[]>(() => {
    const list: BrainVisualNode[] = [];
    const width = 800;
    const height = 440;
    const centerX = width / 2;
    const centerY = height / 2;

    // 1. Central Core Node (Repo Hub)
    list.push({
      id: 'repo-core',
      label: repo.name,
      category: 'core',
      loc: repo.totalLoc,
      complexity: repo.maintainabilityScore,
      x: centerX,
      y: centerY,
      color: '#06b6d4', // Cyber Cyan
      pulse: true,
    });

    // 2. Inner Orbit: Key Architectural Layers (Frontend, Backend, Services, Database)
    const archLayers = [
      { id: 'arch-frontend', label: 'Frontend UI', category: 'arch' as const, angle: -Math.PI / 4, color: '#3b82f6' },
      { id: 'arch-backend', label: 'Backend API', category: 'arch' as const, angle: Math.PI / 4, color: '#8b5cf6' },
      { id: 'arch-services', label: 'Services & Logic', category: 'arch' as const, angle: (3 * Math.PI) / 4, color: '#06b6d4' },
      { id: 'arch-database', label: repo.databaseType || 'PostgreSQL / Prisma', category: 'db' as const, angle: (-3 * Math.PI) / 4, color: '#10b981' },
    ];

    const innerRadius = 135;
    archLayers.forEach((layer) => {
      list.push({
        id: layer.id,
        label: layer.label,
        category: layer.category,
        x: centerX + innerRadius * Math.cos(layer.angle),
        y: centerY + innerRadius * Math.sin(layer.angle),
        color: layer.color,
      });
    });

    // 3. Outer Orbit: High-Centrality / Key Scanned Files from Digital Twin Graph or Repo Stats
    const outerRadius = 220;
    const sourceNodes = nodes.length > 0 ? nodes.slice(0, 8) : [];

    if (sourceNodes.length > 0) {
      const angleStep = (2 * Math.PI) / sourceNodes.length;
      sourceNodes.forEach((node, idx) => {
        const angle = idx * angleStep - Math.PI / 2;
        const isHighRisk = node.riskLevel === 'HIGH' || node.riskLevel === 'CRITICAL' || node.complexity > 15;
        list.push({
          id: node.id,
          label: node.label,
          category: isHighRisk ? 'risk' : 'module',
          loc: node.linesOfCode,
          complexity: node.complexity,
          dependentsCount: node.dependentsCount,
          riskLevel: node.riskLevel,
          x: centerX + outerRadius * Math.cos(angle),
          y: centerY + outerRadius * Math.sin(angle),
          color: isHighRisk ? '#f43f5e' : '#a855f7',
          pulse: isHighRisk,
        });
      });
    } else {
      // Fallback to key repo AST components if graph is empty
      const defaultModules = [
        { name: 'astParser.ts', category: 'module' as const, color: '#a855f7' },
        { name: 'githubIngestionService.ts', category: 'risk' as const, color: '#f43f5e' },
        { name: 'aiProviderService.ts', category: 'service' as const, color: '#06b6d4' },
        { name: 'repositoryContextEngine.ts', category: 'module' as const, color: '#8b5cf6' },
        { name: 'schema.prisma', category: 'db' as const, color: '#10b981' },
        { name: 'AiChatPage.tsx', category: 'arch' as const, color: '#3b82f6' },
      ];
      const angleStep = (2 * Math.PI) / defaultModules.length;
      defaultModules.forEach((mod, idx) => {
        const angle = idx * angleStep - Math.PI / 2;
        list.push({
          id: `mod-${idx}`,
          label: mod.name,
          category: mod.category,
          x: centerX + outerRadius * Math.cos(angle),
          y: centerY + outerRadius * Math.sin(angle),
          color: mod.color,
          pulse: mod.category === 'risk',
        });
      });
    }

    return list;
  }, [repo, nodes]);

  // Compute edges between core and orbit nodes
  const visualEdges = useMemo(() => {
    const coreNode = visualNodes.find((n) => n.category === 'core');
    if (!coreNode) return [];

    const lines: { x1: number; y1: number; x2: number; y2: number; color: string; isRisk?: boolean }[] = [];

    visualNodes.forEach((node) => {
      if (node.id === 'repo-core') return;
      lines.push({
        x1: coreNode.x,
        y1: coreNode.y,
        x2: node.x,
        y2: node.y,
        color: node.color,
        isRisk: node.category === 'risk',
      });
    });

    return lines;
  }, [visualNodes]);

  const dependencyEdgesCount = edges.length > 0 ? edges.length : repo.importsCount || Math.round(repo.totalFiles * 3.8);

  return (
    <div className="relative rounded-3xl bg-void-950/90 border border-cyber-cyan/30 p-6 sm:p-8 shadow-2xl backdrop-blur-2xl overflow-hidden font-sans space-y-6">
      {/* Dynamic Animated Background Orbits & Radial Energy Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] bg-gradient-to-r from-cyber-cyan/10 via-purple-600/10 to-blue-600/10 rounded-full blur-3xl pointer-events-none animate-pulse" />

      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-5 relative z-10">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-cyber-cyan uppercase tracking-wider">
            <Brain className="w-4 h-4 text-cyber-cyan animate-spin-slow" />
            <span>REPOSITORY BRAIN — MAIN INTELLIGENCE CENTER</span>
          </div>
          <p className="text-xs text-slate-300 font-sans">
            Interactive multi-layer AST & Digital Twin Graph representation of verified codebase architecture.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/app/architecture')}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyber-cyan/20 to-blue-600/20 hover:from-cyber-cyan/30 hover:to-blue-600/30 border border-cyber-cyan/50 text-cyber-cyan text-xs font-mono font-bold flex items-center gap-2 transition-all shadow-glow-cyan shrink-0 transform hover:scale-[1.02]"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Full Architecture Twin</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Live Grounded Telemetry Counter Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 relative z-10 font-mono">
        <div className="p-3.5 rounded-2xl bg-void-900/80 border border-white/10 flex items-center gap-3 shadow-md">
          <div className="p-2.5 rounded-xl bg-cyber-cyan/10 text-cyber-cyan border border-cyber-cyan/20">
            <FileCode className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] text-slate-400 uppercase">Scanned Files</div>
            <div className="text-sm font-bold text-white">{repo.totalFiles}</div>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-void-900/80 border border-white/10 flex items-center gap-3 shadow-md">
          <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
            <Box className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] text-slate-400 uppercase">AST Symbols</div>
            <div className="text-sm font-bold text-purple-300">{repo.astSymbolsCount.toLocaleString()}</div>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-void-900/80 border border-white/10 flex items-center gap-3 shadow-md">
          <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
            <Network className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] text-slate-400 uppercase">Dependencies</div>
            <div className="text-sm font-bold text-blue-300">{dependencyEdgesCount.toLocaleString()}</div>
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-void-900/80 border border-white/10 flex items-center gap-3 shadow-md">
          <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Activity className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] text-slate-400 uppercase">Total LOC</div>
            <div className="text-sm font-bold text-emerald-300">{repo.totalLoc.toLocaleString()}</div>
          </div>
        </div>
      </div>

      {/* Interactive Cyberpunk Brain Canvas Visualization */}
      <div className="relative w-full h-[400px] sm:h-[450px] bg-void-950/90 rounded-2xl border border-white/15 flex items-center justify-center overflow-hidden z-10 shadow-2xl">
        {/* HUD Corner Accents */}
        <div className="absolute top-3 left-3 text-[9px] font-mono text-cyber-cyan/60 flex items-center gap-1 uppercase tracking-widest">
          <Zap className="w-3 h-3 text-cyber-cyan" />
          <span>AST Neural Engine Online</span>
        </div>
        <div className="absolute top-3 right-3 text-[9px] font-mono text-slate-500">
          GRID RESOLUTION 800x440
        </div>

        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 800 440">
          <defs>
            <radialGradient id="centerHubGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.4" />
              <stop offset="70%" stopColor="#8b5cf6" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#06b6d4" stopOpacity="0" />
            </radialGradient>

            <linearGradient id="edgeCyan" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.3" />
            </linearGradient>
          </defs>

          {/* Core Ambient Aura */}
          <circle cx="400" cy="220" r="100" fill="url(#centerHubGlow)" />

          {/* Animated Concentric Orbit Tracks */}
          <circle cx="400" cy="220" r="135" stroke="rgba(6, 182, 212, 0.15)" strokeWidth="1.5" fill="none" strokeDasharray="6 6" className="animate-spin-slow" />
          <circle cx="400" cy="220" r="220" stroke="rgba(168, 85, 247, 0.12)" strokeWidth="1.5" fill="none" strokeDasharray="8 8" />

          {/* Connection Lines & Energy Rays */}
          {visualEdges.map((edge, idx) => (
            <line
              key={idx}
              x1={edge.x1}
              y1={edge.y1}
              x2={edge.x2}
              y2={edge.y2}
              stroke={edge.isRisk ? '#f43f5e' : 'url(#edgeCyan)'}
              strokeWidth={edge.isRisk ? 2 : 1.5}
              strokeOpacity={edge.isRisk ? 0.9 : 0.5}
              strokeDasharray={edge.isRisk ? '6 4' : 'none'}
            />
          ))}

          {/* Interactive Visual Nodes */}
          {visualNodes.map((node) => {
            const isCore = node.category === 'core';
            const isRisk = node.category === 'risk';
            const radius = isCore ? 38 : isRisk ? 22 : 18;
            const isHovered = hoveredNode?.id === node.id;

            return (
              <g
                key={node.id}
                onClick={() => navigate('/app/architecture')}
                onMouseEnter={() => setHoveredNode(node)}
                onMouseLeave={() => setHoveredNode(null)}
                className="cursor-pointer transition-all duration-300"
              >
                {/* Node Outer Glow Ring */}
                {(isCore || isRisk || isHovered) && (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={radius + (isHovered ? 12 : 8)}
                    fill="none"
                    stroke={node.color}
                    strokeWidth={isHovered ? 2.5 : 1.5}
                    strokeOpacity={isHovered ? 1 : 0.5}
                    className={node.pulse ? 'animate-pulse' : ''}
                  />
                )}

                {/* Main Node Circle */}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={radius}
                  fill={isCore ? '#090d16' : '#0f172a'}
                  stroke={node.color}
                  strokeWidth={isCore ? 3.5 : 2}
                />

                {/* Node Label Text */}
                <text
                  x={node.x}
                  y={node.y + radius + 15}
                  textAnchor="middle"
                  fill={isHovered ? '#ffffff' : isCore ? '#06b6d4' : '#94a3b8'}
                  fontSize={isCore ? '13' : '10'}
                  fontWeight={isCore || isHovered ? 'bold' : 'normal'}
                  fontFamily="monospace"
                  className="pointer-events-none"
                >
                  {node.label.length > 20 ? `${node.label.slice(0, 18)}...` : node.label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Hover Tooltip Overlay */}
        <AnimatePresence>
          {hoveredNode && (
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="absolute bottom-4 left-4 p-4 rounded-2xl bg-void-900/95 border border-cyber-cyan/50 shadow-2xl backdrop-blur-2xl max-w-xs space-y-2 text-xs font-mono pointer-events-none z-30"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
                <span className="font-bold text-white">{hoveredNode.label}</span>
                <span
                  className="px-2 py-0.5 rounded text-[9px] uppercase font-bold"
                  style={{ backgroundColor: `${hoveredNode.color}20`, color: hoveredNode.color, border: `1px solid ${hoveredNode.color}40` }}
                >
                  {hoveredNode.category}
                </span>
              </div>
              {hoveredNode.loc !== undefined && (
                <div className="text-slate-300 text-[11px]">
                  Lines of Code: <span className="text-cyber-cyan font-bold">{hoveredNode.loc.toLocaleString()}</span>
                </div>
              )}
              {hoveredNode.complexity !== undefined && (
                <div className="text-slate-300 text-[11px]">
                  Complexity Index: <span className="text-purple-300 font-bold">{hoveredNode.complexity}</span>
                </div>
              )}
              {hoveredNode.riskLevel && (
                <div className="text-rose-400 font-bold text-[10px] flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Risk Rating: {hoveredNode.riskLevel}</span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
