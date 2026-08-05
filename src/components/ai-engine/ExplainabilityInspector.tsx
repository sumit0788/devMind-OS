import React from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { ShieldCheck, FileCode, GitBranch } from 'lucide-react';

export const ExplainabilityInspector: React.FC = () => {
  const audit = {
    confidenceScore: 99.4,
    evidenceBadges: ['AST Graph Verified', 'Static Type Checked', 'Zero Ambiguity'],
    filesUsed: ['src/App.tsx', 'src/context/AuthContext.tsx', 'src/components/layout/Header.tsx'],
    dependenciesUsed: ['react-router-dom v6.23', 'framer-motion v11.2', 'lucide-react v0.378'],
    impactRating: 'Low Risk • High Performance SLA',
    relatedComponents: ['DockSidebar', 'OnboardingModal', 'CommandKModal'],
  };

  return (
    <div className="space-y-6 font-sans select-none">
      <div className="border-b border-white/10 pb-4">
        <h3 className="text-lg font-bold font-mono text-white flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-cyber-cyan" />
          <span>AI Answer Explainability & Audit Inspector</span>
        </h3>
        <p className="text-xs text-slate-400 font-mono mt-0.5">
          TRANSPARENT REASONING METRICS • ZERO BLACK-BOX INFERENCE
        </p>
      </div>

      {/* Top Metrics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card interactive glowColor="cyan" className="p-5 space-y-2">
          <span className="text-[10px] font-mono text-slate-400 uppercase">Confidence Score</span>
          <div className="text-3xl font-bold font-mono text-cyber-cyan">{audit.confidenceScore}%</div>
          <div className="flex flex-wrap gap-1.5 pt-2">
            {audit.evidenceBadges.map((b) => (
              <Badge key={b} variant="healthy" size="sm">
                {b}
              </Badge>
            ))}
          </div>
        </Card>

        <Card interactive glowColor="emerald" className="p-5 space-y-2">
          <span className="text-[10px] font-mono text-slate-400 uppercase">Architectural Impact</span>
          <div className="text-base font-bold font-mono text-cyber-emerald mt-1">{audit.impactRating}</div>
          <p className="text-xs text-slate-400 font-mono">No breaking changes to public APIs</p>
        </Card>

        <Card interactive glowColor="indigo" className="p-5 space-y-2">
          <span className="text-[10px] font-mono text-slate-400 uppercase">Related Components</span>
          <div className="flex flex-wrap gap-1.5 pt-2">
            {audit.relatedComponents.map((c) => (
              <span key={c} className="px-2 py-1 rounded bg-void-900 border border-white/10 text-slate-200 text-xs font-mono">
                {c}
              </span>
            ))}
          </div>
        </Card>
      </div>

      {/* Files Used & Dependencies Used Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 font-mono text-xs">
        <Card interactive={false} className="p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-white/10 pb-2.5 text-white font-bold">
            <FileCode className="w-4 h-4 text-cyber-cyan" />
            <span>Files Analyzed in AST Graph</span>
          </div>
          <div className="space-y-2">
            {audit.filesUsed.map((f) => (
              <div key={f} className="p-2.5 rounded-xl bg-void-900 border border-white/5 text-slate-200">
                {f}
              </div>
            ))}
          </div>
        </Card>

        <Card interactive={false} className="p-5 space-y-3">
          <div className="flex items-center gap-2 border-b border-white/10 pb-2.5 text-white font-bold">
            <GitBranch className="w-4 h-4 text-cyber-indigo" />
            <span>Dependencies & Package Lock Context</span>
          </div>
          <div className="space-y-2">
            {audit.dependenciesUsed.map((dep) => (
              <div key={dep} className="p-2.5 rounded-xl bg-void-900 border border-white/5 text-cyber-cyan">
                {dep}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
