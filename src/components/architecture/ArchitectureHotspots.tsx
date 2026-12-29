import React from 'react';
import { Flame, Zap, ChevronRight } from 'lucide-react';
import { Card } from '../ui/Card';
import { useNavigate } from 'react-router-dom';
import type { TwinNode } from '../twin/DigitalTwinGraph';
import type { RepositoryAnalysisPayload } from '../../context/RepositoryContext';

interface ArchitectureHotspotsProps {
  repo: RepositoryAnalysisPayload;
  nodes: TwinNode[];
  onSelectFile: (node: TwinNode) => void;
}

export const ArchitectureHotspots: React.FC<ArchitectureHotspotsProps> = ({
  nodes,
  onSelectFile,
}) => {
  const navigate = useNavigate();

  const hotspots = React.useMemo(() => {
    if (!nodes.length) return [];

    return [...nodes]
      .sort((a, b) => {
        const scoreA = a.dependentsCount * 4 + a.complexity * 2 + a.linesOfCode * 0.05;
        const scoreB = b.dependentsCount * 4 + b.complexity * 2 + b.linesOfCode * 0.05;
        return scoreB - scoreA;
      })
      .slice(0, 6);
  }, [nodes]);

  return (
    <Card
      interactive={false}
      className="p-4 bg-void-900/75 border-white/10 shadow-2xl font-sans xl:sticky xl:top-4"
    >
      <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-cyber-cyan uppercase tracking-wider">
            <Flame className="w-4 h-4" />
            Architecture Hotspots
          </div>
          <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">
            Files with the strongest combination of dependency centrality, complexity, and repository influence.
          </p>
        </div>

        <span className="shrink-0 px-2 py-1 rounded-lg bg-cyber-cyan/10 border border-cyber-cyan/20 text-cyber-cyan text-[8px] font-mono font-bold">
          TOP {Math.min(6, hotspots.length)}
        </span>
      </div>

      {hotspots.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-[10px] text-slate-500 font-mono">
            Connect or scan a repository to calculate architectural hotspots.
          </p>
        </div>
      ) : (
        <div className="space-y-2 mt-3">
          {hotspots.map((hs, idx) => {
            const isCritical = hs.riskLevel === 'CRITICAL' || hs.riskLevel === 'HIGH';
            const score = Math.round(
              hs.dependentsCount * 4 + hs.complexity * 2 + hs.linesOfCode * 0.05
            );

            return (
              <div
                key={hs.id || hs.path || idx}
                className="rounded-xl bg-void-950 border border-white/10 hover:border-cyber-cyan/25 transition-colors p-3"
              >
                <button
                  type="button"
                  onClick={() => onSelectFile(hs)}
                  className="w-full text-left"
                >
                  <div className="flex items-start gap-2">
                    <span className="w-6 h-6 shrink-0 rounded-lg border border-white/10 flex items-center justify-center text-[8px] font-mono text-slate-500">
                      {String(idx + 1).padStart(2, '0')}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono font-bold text-white truncate hover:text-cyber-cyan">
                          {hs.label}
                        </span>

                        <span
                          className={`shrink-0 px-1.5 py-0.5 rounded text-[7px] font-mono font-bold ${
                            isCritical
                              ? 'bg-rose-500/10 text-rose-300 border border-rose-500/20'
                              : 'bg-emerald-500/10 text-emerald-300 border border-emerald-500/20'
                          }`}
                        >
                          {hs.riskLevel || 'LOW'}
                        </span>
                      </div>

                      <div className="text-[8px] text-slate-600 font-mono truncate mt-0.5">
                        {hs.path}
                      </div>
                    </div>

                    <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-700 mt-1" />
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 mt-3">
                    <Metric label="DEPENDENTS" value={hs.dependentsCount} />
                    <Metric label="COMPLEXITY" value={hs.complexity} />
                    <Metric label="LOC" value={hs.linesOfCode} />
                  </div>

                  <div className="flex items-center justify-between mt-2.5">
                    <span className="text-[8px] font-mono text-slate-600">
                      INFLUENCE {score}
                    </span>
                    <span className="text-[8px] font-mono text-cyber-cyan/70">
                      Inspect →
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    navigate(`/app/simulator?target=${encodeURIComponent(hs.id || hs.path)}`);
                  }}
                  className="w-full mt-2 px-2.5 py-1.5 rounded-lg bg-cyber-cyan/10 hover:bg-cyber-cyan text-cyber-cyan hover:text-void-950 border border-cyber-cyan/20 font-mono font-bold transition-colors flex items-center justify-center gap-1.5 text-[9px]"
                >
                  <Zap className="w-3 h-3" />
                  Simulate Change
                </button>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
};

const Metric: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div className="rounded-lg bg-black/20 border border-white/5 px-2 py-1.5">
    <span className="block text-[7px] font-mono text-slate-600">{label}</span>
    <span className="block text-[10px] font-mono font-bold text-slate-200 mt-0.5">
      {value}
    </span>
  </div>
);
