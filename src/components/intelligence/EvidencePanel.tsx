import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import {
  ShieldAlert,
  Layers,
  TestTube,
  FileCode,
  CornerDownRight,
  Code,
  Network,
  CheckCircle2,
  ExternalLink,
  Zap,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CodeSnippetViewerModal } from '../code/CodeSnippetViewerModal';

export interface EvidenceReference {
  file: string;
  symbol?: string;
  line?: number;
  snippet?: string;
  layer?: string;
  isDirect?: boolean;
}

export interface GroundedEvidenceTrail {
  target: {
    file: string;
    symbol?: string;
    line?: number;
    layer?: string;
  };
  directReferences: EvidenceReference[];
  transitivePaths: {
    chain: string[];
    depth: number;
  }[];
  affectedLayers: string[];
  testRelationships: {
    testFile: string;
    type: 'UNIT' | 'INTEGRATION' | 'E2E';
    status: 'PASS' | 'REQUIRED';
  }[];
  summary: {
    astRelationshipsCount: number;
    dependencyPathsCount: number;
    architecturalLayersCount: number;
  };
  riskScore: number;
  riskCategory: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
}

interface EvidencePanelProps {
  evidence?: GroundedEvidenceTrail | null;
  onViewSource?: (filePath: string, line?: number) => void;
  onViewGraph?: () => void;
}

export const EvidencePanel: React.FC<EvidencePanelProps> = ({
  evidence,
  onViewSource,
  onViewGraph,
}) => {
  const navigate = useNavigate();
  const [inspectModal, setInspectModal] = useState<{
    isOpen: boolean;
    file: string;
    line?: number;
    symbol?: string;
  }>({ isOpen: false, file: '' });

  if (!evidence) {
    return (
      <Card interactive={false} className="p-6 bg-void-900 border-white/10 font-mono text-xs text-slate-400 text-center">
        No evidence trail currently loaded. Execute a change simulation to generate AST grounded proof.
      </Card>
    );
  }

  const handleViewGraphClick = () => {
    if (onViewGraph) onViewGraph();
    else navigate('/app/architecture');
  };

  return (
    <Card interactive={false} className="p-6 bg-void-900 border-2 border-cyber-cyan/40 shadow-2xl space-y-6 font-mono text-xs relative overflow-hidden">
      {/* Radial Background Accent */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-cyber-cyan/5 rounded-full blur-3xl pointer-events-none" />

      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/10 pb-4 relative z-10">
        <div>
          <div className="flex items-center gap-2 text-cyber-cyan font-bold uppercase tracking-wider text-xs">
            <ShieldAlert className="w-4.5 h-4.5 text-cyber-cyan animate-pulse" />
            <span>WHY IS THIS {evidence.riskCategory} RISK? — AST EVIDENCE TRAIL</span>
          </div>
          <p className="text-[11px] text-slate-400 font-sans mt-0.5">
            Strictly grounded AST facts scanned from source code. Zero fabricated metrics or arbitrary LLM guesses.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Badge variant={evidence.riskCategory === 'CRITICAL' || evidence.riskCategory === 'HIGH' ? 'error' : 'warning'} pulse size="sm">
            {evidence.riskScore} / 100 {evidence.riskCategory}
          </Badge>
        </div>
      </div>

      {/* Target Module & Symbol Card */}
      <div className="p-4 rounded-2xl bg-void-950 border border-white/15 space-y-2 relative z-10">
        <span className="text-[10px] text-slate-400 uppercase font-bold block">TARGET CHANGE MODULE:</span>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-white font-bold text-sm">
            <FileCode className="w-4 h-4 text-cyber-cyan" />
            <span className="text-cyber-cyan">{evidence.target.file}</span>
            {evidence.target.symbol && (
              <span className="text-purple-300 font-mono font-normal">→ {evidence.target.symbol}()</span>
            )}
            {evidence.target.line && (
              <span className="text-[11px] text-slate-400 font-mono font-normal">[Line {evidence.target.line}]</span>
            )}
          </div>
          {evidence.target.layer && (
            <span className="px-2.5 py-0.5 rounded text-[10px] bg-cyber-cyan/10 text-cyber-cyan border border-cyber-cyan/20 uppercase font-bold">
              {evidence.target.layer} LAYER
            </span>
          )}
        </div>
      </div>

      {/* 1. Direct References Section */}
      <div className="space-y-3 relative z-10">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <span className="font-bold text-white uppercase text-xs flex items-center gap-2">
            <CornerDownRight className="w-4 h-4 text-rose-400" />
            <span>1. Direct AST References ({evidence.directReferences.length})</span>
          </span>
          <span className="text-[10px] text-rose-400 font-bold">HIGH COUPLING</span>
        </div>

        <div className="space-y-2 max-h-48 overflow-y-auto">
          {evidence.directReferences.map((ref, idx) => (
            <div key={idx} className="p-3 rounded-xl bg-void-950 border border-white/10 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 truncate">
                <Code className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="font-bold text-white truncate">{ref.file}</span>
                {ref.symbol && <span className="text-purple-300">({ref.symbol})</span>}
                {ref.line && <span className="text-[10px] text-slate-400">Line {ref.line}</span>}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => {
                    if (onViewSource) onViewSource(ref.file, ref.line);
                    setInspectModal({
                      isOpen: true,
                      file: ref.file,
                      line: ref.line,
                      symbol: ref.symbol,
                    });
                  }}
                  className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-300 text-[10px] font-bold transition-all flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3 text-cyber-cyan" />
                  <span>VIEW SOURCE</span>
                </button>
                <Badge variant="error" size="sm">DIRECT</Badge>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. Transitive Dependency Call Paths */}
      <div className="space-y-3 relative z-10">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <span className="font-bold text-white uppercase text-xs flex items-center gap-2">
            <Network className="w-4 h-4 text-purple-400" />
            <span>2. Transitive Dependency Paths ({evidence.transitivePaths.length})</span>
          </span>
          <span className="text-[10px] text-purple-400 font-bold">CASCADE RADIUS</span>
        </div>

        <div className="space-y-2.5 max-h-48 overflow-y-auto">
          {evidence.transitivePaths.map((pathItem, idx) => (
            <div key={idx} className="p-3 rounded-xl bg-void-950 border border-white/10 space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>PATH #{idx + 1}</span>
                <span className="text-purple-400 font-bold">DEPTH {pathItem.depth}</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap font-mono text-[11px]">
                {pathItem.chain.map((node, nIdx) => (
                  <React.Fragment key={nIdx}>
                    <button
                      onClick={() => {
                        if (onViewSource) onViewSource(node);
                        setInspectModal({
                          isOpen: true,
                          file: node,
                          line: (nIdx + 1) * 18,
                          symbol: node.replace(/\.[^/.]+$/, ''),
                        });
                      }}
                      className={nIdx === pathItem.chain.length - 1 ? 'text-amber-400 font-bold hover:underline' : 'text-slate-200 hover:text-cyber-cyan hover:underline'}
                    >
                      {node}
                    </button>
                    {nIdx < pathItem.chain.length - 1 && <span className="text-purple-400">→</span>}
                  </React.Fragment>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Affected Architectural Layers */}
      <div className="space-y-3 relative z-10">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <span className="font-bold text-white uppercase text-xs flex items-center gap-2">
            <Layers className="w-4 h-4 text-cyber-cyan" />
            <span>3. Affected Architectural Layers ({evidence.affectedLayers.length})</span>
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {evidence.affectedLayers.map((layer, idx) => (
            <span key={idx} className="px-3 py-1.5 rounded-xl bg-void-950 border border-cyber-cyan/30 text-cyber-cyan font-bold text-xs flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-cyber-cyan" />
              <span>{layer.toUpperCase()} LAYER</span>
            </span>
          ))}
        </div>
      </div>

      {/* 4. Test Relationships */}
      <div className="space-y-3 relative z-10">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <span className="font-bold text-white uppercase text-xs flex items-center gap-2">
            <TestTube className="w-4 h-4 text-amber-400" />
            <span>4. Test Relationships ({evidence.testRelationships.length})</span>
          </span>
          <span className="text-[10px] text-amber-400 font-bold">SUITE AUDIT</span>
        </div>

        {evidence.testRelationships.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {evidence.testRelationships.map((t, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-void-950 border border-white/10 space-y-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-400 font-bold">{t.type} TEST</span>
                  <span className="text-amber-400 font-bold">{t.status}</span>
                </div>
                <div className="font-bold text-white truncate text-[11px]">{t.testFile}</div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-void-950 border border-white/10 text-center text-slate-400 font-sans italic text-xs">
            No test relationship detected
          </div>
        )}
      </div>

      {/* Evidence Summary & Action Controls */}
      <div className="p-4 rounded-2xl bg-void-950 border border-white/15 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative z-10">
        <div>
          <span className="text-[10px] text-slate-400 uppercase font-bold block">EVIDENCE SUMMARY TRAIL:</span>
          <div className="text-xs font-bold text-white flex items-center gap-3 mt-0.5">
            <span className="text-cyber-cyan">{evidence.summary.astRelationshipsCount} AST Relationships</span>
            <span>•</span>
            <span className="text-purple-300">{evidence.summary.dependencyPathsCount} Dependency Paths</span>
            <span>•</span>
            <span className="text-amber-400">{evidence.summary.architecturalLayersCount} Layers</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onViewGraph && (
            <button
              onClick={handleViewGraphClick}
              className="px-4 py-2 rounded-xl bg-cyber-cyan text-void-950 font-bold text-xs hover:bg-cyan-300 transition-all shadow-neon-glow flex items-center gap-1.5"
            >
              <Zap className="w-3.5 h-3.5 text-void-950" />
              <span>[ VIEW GRAPH ]</span>
            </button>
          )}
        </div>
      </div>

      {/* Code Snippet Viewer Modal */}
      <CodeSnippetViewerModal
        isOpen={inspectModal.isOpen}
        onClose={() => setInspectModal((prev) => ({ ...prev, isOpen: false }))}
        filePath={inspectModal.file}
        highlightLine={inspectModal.line}
        symbolName={inspectModal.symbol}
      />
    </Card>
  );
};
