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
  relationship?: string;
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

  affectedRoutes?: EvidenceReference[];

  transitivePaths: {
    chain: string[];
    depth: number;
    evidence?: EvidenceReference[];
  }[];

  affectedLayers: string[];

  testRelationships: {
    testFile: string;
    type: 'UNIT' | 'INTEGRATION' | 'E2E';
    status: 'PASS' | 'REQUIRED';
    line?: number;
    snippet?: string;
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
  }>({
    isOpen: false,
    file: '',
  });

  if (!evidence) {
    return (
      <Card
        interactive={false}
        className="p-6 bg-void-900 border-white/10 font-mono text-xs text-slate-400 text-center"
      >
        No evidence trail currently loaded. Execute a change simulation to
        generate AST grounded proof.
      </Card>
    );
  }

  const handleViewGraphClick = () => {
    if (onViewGraph) {
      onViewGraph();
    } else {
      navigate('/app/architecture');
    }
  };

  const openSource = (
    file: string,
    line?: number,
    symbol?: string,
  ) => {
    if (onViewSource) {
      onViewSource(file, line);
    }

    setInspectModal({
      isOpen: true,
      file,
      line,
      symbol,
    });
  };

  return (
    <Card
      interactive={false}
      className="p-6 bg-void-900 border-2 border-cyber-cyan/40 shadow-2xl space-y-7 font-mono text-xs relative"
    >
      {/* Background decoration */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-cyber-cyan/5 rounded-full blur-3xl pointer-events-none" />

      {/* ========================================================= */}
      {/* HEADER */}
      {/* ========================================================= */}

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-white/10 pb-5 relative z-10">
        <div>
          <div className="flex items-center gap-2 text-cyber-cyan font-bold uppercase tracking-wider text-xs">
            <ShieldAlert className="w-4 h-4 text-cyber-cyan" />

            <span>
              WHY IS THIS {evidence.riskCategory} RISK? — AST EVIDENCE TRAIL
            </span>
          </div>

          <p className="text-[11px] text-slate-400 font-sans mt-1">
            Strictly grounded AST facts scanned from source code. Zero
            fabricated metrics or arbitrary LLM guesses.
          </p>
        </div>

        <Badge
          variant={
            evidence.riskCategory === 'CRITICAL' ||
            evidence.riskCategory === 'HIGH'
              ? 'error'
              : 'warning'
          }
          pulse
          size="sm"
        >
          {evidence.riskScore} / 100 {evidence.riskCategory}
        </Badge>
      </div>

      {/* ========================================================= */}
      {/* TARGET */}
      {/* ========================================================= */}

      <div className="p-4 rounded-2xl bg-void-950 border border-white/15 relative z-10">
        <span className="text-[10px] text-slate-400 uppercase font-bold block mb-2">
          TARGET CHANGE MODULE
        </span>

        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-2 text-white font-bold text-sm min-w-0">
            <FileCode className="w-4 h-4 text-cyber-cyan shrink-0 mt-0.5" />

            <div className="min-w-0">
              <div className="text-cyber-cyan break-all">
                {evidence.target.file}
              </div>

              <div className="flex items-center gap-2 flex-wrap mt-1">
                {evidence.target.symbol && (
                  <span className="text-purple-300 font-normal">
                    → {evidence.target.symbol}()
                  </span>
                )}

                {evidence.target.line && (
                  <span className="text-[11px] text-slate-400 font-normal">
                    [Line {evidence.target.line}]
                  </span>
                )}
              </div>
            </div>
          </div>

          {evidence.target.layer && (
            <span className="px-2.5 py-1 rounded-lg text-[10px] bg-cyber-cyan/10 text-cyber-cyan border border-cyber-cyan/20 uppercase font-bold shrink-0">
              {evidence.target.layer} LAYER
            </span>
          )}
        </div>
      </div>

      {/* ========================================================= */}
      {/* DIRECT REFERENCES */}
      {/* ========================================================= */}

      <section className="space-y-3 relative z-10">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-2">
          <span className="font-bold text-white uppercase text-xs flex items-center gap-2">
            <CornerDownRight className="w-4 h-4 text-rose-400" />

            <span>
              1. Direct AST References ({evidence.directReferences.length})
            </span>
          </span>

          <span className="text-[10px] text-rose-400 font-bold">
            HIGH COUPLING
          </span>
        </div>

        {evidence.directReferences.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {evidence.directReferences.map((ref, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-void-950 border border-white/10 hover:border-rose-400/30 transition-all"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-start gap-2">
                      <Code className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />

                      <div className="min-w-0">
                        <div className="font-bold text-white break-all">
                          {ref.file}
                        </div>

                        <div className="flex items-center gap-2 flex-wrap mt-1">
                          {ref.symbol && (
                            <span className="text-purple-300">
                              ({ref.symbol})
                            </span>
                          )}

                          {ref.line && (
                            <span className="text-[10px] text-slate-400">
                              Line {ref.line}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {(ref.relationship || ref.snippet) && (
                      <div className="mt-2 text-[10px] text-slate-400 font-sans break-words leading-relaxed">
                        {ref.relationship || ref.snippet}
                      </div>
                    )}
                  </div>

                  <Badge variant="error" size="sm">
                    DIRECT
                  </Badge>
                </div>

                <button
                  onClick={() =>
                    openSource(ref.file, ref.line, ref.symbol)
                  }
                  className="mt-3 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-[10px] font-bold transition-all flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3 h-3 text-cyber-cyan" />
                  VIEW SOURCE
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-void-950 border border-white/10 text-center text-slate-500">
            No direct AST references detected.
          </div>
        )}
      </section>

      {/* ========================================================= */}
      {/* AFFECTED ROUTES */}
      {/* NO INTERNAL SCROLL */}
      {/* ========================================================= */}

      {evidence.affectedRoutes &&
        evidence.affectedRoutes.length > 0 && (
          <section className="space-y-3 relative z-10">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-2">
              <span className="font-bold text-white uppercase text-xs flex items-center gap-2">
                <Network className="w-4 h-4 text-cyber-cyan" />

                <span>
                  Affected Routes ({evidence.affectedRoutes.length})
                </span>
              </span>

              <span className="text-[10px] text-cyber-cyan font-bold">
                API IMPACT
              </span>
            </div>

            {/* IMPORTANT:
                No max-height.
                No overflow-y-auto.
                The entire page grows naturally.
            */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {evidence.affectedRoutes.map((route, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl bg-void-950 border border-cyber-cyan/20 hover:border-cyber-cyan/50 transition-all"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-bold text-cyber-cyan break-words leading-relaxed">
                        {route.relationship || route.file}
                      </div>

                      <div className="text-[10px] text-slate-500 mt-1 break-all">
                        {route.file}
                        {route.line ? `:${route.line}` : ''}
                      </div>
                    </div>

                    <span className="px-2 py-1 rounded-md bg-cyber-cyan/10 border border-cyber-cyan/20 text-cyber-cyan text-[9px] font-bold shrink-0">
                      ROUTE
                    </span>
                  </div>

                  {route.snippet && (
                    <div className="mt-3 p-2.5 rounded-lg bg-black/30 border border-white/5 text-[10px] text-slate-400 font-sans break-words leading-relaxed">
                      {route.snippet}
                    </div>
                  )}

                  <button
                    onClick={() =>
                      openSource(route.file, route.line)
                    }
                    className="mt-3 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-[10px] font-bold transition-all flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3 h-3 text-cyber-cyan" />
                    VIEW SOURCE
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

      {/* ========================================================= */}
      {/* TRANSITIVE DEPENDENCY PATHS */}
      {/* NO INTERNAL SCROLL */}
      {/* ========================================================= */}

      <section className="space-y-3 relative z-10">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-2">
          <span className="font-bold text-white uppercase text-xs flex items-center gap-2">
            <Network className="w-4 h-4 text-purple-400" />

            <span>
              2. Transitive Dependency Paths (
              {evidence.transitivePaths.length}
              )
            </span>
          </span>

          <span className="text-[10px] text-purple-400 font-bold">
            CASCADE RADIUS
          </span>
        </div>

        {evidence.transitivePaths.length > 0 ? (
          <div className="grid grid-cols-1 gap-3">
            {evidence.transitivePaths.map((pathItem, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-void-950 border border-purple-400/20 hover:border-purple-400/50 transition-all"
              >
                {/* Path header */}
                <div className="flex items-center justify-between gap-3 mb-3">
                  <span className="text-[10px] text-slate-400 font-bold">
                    PATH #{idx + 1}
                  </span>

                  <span className="px-2.5 py-1 rounded-md bg-purple-400/10 border border-purple-400/20 text-purple-300 text-[10px] font-bold">
                    DEPTH {pathItem.depth}
                  </span>
                </div>

                {/* Dependency chain */}
                <div className="p-3 rounded-lg bg-black/30 border border-white/5">
                  <div className="flex flex-wrap items-center gap-2 leading-relaxed">
                    {pathItem.chain.map((node, nIdx) => {
                      const isLast =
                        nIdx === pathItem.chain.length - 1;

                      return (
                        <React.Fragment key={nIdx}>
                          <button
                            onClick={() =>
                              openSource(
                                node,
                                undefined,
                                node.replace(/\.[^/.]+$/, ''),
                              )
                            }
                            className={`
                              px-2.5 py-1.5 rounded-lg border text-[11px]
                              break-all transition-all
                              ${
                                isLast
                                  ? 'bg-amber-400/10 border-amber-400/30 text-amber-300 font-bold hover:bg-amber-400/20'
                                  : 'bg-white/5 border-white/10 text-slate-200 hover:border-cyber-cyan/40 hover:text-cyber-cyan'
                              }
                            `}
                          >
                            {node}
                          </button>

                          {!isLast && (
                            <span className="text-purple-400 font-bold">
                              →
                            </span>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>

                {/* Evidence */}
                {pathItem.evidence &&
                  pathItem.evidence.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {pathItem.evidence.map((item, evidenceIdx) => (
                        <div
                          key={evidenceIdx}
                          className="p-3 rounded-lg bg-white/[0.02] border border-white/5"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-[10px] text-slate-400 break-all">
                                {item.file}
                                {item.line
                                  ? `:${item.line}`
                                  : ''}
                              </div>

                              {item.relationship && (
                                <div className="mt-1 text-[10px] text-slate-300 font-sans break-words">
                                  {item.relationship}
                                </div>
                              )}

                              {item.snippet && (
                                <div className="mt-1 text-[10px] text-slate-500 font-sans break-words">
                                  {item.snippet}
                                </div>
                              )}
                            </div>

                            <button
                              onClick={() =>
                                openSource(
                                  item.file,
                                  item.line,
                                  item.symbol,
                                )
                              }
                              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[9px] font-bold text-slate-300 shrink-0"
                            >
                              SOURCE
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-void-950 border border-white/10 text-center text-slate-500">
            No transitive dependency paths detected.
          </div>
        )}
      </section>

      {/* ========================================================= */}
      {/* ARCHITECTURAL LAYERS */}
      {/* ========================================================= */}

      <section className="space-y-3 relative z-10">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <span className="font-bold text-white uppercase text-xs flex items-center gap-2">
            <Layers className="w-4 h-4 text-cyber-cyan" />

            <span>
              3. Affected Architectural Layers (
              {evidence.affectedLayers.length}
              )
            </span>
          </span>
        </div>

        {evidence.affectedLayers.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {evidence.affectedLayers.map((layer, idx) => (
              <div
                key={idx}
                className="px-3 py-2.5 rounded-xl bg-void-950 border border-cyber-cyan/30 text-cyber-cyan font-bold text-xs flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />

                <span className="break-words">
                  {layer.toUpperCase()} LAYER
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-void-950 border border-white/10 text-center text-slate-500">
            No architectural layers affected.
          </div>
        )}
      </section>

      {/* ========================================================= */}
      {/* TEST RELATIONSHIPS */}
      {/* ========================================================= */}

      <section className="space-y-3 relative z-10">
        <div className="flex items-center justify-between border-b border-white/10 pb-2">
          <span className="font-bold text-white uppercase text-xs flex items-center gap-2">
            <TestTube className="w-4 h-4 text-amber-400" />

            <span>
              4. Test Relationships (
              {evidence.testRelationships.length}
              )
            </span>
          </span>

          <span className="text-[10px] text-amber-400 font-bold">
            SUITE AUDIT
          </span>
        </div>

        {evidence.testRelationships.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {evidence.testRelationships.map((t, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-void-950 border border-white/10"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 font-bold text-[10px]">
                    {t.type} TEST
                  </span>

                  <span className="text-amber-400 font-bold text-[10px]">
                    {t.status}
                  </span>
                </div>

                <div className="font-bold text-white break-all text-[11px] mt-2">
                  {t.testFile}
                </div>

                {t.line && (
                  <div className="text-[10px] text-slate-500 mt-1">
                    Line {t.line}
                  </div>
                )}

                {t.snippet && (
                  <div className="text-[10px] text-slate-400 mt-2 font-sans break-words leading-relaxed">
                    {t.snippet}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-void-950 border border-white/10 text-center text-slate-400 font-sans italic text-xs">
            No test relationship detected
          </div>
        )}
      </section>

      {/* ========================================================= */}
      {/* SUMMARY */}
      {/* ========================================================= */}

      <div className="p-4 rounded-2xl bg-void-950 border border-white/15 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 relative z-10">
        <div>
          <span className="text-[10px] text-slate-400 uppercase font-bold block">
            EVIDENCE SUMMARY TRAIL
          </span>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs font-bold">
            <span className="text-cyber-cyan">
              {evidence.summary.astRelationshipsCount} AST Relationships
            </span>

            <span className="text-slate-600">•</span>

            <span className="text-purple-300">
              {evidence.summary.dependencyPathsCount} Dependency Paths
            </span>

            <span className="text-slate-600">•</span>

            <span className="text-amber-400">
              {evidence.summary.architecturalLayersCount} Layers
            </span>
          </div>
        </div>

        <button
          onClick={handleViewGraphClick}
          className="px-4 py-2 rounded-xl bg-cyber-cyan text-void-950 font-bold text-xs hover:bg-cyan-300 transition-all shadow-neon-glow flex items-center gap-1.5 shrink-0"
        >
          <Zap className="w-3.5 h-3.5" />
          [ VIEW GRAPH ]
        </button>
      </div>

      {/* ========================================================= */}
      {/* SOURCE MODAL */}
      {/* ========================================================= */}

      <CodeSnippetViewerModal
        isOpen={inspectModal.isOpen}
        onClose={() =>
          setInspectModal((prev) => ({
            ...prev,
            isOpen: false,
          }))
        }
        filePath={inspectModal.file}
        highlightLine={inspectModal.line}
        symbolName={inspectModal.symbol}
      />
    </Card>
  );
};