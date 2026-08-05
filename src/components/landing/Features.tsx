import React from 'react';
import { Card } from '../ui/Card';
import { Code, Database, Cpu, ShieldCheck } from 'lucide-react';

export const Features: React.FC = () => {
  const pillars = [
    {
      icon: Code,
      title: 'Babel AST Code Symbol Graph',
      description:
        'Parses source files into structured AST nodes, highlighting function signatures, dependencies, components, and custom React hooks in real time.',
      glow: 'cyan' as const,
    },
    {
      icon: Database,
      title: '1,024-Dimensional Vector RAG Engine',
      description:
        'Generates 1,024-dimensional semantic code embeddings with Cosine Similarity ranking to answer complex architectural queries.',
      glow: 'emerald' as const,
    },
    {
      icon: Cpu,
      title: 'Multi-Agent AI Swarm Studio',
      description:
        '8 specialized domain AI agents (Architecture, Security, Backend, Frontend, DB, DevOps, Testing, Docs) collaborating on code refactoring.',
      glow: 'indigo' as const,
    },
    {
      icon: ShieldCheck,
      title: 'Software Digital Twin & Impact Simulator',
      description:
        'Simulates file deletions, function renames, and framework upgrades before code commits, calculating blast-radii and breaking risks.',
      glow: 'rose' as const,
    },
  ];

  return (
    <section id="features" className="py-16 max-w-7xl mx-auto px-4 space-y-12">
      <div className="text-center space-y-3">
        <span className="text-xs font-mono text-cyber-cyan uppercase tracking-widest">
          Engineered for Technical Excellence
        </span>
        <h2 className="text-3xl font-bold tracking-tight text-white font-mono">
          Four Core Pillars of DevMind OS
        </h2>
        <p className="text-sm text-slate-400 max-w-xl mx-auto font-sans">
          Built as an advanced placement flagship project to demonstrate full-stack software architecture, AI reasoning, and developer tooling.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {pillars.map((p, idx) => (
          <Card key={idx} glowColor={p.glow} className="p-6 space-y-3">
            <div className="w-12 h-12 rounded-xl bg-void-900 border border-white/10 flex items-center justify-center text-cyber-cyan">
              <p.icon className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white font-mono">{p.title}</h3>
            <p className="text-sm text-slate-400 leading-relaxed font-sans">{p.description}</p>
          </Card>
        ))}
      </div>
    </section>
  );
};
