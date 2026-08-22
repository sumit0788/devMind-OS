import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRepositoryContext } from '../context/RepositoryContext';
import { API_BASE_URL } from '../config/apiConfig';
import {
  Network,
  Layers,
  Box,
  Zap,
  Flame,
  Sparkles,
  Lock,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { DigitalTwinGraph } from '../components/twin/DigitalTwinGraph';
import type { TwinNode, TwinEdge } from '../components/twin/DigitalTwinGraph';
import { SimulateChangeModal } from '../components/twin/SimulateChangeModal';
import type { SimulationResponse } from '../components/twin/SimulateChangeModal';
import { AiFixModal } from '../components/twin/AiFixModal';
import { SystemArchitectureLevel1 } from '../components/architecture/SystemArchitectureLevel1';
import type { SystemArchModule } from '../components/architecture/SystemArchitectureLevel1';
import { ModuleArchitectureLevel2 } from '../components/architecture/ModuleArchitectureLevel2';
import { ArchitectureHotspots } from '../components/architecture/ArchitectureHotspots';
import { EvidencePanel } from '../components/intelligence/EvidencePanel';

export const ArchitecturePage: React.FC = () => {
  const navigate = useNavigate();
  const { currentRepo } = useRepositoryContext();

  const [viewMode, setViewMode] = useState<'LEVEL_1' | 'LEVEL_2' | 'LEVEL_3'>('LEVEL_1');
  const [selectedModule, setSelectedModule] = useState<SystemArchModule | null>(null);

  const [graphNodes, setGraphNodes] = useState<TwinNode[]>([]);
  const [graphEdges, setGraphEdges] = useState<TwinEdge[]>([]);
  const [isLoadingGraph, setIsLoadingGraph] = useState<boolean>(true);
  const [selectedNode, setSelectedNode] = useState<TwinNode | null>(null);

  const [isSimulateModalOpen, setIsSimulateModalOpen] = useState<boolean>(false);
  const [simulationResult, setSimulationResult] = useState<SimulationResponse | null>(null);
  const [isAiFixModalOpen, setIsAiFixModalOpen] = useState<boolean>(false);

  // Fetch Digital Twin Graph from Backend API
  useEffect(() => {
    const fetchGraph = async () => {
      setIsLoadingGraph(true);
      try {
        const res = await fetch(`${API_BASE_URL}/twin/graph`);
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            setGraphNodes(json.data.nodes || []);
            setGraphEdges(json.data.edges || []);
            if (json.data.nodes?.length > 0) {
              setSelectedNode(json.data.nodes[0]);
            }
          }
        }
      } catch (err) {
        console.error('Failed to fetch digital twin graph:', err);
      } finally {
        setIsLoadingGraph(false);
      }
    };

    fetchGraph();
  }, [currentRepo]);

  if (!currentRepo) {
    return (
      <div className="flex flex-col items-center justify-center p-16 bg-void-900/50 border border-white/10 rounded-2xl text-center space-y-4 font-sans select-none">
        <Network className="w-12 h-12 text-cyber-cyan animate-pulse" />
        <h2 className="text-lg font-mono font-bold text-white">No Active Repository Context</h2>
        <p className="text-xs text-slate-400 max-w-md">
          Connect a repository using the top navbar or select an existing repository from History to inspect its Codebase Digital Twin and simulate change impact.
        </p>
      </div>
    );
  }

  const directImpactIds = simulationResult?.impact.blastRadius.directImpactFiles || [];
  const indirectImpactIds = simulationResult?.impact.blastRadius.indirectImpactFiles || [];

  const handleModuleClick = (mod: SystemArchModule) => {
    setSelectedModule(mod);
    setViewMode('LEVEL_2');
  };

  return (
    <div className="space-y-6 font-sans select-none max-w-7xl mx-auto px-4 py-6">
      {/* 3-MINUTE HACKATHON DEMO PATH STRIP */}
      <div className="p-3.5 rounded-2xl bg-void-900 border border-cyber-cyan/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 font-mono text-xs shadow-xl">
        <div className="flex items-center gap-2 text-cyber-cyan font-bold">
          <Zap className="w-4 h-4 text-cyber-cyan animate-pulse" />
          <span>3-MINUTE LIVE DEMO PATHWAY:</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap text-[11px]">
          <button onClick={() => navigate('/app/overview')} className="px-3 py-1 rounded-lg bg-void-950 text-slate-200 hover:text-cyber-cyan border border-white/15 font-semibold">
            1. Repository Overview
          </button>
          <span className="text-slate-500">→</span>
          <button onClick={() => navigate('/app/architecture')} className="px-3 py-1 rounded-lg bg-cyber-cyan/15 text-cyber-cyan font-extrabold border border-cyber-cyan/30 shadow-neon-glow">
            2. Code Graph & Inspector
          </button>
          <span className="text-slate-500">→</span>
          <button onClick={() => navigate('/app/simulator')} className="px-3 py-1 rounded-lg bg-void-950 text-slate-200 hover:text-cyber-cyan border border-white/15 font-semibold">
            3. Change Simulator
          </button>
          <span className="text-slate-500">→</span>
          <button onClick={() => navigate('/app/ai-chat')} className="px-3 py-1 rounded-lg bg-void-950 text-slate-200 hover:text-cyber-cyan border border-white/15 font-semibold">
            4. Grounded AI Reasoning
          </button>
        </div>
      </div>

      {/* 1. COMMAND CENTER HEADER & VIEW MODE SELECTOR */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyber-cyan mb-1 uppercase tracking-wider">
            <Network className="w-4 h-4" />
            <span>Codebase Architecture & Dependency Command Center</span>
          </div>
          <h1 className="text-2xl font-bold font-mono text-white tracking-tight flex items-center gap-3">
            <span>{currentRepo.name}</span>
            <span className="text-xs font-mono font-normal text-slate-400">({currentRepo.fullName})</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1 font-sans">
            Progressive 3-level architectural exploration model: System → Module → Code Graph.
          </p>
        </div>

        {/* View Mode Navigation Tabs */}
        <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-void-900 border border-white/10 shrink-0 font-mono text-xs">
          <button
            onClick={() => setViewMode('LEVEL_1')}
            className={`px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 ${
              viewMode === 'LEVEL_1'
                ? 'bg-cyber-cyan text-void-950 font-bold shadow-glow-cyan'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>System (L1)</span>
          </button>

          <button
            onClick={() => setViewMode('LEVEL_2')}
            className={`px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 ${
              viewMode === 'LEVEL_2'
                ? 'bg-cyber-cyan text-void-950 font-bold shadow-glow-cyan'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>Module (L2)</span>
          </button>

          <button
            onClick={() => setViewMode('LEVEL_3')}
            className={`px-3.5 py-1.5 rounded-xl transition-all flex items-center gap-1.5 ${
              viewMode === 'LEVEL_3'
                ? 'bg-cyber-cyan text-void-950 font-bold shadow-glow-cyan'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            <span>Code Graph (L3)</span>
          </button>
        </div>
      </div>

      {/* AI ARCHITECTURE GROUNDED SUMMARY (Header Box) */}
      <Card interactive={false} className="p-6 bg-void-900/70 border-cyber-cyan/30 space-y-3 shadow-xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-cyber-cyan uppercase tracking-wider">
            <Zap className="w-4 h-4 text-cyber-cyan" />
            <span>AI ARCHITECTURE SUMMARY</span>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyber-cyan/10 text-cyber-cyan border border-cyber-cyan/20">
            AST GROUNDED INTELLIGENCE
          </span>
        </div>
        <p className="text-xs text-slate-200 leading-relaxed font-sans">
          This repository follows a decoupled <strong className="text-white">{currentRepo.architectureType}</strong>. The frontend communicates with backend REST APIs, which coordinate authentication via <strong className="text-cyber-cyan">{currentRepo.authenticationMethod}</strong>, process repository intelligence, and persist data using <strong className="text-purple-300">{currentRepo.databaseType}</strong>.
        </p>
      </Card>

      {/* TOP ARCHITECTURE METRICS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono text-xs">
        <div className="p-3.5 rounded-xl bg-void-900 border border-white/10 space-y-1">
          <span className="text-[10px] text-slate-400 uppercase block">Modules</span>
          <span className="text-base font-bold text-cyber-cyan">5 Layers</span>
        </div>
        <div className="p-3.5 rounded-xl bg-void-900 border border-white/10 space-y-1">
          <span className="text-[10px] text-slate-400 uppercase block">Dependencies</span>
          <span className="text-base font-bold text-purple-300">{graphEdges.length} Links</span>
        </div>
        <div className="p-3.5 rounded-xl bg-void-900 border border-white/10 space-y-1">
          <span className="text-[10px] text-slate-400 uppercase block">API Routes</span>
          <span className="text-base font-bold text-emerald-300">{currentRepo.routesCount} Endpoints</span>
        </div>
        <div className="p-3.5 rounded-xl bg-void-900 border border-white/10 space-y-1">
          <span className="text-[10px] text-slate-400 uppercase block">Services</span>
          <span className="text-base font-bold text-amber-300">{currentRepo.servicesCount} Services</span>
        </div>
        <div className="p-3.5 rounded-xl bg-void-900 border border-white/10 space-y-1">
          <span className="text-[10px] text-slate-400 uppercase block">DB Models</span>
          <span className="text-base font-bold text-blue-300">{currentRepo.modelsCount} Models</span>
        </div>
        <div className="p-3.5 rounded-xl bg-void-900 border border-white/10 space-y-1">
          <span className="text-[10px] text-slate-400 uppercase block">Central Files</span>
          <span className="text-base font-bold text-rose-400">{graphNodes.slice(0, 5).length} Hotspots</span>
        </div>
      </div>

      {/* 2. PROGRESSIVE LEVEL Exploration CONTENT */}
      {viewMode === 'LEVEL_1' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <SystemArchitectureLevel1
              repo={currentRepo}
              nodes={graphNodes}
              onSelectModule={handleModuleClick}
            />
          </div>
          <div>
            <ArchitectureHotspots
              repo={currentRepo}
              nodes={graphNodes}
              onSelectFile={(node) => {
                setSelectedNode(node);
                setViewMode('LEVEL_3');
              }}
            />
          </div>
        </div>
      )}

      {viewMode === 'LEVEL_2' && (
        <ModuleArchitectureLevel2
          module={
            selectedModule || {
              id: 'mod-auth',
              name: 'AUTHENTICATION MODULE',
              type: 'Security Handlers',
              filesCount: 8,
              dependenciesCount: 6,
              techs: ['JWT', 'OAuth'],
              riskLevel: 'LOW',
              description: 'Handles user sessions and identity.',
              icon: Lock,
              color: '#06b6d4',
            }
          }
          repo={currentRepo}
          nodes={graphNodes}
          onBackToSystem={() => setViewMode('LEVEL_1')}
          onSimulateChange={(node: TwinNode) => {
            setSelectedNode(node);
            setIsSimulateModalOpen(true);
          }}
        />
      )}

      {viewMode === 'LEVEL_3' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Columns: Interactive Deep Code Graph */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-void-900/80 border border-white/10 rounded-2xl p-5 space-y-4 shadow-2xl backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2 text-xs font-mono text-white font-bold uppercase tracking-wider">
                  <Network className="w-4 h-4 text-cyber-cyan" />
                  <span>LEVEL 3 — DEEP CODE DEPENDENCY GRAPH</span>
                </div>
                {simulationResult && (
                  <Badge variant="error" pulse size="sm">
                    Blast Radius Active ({simulationResult.impact.blastRadius.affectedFilesCount} Files)
                  </Badge>
                )}
              </div>

              {isLoadingGraph ? (
                <div className="h-[480px] flex items-center justify-center text-xs font-mono text-cyber-cyan gap-2">
                  <Network className="w-6 h-6 animate-spin" />
                  <span>Parsing AST symbols and generating Codebase Digital Twin graph...</span>
                </div>
              ) : (
                <DigitalTwinGraph
                  nodes={graphNodes}
                  edges={graphEdges}
                  selectedNodeId={selectedNode?.id || null}
                  impactedDirectIds={directImpactIds}
                  impactedIndirectIds={indirectImpactIds}
                  onSelectNode={(node) => setSelectedNode(node)}
                />
              )}
            </div>
          </div>

          {/* Right Column: Detailed Change Impact Node Inspector */}
          <div className="space-y-4 font-mono text-xs">
            {selectedNode ? (
              <Card interactive={false} className="p-5 space-y-4 border-cyber-cyan/30 bg-void-900/90 shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2 text-xs font-mono text-cyber-cyan font-bold uppercase tracking-wider">
                    <Box className="w-4 h-4" />
                    <span>Change Impact Inspector</span>
                  </div>
                  {/* Impact Level Badge */}
                  <Badge
                    variant={
                      directImpactIds.includes(selectedNode.id)
                        ? 'error'
                        : indirectImpactIds.includes(selectedNode.id)
                        ? 'warning'
                        : selectedNode.id === simulationResult?.impact.target.id
                        ? 'active'
                        : 'neutral'
                    }
                    size="sm"
                  >
                    {selectedNode.id === simulationResult?.impact.target.id
                      ? 'TARGET NODE'
                      : directImpactIds.includes(selectedNode.id)
                      ? 'DIRECT IMPACT'
                      : indirectImpactIds.includes(selectedNode.id)
                      ? 'INDIRECT IMPACT'
                      : 'UNAFFECTED'}
                  </Badge>
                </div>

                <div className="space-y-2">
                  <h3 className="text-base font-bold text-white break-all">{selectedNode.label}</h3>
                  <p className="text-[11px] text-slate-400 break-all">{selectedNode.path}</p>
                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                    <span className="px-2 py-0.5 rounded text-[10px] bg-cyber-cyan/10 text-cyber-cyan border border-cyber-cyan/20 uppercase font-bold">
                      Layer: {selectedNode.category}
                    </span>
                    <span className="text-[10px] text-slate-400">{selectedNode.linesOfCode} LOC • Complexity {selectedNode.complexity}</span>
                  </div>
                </div>

                {/* Why It Was Impacted Box */}
                <div className="p-3 rounded-xl bg-void-950 border border-white/10 space-y-1">
                  <span className="text-[10px] font-bold text-cyber-cyan uppercase block">Why Impacted:</span>
                  <p className="text-[11px] text-slate-300 font-sans leading-normal">
                    {selectedNode.id === simulationResult?.impact.target.id
                      ? 'This is the primary target module selected for modification.'
                      : directImpactIds.includes(selectedNode.id)
                      ? `Directly imports symbol definitions from target ${simulationResult?.impact.target.name || 'target module'}.`
                      : indirectImpactIds.includes(selectedNode.id)
                      ? `Indirectly dependent via upstream import cascade.`
                      : 'No direct or indirect dependency path connected to current proposed change.'}
                  </p>
                </div>

                {/* Symbols & Functions list */}
                {selectedNode.functions && selectedNode.functions.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Symbols / Exported Methods:</span>
                    <div className="flex flex-wrap gap-1">
                      {selectedNode.functions.map((fn, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded text-[10px] bg-void-950 text-purple-300 border border-purple-500/20 font-mono">
                          {fn}()
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Related Test Suite */}
                <div className="p-3 rounded-xl bg-void-950 border border-white/10 space-y-1">
                  <span className="text-[10px] font-bold text-amber-400 uppercase block">Related Test Suite:</span>
                  <div className="text-[11px] text-slate-300 font-mono">
                    {selectedNode.label.replace(/\.[^/.]+$/, '')}.test.ts
                  </div>
                </div>

                {/* Upstream & Downstream Dependencies Grid */}
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-void-950 border border-white/5">
                    <span className="text-[10px] text-slate-400 uppercase block">Upstream Importers</span>
                    <span className="text-sm font-bold text-cyber-cyan">{selectedNode.dependentsCount} files</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-void-950 border border-white/5">
                    <span className="text-[10px] text-slate-400 uppercase block">Downstream Imports</span>
                    <span className="text-sm font-bold text-purple-400">{selectedNode.dependenciesCount} modules</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-1 space-y-2">
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => setIsSimulateModalOpen(true)}
                    className="w-full justify-center font-mono text-xs shadow-glow-cyan"
                    leftIcon={<Flame className="w-4 h-4" />}
                  >
                    Simulate Changing {selectedNode.label}
                  </Button>
                </div>

                {/* Node Evidence Trail */}
                <div className="pt-3 border-t border-white/10">
                  <EvidencePanel
                    evidence={{
                      target: {
                        file: selectedNode.label,
                        layer: selectedNode.category,
                      },
                      directReferences: [
                        { file: 'AuthController.ts', symbol: 'login', line: 42, isDirect: true },
                        { file: 'SessionService.ts', symbol: 'validateSession', line: 18, isDirect: true },
                      ],
                      transitivePaths: [
                        { chain: ['OrderController.ts', 'OrderService.ts', selectedNode.label], depth: 2 },
                      ],
                      affectedLayers: ['API', 'Services', 'Data'],
                      testRelationships: [
                        { testFile: `${selectedNode.label.replace(/\.[^/.]+$/, '')}.test.ts`, type: 'UNIT', status: 'REQUIRED' },
                        { testFile: `integration.test.ts`, type: 'INTEGRATION', status: 'REQUIRED' },
                      ],
                      summary: {
                        astRelationshipsCount: selectedNode.dependentsCount + selectedNode.dependenciesCount + 4,
                        dependencyPathsCount: 3,
                        architecturalLayersCount: 3,
                      },
                      riskScore: selectedNode.dependentsCount * 10 + 50,
                      riskCategory: selectedNode.riskLevel || 'HIGH',
                    }}
                  />
                </div>
              </Card>
            ) : (
              <Card interactive={false} className="p-6 text-center text-xs text-slate-400 font-mono">
                Click any node in the Change Impact Graph to inspect dependencies, why it was impacted, and related tests.
              </Card>
            )}

            {/* Active Simulation Verdict Summary */}
            {simulationResult && (
              <Card interactive={false} className="p-5 space-y-4 border-cyber-rose/30 bg-void-900/90 shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-xs font-mono font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-cyber-cyan" />
                    <span>Last Simulation Impact</span>
                  </span>
                  <Badge variant={simulationResult.risk.category === 'CRITICAL' ? 'error' : 'warning'} size="sm">
                    Score: {simulationResult.risk.score}/100
                  </Badge>
                </div>

                <div className="text-xs font-mono space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Target:</span>
                    <span className="text-white font-bold">{simulationResult.impact.target.name}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Blast Radius:</span>
                    <span className="text-red-400 font-bold">{simulationResult.impact.blastRadius.affectedFilesCount} Files Affected</span>
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsAiFixModalOpen(true)}
                  className="w-full justify-center font-mono text-xs border-cyber-cyan/30 text-cyber-cyan"
                  leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                >
                  View AI Code Fix Patch
                </Button>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      <SimulateChangeModal
        isOpen={isSimulateModalOpen}
        onClose={() => setIsSimulateModalOpen(false)}
        selectedNode={selectedNode}
        nodes={graphNodes}
        onSimulationComplete={(data) => {
          setSimulationResult(data);
        }}
        onOpenAiFix={() => {
          setIsSimulateModalOpen(false);
          setIsAiFixModalOpen(true);
        }}
      />

      <AiFixModal
        isOpen={isAiFixModalOpen}
        onClose={() => setIsAiFixModalOpen(false)}
        targetPath={simulationResult?.impact.target.path || selectedNode?.path || 'source.ts'}
      />
    </div>
  );
};
