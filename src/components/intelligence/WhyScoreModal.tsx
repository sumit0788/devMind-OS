import React from 'react';
import { Card } from '../ui/Card';
import {
  X,
  Calculator,
} from 'lucide-react';

export interface WhyScoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetName: string;
  score: number;
  category: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  impactSummary: {
    directCallersCount: number;
    transitiveDependentsCount: number;
    apiRoutesAffectedCount: number;
    testsAffectedCount: number;
    securityPathsAffectedCount: number;
    totalFilesAffected: number;
    maxDepth: number;
  };
  factors: {
    label: string;
    points: number;
    measuredDetail: string;
    source: string;
  }[];
}

export const WhyScoreModal: React.FC<WhyScoreModalProps> = ({
  isOpen,
  onClose,
  targetName,
  score,
  category,
  impactSummary,
  factors,
}) => {
  if (!isOpen) return null;

  const totalPoints = factors.reduce((sum, f) => sum + f.points, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-void-950/85 backdrop-blur-md font-sans select-none overflow-y-auto">
      <Card interactive={false} className="w-full max-w-2xl p-6 space-y-6 border-cyber-cyan/40 shadow-glow-cyan bg-void-900 relative my-8 font-mono">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="space-y-1 pr-8">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-cyber-cyan" />
            <h2 className="text-xl font-extrabold text-white">Evidence-Based Risk Score Formula</h2>
          </div>
          <p className="text-xs text-slate-400 font-sans">
            Transparent breakdown of deterministic factors measured from repository AST parsing and BFS graph traversal for <code className="text-cyber-cyan font-mono">{targetName}</code>.
          </p>
        </div>

        {/* Executive Score & Categorical Risk Level */}
        <div className="p-4 rounded-xl bg-void-950 border border-white/15 flex items-center justify-between">
          <div>
            <span className="text-[10px] text-slate-400 uppercase block font-bold">CATEGORICAL RISK LEVEL</span>
            <div className="text-2xl font-extrabold text-white flex items-center gap-2">
              <span className={category === 'CRITICAL' ? 'text-rose-400' : category === 'HIGH' ? 'text-amber-400' : 'text-emerald-400'}>
                {category} RISK
              </span>
              <span className="text-xs text-slate-400 font-normal">({score} / 100)</span>
            </div>
          </div>

          <div className="text-right space-y-1">
            <span className="text-[10px] text-slate-400 uppercase block font-bold">SYSTEM IMPACT vs RISK</span>
            <span className="text-xs text-cyber-cyan font-bold block">
              {impactSummary.totalFilesAffected} Files Affected • Depth {impactSummary.maxDepth}
            </span>
          </div>
        </div>

        {/* Measured System Evidence Grid */}
        <div className="space-y-2">
          <span className="text-xs text-slate-400 font-bold uppercase block">Measured System Evidence</span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-2.5 rounded-lg bg-void-950 border border-white/10">
              <span className="text-[10px] text-slate-400 block">Direct Callers</span>
              <span className="font-bold text-white text-sm">{impactSummary.directCallersCount} direct</span>
            </div>
            <div className="p-2.5 rounded-lg bg-void-950 border border-white/10">
              <span className="text-[10px] text-slate-400 block">Transitive Dependents</span>
              <span className="font-bold text-purple-300 text-sm">{impactSummary.transitiveDependentsCount} multi-hop</span>
            </div>
            <div className="p-2.5 rounded-lg bg-void-950 border border-white/10">
              <span className="text-[10px] text-slate-400 block">Affected REST APIs</span>
              <span className="font-bold text-cyber-cyan text-sm">{impactSummary.apiRoutesAffectedCount} routes</span>
            </div>
            <div className="p-2.5 rounded-lg bg-void-950 border border-white/10">
              <span className="text-[10px] text-slate-400 block">Related Test Suites</span>
              <span className="font-bold text-amber-400 text-sm">{impactSummary.testsAffectedCount} suites</span>
            </div>
            <div className="p-2.5 rounded-lg bg-void-950 border border-white/10">
              <span className="text-[10px] text-slate-400 block">Security Boundary</span>
              <span className="font-bold text-rose-400 text-sm">{impactSummary.securityPathsAffectedCount > 0 ? 'Crossed' : 'Isolated'}</span>
            </div>
            <div className="p-2.5 rounded-lg bg-void-950 border border-white/10">
              <span className="text-[10px] text-slate-400 block">Max Dependency Depth</span>
              <span className="font-bold text-white text-sm">Depth {impactSummary.maxDepth}</span>
            </div>
          </div>
        </div>

        {/* Mathematical Factor Point Breakdown */}
        <div className="space-y-3">
          <span className="text-xs text-white font-bold uppercase tracking-wider block">Point Formula Breakdown</span>
          <div className="p-4 rounded-xl bg-void-950 border border-white/10 space-y-2 text-xs">
            {factors.map((f, idx) => (
              <div key={idx} className="flex items-center justify-between border-b border-white/5 pb-2 last:border-0 last:pb-0">
                <div>
                  <span className="font-bold text-white">{f.label}</span>
                  <span className="text-[11px] text-slate-400 font-sans block">{f.measuredDetail} ({f.source})</span>
                </div>
                <span className="font-bold text-cyber-cyan text-sm">+{f.points} pts</span>
              </div>
            ))}

            <div className="pt-3 border-t border-white/15 flex items-center justify-between text-xs font-bold text-white">
              <span>TOTAL RISK SCORE</span>
              <span className="text-cyber-cyan text-base">{totalPoints} / 100</span>
            </div>
          </div>
        </div>

        {/* Footer Note */}
        <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-white/10 pt-3">
          <span>Technically Defensible • Zero Fabricated Scores</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white font-bold transition-colors"
          >
            Close
          </button>
        </div>
      </Card>
    </div>
  );
};
