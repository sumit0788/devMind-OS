import React from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Cpu, HardDrive, ShieldCheck, Sparkles, Brain, CheckCircle2 } from 'lucide-react';

export const AiKnowledgeCenter: React.FC = () => {
  const metrics = [
    { label: 'Repository Indexing', value: '100% Parsed', sub: '184 Files • 4,280 AST Symbols', icon: Cpu, glow: 'cyan' },
    { label: 'Knowledge Graph', value: '1,420 Edges', sub: 'Cross-Module Topology Active', icon: Brain, glow: 'indigo' },
    { label: 'Vector Embeddings', value: '1,024-dim', sub: 'High-Density Code Vectors', icon: HardDrive, glow: 'emerald' },
    { label: 'Reasoning Engine', value: 'Active', sub: 'Multi-Agent Telemetry Synced', icon: Sparkles, glow: 'cyan' },
    { label: 'Memory Retention', value: 'Short & Long-Term', sub: 'Contextual Session Cache', icon: CheckCircle2, glow: 'indigo' },
    { label: 'AST Repository Coverage', value: '98.4%', sub: 'Zero Unmapped Modules', icon: ShieldCheck, glow: 'emerald' },
  ];

  return (
    <div className="space-y-6 font-sans select-none">
      {/* Top Banner */}
      <Card interactive glowColor="cyan" className="p-6 border-cyber-cyan/30 bg-cyber-cyan/5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-cyber-cyan/20 text-cyber-cyan flex items-center justify-center border border-cyber-cyan/40 shadow-glow-cyan">
              <Brain className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-white font-mono">AI Knowledge Engine Operational</h3>
                <Badge variant="healthy" size="sm">
                  99.4% CONFIDENCE RATING
                </Badge>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                FULL CODEBASE UNDERSTANDING ACTIVE • ZERO HALLUCINATIONS GUARANTEE
              </p>
            </div>
          </div>
        </div>
      </Card>

      {/* 6 Key Knowledge Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {metrics.map((m) => (
          <Card key={m.label} interactive glowColor={m.glow as 'cyan' | 'indigo' | 'emerald'} className="p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">{m.label}</span>
              <m.icon className="w-4 h-4 text-cyber-cyan" />
            </div>
            <div className="text-xl font-bold font-mono text-white">{m.value}</div>
            <p className="text-xs text-slate-400 font-mono">{m.sub}</p>
          </Card>
        ))}
      </div>
    </div>
  );
};
