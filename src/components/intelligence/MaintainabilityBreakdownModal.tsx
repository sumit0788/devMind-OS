import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  FileCode,
  Sparkles,
  HelpCircle,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export interface HurtingFactor {
  filePath: string;
  name: string;
  loc: number;
  complexity: number;
  impact: 'HIGH' | 'MEDIUM' | 'LOW';
  reason: string;
  dependentsCount?: number;
  dependenciesCount?: number;
}

export interface HelpingFactor {
  label: string;
  detail: string;
}

export interface MaintainabilityBreakdownData {
  score: number;
  healthGrade: string;
  hurtingFactors: HurtingFactor[];
  helpingFactors: HelpingFactor[];
  aiRecommendations: string[];
}

interface MaintainabilityBreakdownModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: MaintainabilityBreakdownData | null;
  onSelectFile: (filePath: string) => void;
}

export const MaintainabilityBreakdownModal: React.FC<MaintainabilityBreakdownModalProps> = ({
  isOpen,
  onClose,
  data,
  onSelectFile,
}) => {
  const navigate = useNavigate();

  if (!isOpen || !data) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-void-950/80 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-3xl bg-void-900 border border-cyber-cyan/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 font-sans overflow-hidden max-h-[90vh] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 pb-4 shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-cyber-cyan/10 border border-cyber-cyan/30 text-cyber-cyan">
                <HelpCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold font-mono text-white flex items-center gap-2">
                  <span>MAINTAINABILITY SCORE BREAKDOWN</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/40">
                    {data.score} / 100 • GRADE {data.healthGrade}
                  </span>
                </h3>
                <p className="text-xs text-slate-400 font-mono">
                  Repository-grounded evidence explaining maintainability factors.
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-void-950 border border-white/10 text-slate-400 hover:text-white hover:border-white/30 transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-y-auto space-y-6 pr-2 flex-1 font-mono text-xs custom-scrollbar">
            {/* Section 1: What's Hurting the Score */}
            <div className="space-y-3">
              <div className="text-xs font-bold text-rose-400 uppercase tracking-wider flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                <span>WHAT'S HURTING THE SCORE? ({data.hurtingFactors.length} HOTSPOTS)</span>
              </div>

              <div className="space-y-2.5">
                {data.hurtingFactors.map((item, idx) => (
                  <div
                    key={idx}
                    onClick={() => {
                      onClose();
                      onSelectFile(item.filePath);
                    }}
                    className="p-4 rounded-2xl bg-void-950 border border-white/10 hover:border-cyber-cyan/50 transition-all cursor-pointer group flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 font-bold text-white group-hover:text-cyber-cyan transition-colors">
                        <FileCode className="w-4 h-4 text-cyber-cyan" />
                        <span>{item.name}</span>
                        <span className="text-[10px] text-slate-500 font-normal">({item.filePath})</span>
                      </div>
                      <p className="text-[11px] text-slate-300 font-sans leading-relaxed">{item.reason}</p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2.5 py-1 rounded-lg bg-void-900 border border-white/10 text-[11px] text-slate-300">
                        {item.loc} LOC
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-purple-500/10 border border-purple-500/30 text-[11px] text-purple-300 font-bold">
                        Complexity {item.complexity}
                      </span>
                      <span
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase ${
                          item.impact === 'HIGH'
                            ? 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        }`}
                      >
                        {item.impact} IMPACT
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 2: What's Helping the Score */}
            <div className="space-y-3">
              <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>WHAT'S HELPING THE SCORE?</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {data.helpingFactors.map((item, idx) => (
                  <div key={idx} className="p-3.5 rounded-2xl bg-void-950 border border-white/10 space-y-1">
                    <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      <span>{item.label}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 font-sans leading-relaxed">{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 3: AI Recommendations */}
            <div className="space-y-3 pt-2 border-t border-white/10">
              <div className="text-xs font-bold text-purple-400 uppercase tracking-wider flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                <span>AI REFACTORING RECOMMENDATIONS</span>
              </div>

              <div className="space-y-2">
                {data.aiRecommendations.map((rec, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 text-slate-200 font-sans text-xs flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-300 font-mono font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{rec}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="border-t border-white/10 pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
            <span className="text-[10px] font-mono text-slate-500">
              GROUNDED IN ACTIVE AST & REPOSITORY INTELLIGENCE
            </span>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/app/ai-chat');
                }}
                className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl bg-void-950 border border-cyber-cyan/40 text-cyber-cyan hover:bg-cyber-cyan/10 font-mono text-xs font-bold flex items-center justify-center gap-2 transition-all"
              >
                <Sparkles className="w-4 h-4" />
                <span>Ask DevMind AI</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
