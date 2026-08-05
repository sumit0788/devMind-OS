import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { LayoutDashboard, Activity, Terminal } from 'lucide-react';
import { clsx } from 'clsx';

export const InteractiveDemo: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'overview' | 'telemetry' | 'devbox'>('overview');

  return (
    <section id="demo" className="py-16 max-w-6xl mx-auto px-4 space-y-8">
      <div className="text-center space-y-3">
        <span className="text-xs font-mono text-cyber-indigo uppercase tracking-widest">
          Interactive Product Teaser
        </span>
        <h2 className="text-3xl font-bold tracking-tight text-white font-mono">
          Experience the OS Interface
        </h2>
      </div>

      {/* Tab Switcher */}
      <div className="flex justify-center gap-2">
        <button
          onClick={() => setActiveTab('overview')}
          className={clsx(
            'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono transition-all',
            activeTab === 'overview'
              ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/40 shadow-glow-cyan'
              : 'bg-void-900 text-slate-400 border border-white/5 hover:text-white'
          )}
        >
          <LayoutDashboard className="w-4 h-4" />
          <span>Overview Command Center</span>
        </button>

        <button
          onClick={() => setActiveTab('telemetry')}
          className={clsx(
            'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono transition-all',
            activeTab === 'telemetry'
              ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/40 shadow-glow-cyan'
              : 'bg-void-900 text-slate-400 border border-white/5 hover:text-white'
          )}
        >
          <Activity className="w-4 h-4" />
          <span>Telemetry Mesh</span>
        </button>

        <button
          onClick={() => setActiveTab('devbox')}
          className={clsx(
            'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono transition-all',
            activeTab === 'devbox'
              ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/40 shadow-glow-cyan'
              : 'bg-void-900 text-slate-400 border border-white/5 hover:text-white'
          )}
        >
          <Terminal className="w-4 h-4" />
          <span>Cloud DevBoxes</span>
        </button>
      </div>

      {/* Interactive Display Area */}
      <Card interactive={false} className="p-6 font-mono text-sm space-y-4">
        {activeTab === 'overview' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400 border-b border-white/10 pb-2">
              <span>SYSTEM STATUS: OPERATIONAL</span>
              <span className="text-cyber-emerald">UPTIME: 99.994%</span>
            </div>
            <div className="p-3 bg-void-900 rounded-lg border border-white/5 text-xs space-y-1 text-slate-300">
              <p className="text-cyber-cyan">$ devmind-os swarm status --all</p>
              <p className="text-slate-400">• Agent-Alpha: Refactoring Auth Middleware [COMPLETED]</p>
              <p className="text-slate-400">• Agent-Beta: Scaling Kubernetes Pods in EU-West-1 [ACTIVE]</p>
            </div>
          </div>
        )}

        {activeTab === 'telemetry' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400 border-b border-white/10 pb-2">
              <span>SERVICE MESH TRACES</span>
              <span className="text-cyber-cyan">LATENCY: 8.4ms</span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-void-900 rounded-lg border border-white/5">
                <span className="text-slate-400">Auth Gateway:</span> 14.2k req/s
              </div>
              <div className="p-3 bg-void-900 rounded-lg border border-white/5">
                <span className="text-slate-400">Vector DB:</span> 2.45k req/s
              </div>
            </div>
          </div>
        )}

        {activeTab === 'devbox' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400 border-b border-white/10 pb-2">
              <span>CLOUD DEVBOX INSTANCES</span>
              <span className="text-cyber-indigo">64 ACTIVE</span>
            </div>
            <div className="p-3 bg-void-900 rounded-lg border border-white/5 text-xs text-slate-300 space-y-1">
              <p className="text-cyber-emerald">✓ DevBox-AI-04: 64 vCPU, 256GB RAM (NVIDIA H100)</p>
              <p className="text-slate-400">✓ DevBox-Web-12: 16 vCPU, 64GB RAM (Ubuntu 24.04)</p>
            </div>
          </div>
        )}
      </Card>
    </section>
  );
};
