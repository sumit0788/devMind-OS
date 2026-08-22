import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Zap, Flame, MessageSquareCode, Search, CornerDownRight, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '../ui/Badge';

export interface AiPriorityItem {
  id: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  target: string;
  filePath: string;
  riskScore: number;
  riskCategory: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  whyItMatters: string[];
  expectedImpact: string;
  metrics: {
    complexity: number;
    centralityScore: number;
    dependentsCount: number;
    hasTests: boolean;
    securityIssuesCount: number;
    layersCrossedCount: number;
    blastRadiusFilesCount: number;
  };
  actionTarget: string;
}

interface AiPriorityQueuePanelProps {
  onSelectFile?: (filePath: string) => void;
}

export const AiPriorityQueuePanel: React.FC<AiPriorityQueuePanelProps> = ({ onSelectFile }) => {
  const navigate = useNavigate();
  const [items, setItems] = useState<AiPriorityItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetch('http://localhost:4000/api/v1/intelligence/priority-queue')
      .then((res) => res.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setItems(json.data);
        }
      })
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) {
    return (
      <div className="p-6 rounded-3xl bg-void-900/80 border border-white/10 text-center font-mono text-xs text-cyber-cyan animate-pulse">
        COMPUTING AI PRIORITY QUEUE FROM REPOSITORY EVIDENCE...
      </div>
    );
  }

  if (items.length === 0) return null;

  return (
    <div className="rounded-3xl bg-void-950/90 border border-cyber-cyan/30 p-6 sm:p-8 shadow-2xl space-y-6 font-sans relative overflow-hidden">
      {/* Background Accent Ambient */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-cyber-cyan/5 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4 relative z-10 font-mono">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-bold text-cyber-cyan uppercase tracking-wider">
            <Zap className="w-4 h-4 text-cyber-cyan animate-pulse" />
            <span>ENGINEERING SIGNALS</span>
          </div>
          <p className="text-xs text-slate-300 font-sans">
            High-leverage risk evidence calculated from dependency centrality, layer crossings, cyclomatic complexity, and test coverage gaps.
          </p>
        </div>

        <span className="text-slate-400 text-xs font-mono">
          {items.length} Signals Identified
        </span>
      </div>

      {/* Priority Cards */}
      <div className="space-y-4 relative z-10 font-mono">
        {items.map((item) => {
          const isCritical = item.riskCategory === 'CRITICAL';
          const isHigh = item.priority === 'HIGH' || item.riskCategory === 'HIGH';

          return (
            <motion.div
              key={item.id}
              whileHover={{ x: 2 }}
              className={`p-5 rounded-2xl bg-void-900 border transition-all space-y-4 shadow-xl relative overflow-hidden ${
                isCritical
                  ? 'border-rose-500/40 bg-rose-950/10'
                  : isHigh
                  ? 'border-amber-500/40 bg-amber-950/10'
                  : 'border-white/15'
              }`}
            >
              {/* Header Badges & Target */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span
                    className={`px-3 py-1 rounded-lg text-xs font-extrabold uppercase ${
                      isCritical
                        ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                        : isHigh
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/40'
                    }`}
                  >
                    {item.priority} PRIORITY
                  </span>

                  <div className="font-extrabold text-white text-sm tracking-tight flex items-center gap-2">
                    <span className="text-cyber-cyan">{item.target}</span>
                    <span className="text-[11px] text-slate-400 font-normal">({item.filePath})</span>
                  </div>
                </div>

                <Badge variant={isCritical ? 'error' : 'warning'} size="md" pulse>
                  Risk: {item.riskScore} / 100
                </Badge>
              </div>

              {/* Why It Matters (Grounding Bullet Points) */}
              <div className="space-y-2">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">WHY IT MATTERS:</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-sans">
                  {item.whyItMatters.map((bullet, bIdx) => (
                    <div key={bIdx} className="flex items-start gap-2 text-slate-200 bg-void-950 p-2.5 rounded-xl border border-white/5">
                      <CornerDownRight className="w-3.5 h-3.5 text-cyber-cyan mt-0.5 shrink-0" />
                      <span>{bullet}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Expected Impact Summary */}
              <div className="p-3 rounded-xl bg-void-950 border border-white/10 flex items-start gap-2 text-xs font-sans">
                <ShieldAlert className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                <div>
                  <span className="font-bold text-white font-mono text-[11px] uppercase block">EXPECTED IMPACT:</span>
                  <span className="text-slate-300 text-xs">{item.expectedImpact}</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-1 font-mono text-xs flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    if (onSelectFile && item.filePath) onSelectFile(item.filePath);
                    else navigate('/app/architecture');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 hover:text-white transition-all flex items-center gap-1.5 font-bold"
                >
                  <Search className="w-3.5 h-3.5 text-slate-400" />
                  <span>[ INVESTIGATE ]</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    navigate(`/app/simulator?target=${encodeURIComponent(item.filePath)}`);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-cyber-cyan/15 hover:bg-cyber-cyan text-cyber-cyan hover:text-void-950 border border-cyber-cyan/40 transition-all flex items-center gap-1.5 font-bold shadow-neon-glow"
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>[ SIMULATE CHANGE ]</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const prompt = `Why is ${item.target} rated ${item.riskScore}/100 risk score and what refactoring steps should I take?`;
                    navigate(`/app/ai-chat?question=${encodeURIComponent(prompt)}`);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500 text-purple-300 hover:text-white border border-purple-500/30 transition-all flex items-center gap-1.5 font-bold"
                >
                  <MessageSquareCode className="w-3.5 h-3.5 text-purple-400" />
                  <span>[ ASK DEVMIND ]</span>
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
