import React from 'react';
import { Card } from '../ui/Card';
import { Cpu, Terminal, Activity, GitBranch } from 'lucide-react';

export const Features: React.FC = () => {
  const pillars = [
    {
      icon: Cpu,
      title: 'Autonomous Swarm Orchestration',
      description:
        'Deploy autonomous AI engineering agents to execute complex refactors, write integration tests, and audit security vulnerabilities in real time.',
      glow: 'cyan' as const,
    },
    {
      icon: Activity,
      title: 'Unified Service Mesh Telemetry',
      description:
        'Distributed tracing graphs, latency heatmaps, and p99 SLA diagnostics unified into a single responsive desktop shell.',
      glow: 'emerald' as const,
    },
    {
      icon: Terminal,
      title: 'Ephemeral Cloud DevBoxes',
      description:
        'Provision high-performance cloud dev environments with up to 64 vCPUs and NVIDIA H100 GPUs in under 2 seconds.',
      glow: 'indigo' as const,
    },
    {
      icon: GitBranch,
      title: 'Semantic Code Graph & Impact Analysis',
      description:
        'Calculate refactoring blast-radii across microservices before committing code to production branches.',
      glow: 'rose' as const,
    },
  ];

  return (
    <section id="features" className="py-16 max-w-7xl mx-auto px-4 space-y-12">
      <div className="text-center space-y-3">
        <span className="text-xs font-mono text-cyber-cyan uppercase tracking-widest">
          Engineered for Performance
        </span>
        <h2 className="text-3xl font-bold tracking-tight text-white font-mono">
          Four Core Pillars of DevMind OS
        </h2>
        <p className="text-sm text-slate-400 max-w-xl mx-auto">
          Built for high-scale engineering organizations that demand speed, precision, and complete system visibility.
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
