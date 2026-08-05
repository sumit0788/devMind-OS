import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Code, Database, Cpu } from 'lucide-react';
import { clsx } from 'clsx';

export const InteractiveDemo: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'ast' | 'vector' | 'twin'>('ast');

  return (
    <section id="demo" className="py-16 max-w-6xl mx-auto px-4 space-y-8">
      <div className="text-center space-y-3">
        <span className="text-xs font-mono text-cyber-indigo uppercase tracking-widest">
          Interactive Live Sandbox
        </span>
        <h2 className="text-3xl font-bold tracking-tight text-white font-mono">
          Explore AI Developer Tooling Telemetry
        </h2>
      </div>

      {/* Tab Switcher */}
      <div className="flex justify-center gap-2">
        <button
          onClick={() => setActiveTab('ast')}
          className={clsx(
            'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono transition-all',
            activeTab === 'ast'
              ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/40 shadow-glow-cyan'
              : 'bg-void-900 text-slate-400 border border-white/5 hover:text-white'
          )}
        >
          <Code className="w-4 h-4" />
          <span>AST Symbol Extractor</span>
        </button>

        <button
          onClick={() => setActiveTab('vector')}
          className={clsx(
            'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono transition-all',
            activeTab === 'vector'
              ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/40 shadow-glow-cyan'
              : 'bg-void-900 text-slate-400 border border-white/5 hover:text-white'
          )}
        >
          <Database className="w-4 h-4" />
          <span>Vector RAG Search</span>
        </button>

        <button
          onClick={() => setActiveTab('twin')}
          className={clsx(
            'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-mono transition-all',
            activeTab === 'twin'
              ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/40 shadow-glow-cyan'
              : 'bg-void-900 text-slate-400 border border-white/5 hover:text-white'
          )}
        >
          <Cpu className="w-4 h-4" />
          <span>Digital Twin Simulator</span>
        </button>
      </div>

      {/* Interactive Display Area */}
      <Card interactive={false} className="p-6 font-mono text-sm space-y-4">
        {activeTab === 'ast' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400 border-b border-white/10 pb-2">
              <span>AST ENGINE STATUS: ACTIVE</span>
              <span className="text-cyber-emerald">1,248 SYMBOLS PARSED</span>
            </div>
            <div className="p-3 bg-void-900 rounded-lg border border-white/5 text-xs space-y-1 text-slate-300">
              <p className="text-cyber-cyan">$ devmind-os ast parse --file src/App.tsx</p>
              <p className="text-slate-400">• Component: AppLayout [Lines: 1-120] (State: AuthContext)</p>
              <p className="text-slate-400">• Function: handleAgentDispatch() [Cyclomatic Complexity: 3]</p>
            </div>
          </div>
        )}

        {activeTab === 'vector' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400 border-b border-white/10 pb-2">
              <span>VECTOR COSIM SIMILARITY INDEX</span>
              <span className="text-cyber-cyan">LATENCY: 4.2ms</span>
            </div>
            <div className="p-3 bg-void-900 rounded-lg border border-white/5 text-xs space-y-1 text-slate-300">
              <p className="text-cyber-cyan">$ devmind-os vector search "Where is JWT authentication handled?"</p>
              <p className="text-cyber-emerald">✓ Match 1 (Score 0.994): server/src/middleware/auth.middleware.ts</p>
              <p className="text-slate-400">✓ Match 2 (Score 0.981): server/src/services/auth.service.ts</p>
            </div>
          </div>
        )}

        {activeTab === 'twin' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs text-slate-400 border-b border-white/10 pb-2">
              <span>SOFTWARE DIGITAL TWIN SIMULATION</span>
              <span className="text-cyber-rose">RISK SCORE: 72 / 100</span>
            </div>
            <div className="p-3 bg-void-900 rounded-lg border border-white/5 text-xs text-slate-300 space-y-1">
              <p className="text-cyber-rose">$ devmind-os twin simulate --action DELETE_FILE --target src/context/AuthContext.tsx</p>
              <p className="text-slate-400">⚠ Breaking Changes: 4 dependent components (Header, DockSidebar, AppLayout, Login)</p>
              <p className="text-slate-400">⚡ Estimated Refactoring Effort: 3.5 hours</p>
            </div>
          </div>
        )}
      </Card>
    </section>
  );
};
