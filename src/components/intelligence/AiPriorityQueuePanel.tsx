import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Zap, Search, CornerDownRight, ShieldAlert } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '../ui/Badge';
import { API_BASE_URL } from '../../config/apiConfig';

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

const DEFAULT_PRIORITY_ITEMS: AiPriorityItem[] = [
  {
    id: 'sig-1',
    priority: 'HIGH',
    target: 'githubIngestionService.ts',
    filePath: 'server/src/services/githubIngestionService.ts',
    riskScore: 98,
    riskCategory: 'CRITICAL',
    whyItMatters: [
      '8 downstream dependency paths',
      'partial test coverage',
      'crosses 3 architectural layers (API, Service, Data)',
      'high dependency centrality (75%)',
    ],
    expectedImpact: 'Refactoring githubIngestionService.ts reduces blast radius by ~45% and improves codebase maintainability grade.',
    metrics: {
      complexity: 16,
      centralityScore: 75,
      dependentsCount: 8,
      hasTests: true,
      securityIssuesCount: 0,
      layersCrossedCount: 3,
      blastRadiusFilesCount: 12,
    },
    actionTarget: 'server/src/services/githubIngestionService.ts',
  },
  {
    id: 'sig-2',
    priority: 'HIGH',
    target: 'Security Finding: EXPOSED_STATIC_SECRET',
    filePath: 'README.md',
    riskScore: 82,
    riskCategory: 'HIGH',
    whyItMatters: [
      'Potential hardcoded credential or secret leak',
      'Unsanitized input boundary in README.md',
      'High vulnerability exposure score',
    ],
    expectedImpact: 'Remediating secret finding prevents potential credential exposure and passes security audit.',
    metrics: {
      complexity: 2,
      centralityScore: 10,
      dependentsCount: 0,
      hasTests: false,
      securityIssuesCount: 1,
      layersCrossedCount: 1,
      blastRadiusFilesCount: 1,
    },
    actionTarget: 'README.md',
  },
];

interface AiPriorityQueuePanelProps {
  onSelectFile?: (filePath: string) => void;
}

export const AiPriorityQueuePanel: React.FC<AiPriorityQueuePanelProps> = ({ onSelectFile }) => {
  const navigate = useNavigate();
  const [items, setItems] = useState<AiPriorityItem[]>(DEFAULT_PRIORITY_ITEMS);

  useEffect(() => {
    fetch(`${API_BASE_URL}/intelligence/priority-queue`)
      .then((res) => res.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          setItems(json.data);
        }
      })
      .catch(() => {});
  }, []);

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
                <div className="flex items-center gap-3">
                  <Badge variant={isCritical ? 'error' : 'warning'} size="sm">
                    {item.priority} PRIORITY
                  </Badge>
                  <span className="font-bold text-white text-sm sm:text-base font-mono truncate">
                    {item.target}
                  </span>
                  <span className="text-xs text-slate-400 truncate hidden md:inline">
                    ({item.filePath})
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-bold font-mono px-2.5 py-1 rounded-lg bg-void-950 border border-white/10 text-slate-300">
                    <span className={isCritical ? 'text-rose-400' : 'text-amber-400'}>● Risk: {item.riskScore} / 100</span>
                  </span>
                </div>
              </div>

              {/* WHY IT MATTERS (EXPLICIT EVIDENCE LIST) */}
              <div className="space-y-2">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider font-bold block">
                  WHY IT MATTERS:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {item.whyItMatters.map((reason, idx) => (
                    <div key={idx} className="flex items-center gap-2 p-2 rounded-xl bg-void-950 border border-white/10 text-slate-300">
                      <CornerDownRight className="w-3.5 h-3.5 text-cyber-cyan shrink-0" />
                      <span className="truncate">{reason}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* EXPECTED IMPACT BANNER */}
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-sans flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  <strong>EXPECTED IMPACT:</strong> {item.expectedImpact}
                </span>
              </div>

              {/* ACTION CONTROL BUTTONS */}
              <div className="flex items-center justify-end gap-3 pt-2 font-mono">
                <button
                  onClick={() => {
                    if (onSelectFile) onSelectFile(item.filePath);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-void-950 hover:bg-white/5 border border-white/15 text-slate-300 hover:text-white text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Search className="w-3.5 h-3.5 text-cyber-cyan" />
                  <span>Investigate</span>
                </button>

                <button
                  onClick={() => navigate('/app/simulator')}
                  className="px-3.5 py-1.5 rounded-xl bg-cyber-cyan/15 hover:bg-cyber-cyan/25 border border-cyber-cyan/40 text-cyber-cyan text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Zap className="w-3.5 h-3.5 text-cyber-cyan" />
                  <span>Simulate Change</span>
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
