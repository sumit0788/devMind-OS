import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Terminal, Play, Zap, Code, ShieldAlert, Cpu, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export const InteractiveDemo: React.FC = () => {
  const [command, setCommand] = useState<string>('devmind ast scan --repo active');
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [output, setOutput] = useState<any>({
    type: 'ast',
    title: 'AST Symbol Radar Scan Executed',
    lines: [
      '⚡ Initializing Babel AST Parser Engine...',
      '✓ Scanned repository files across active codebase',
      '✓ Parsed AST code symbols (Functions, Classes, Contexts)',
      '📊 Cyclomatic Complexity: Verified Low Risk Profile',
      '🏆 Repository Maintainability Index: Grade A',
    ],
  });

  const presets = [
    {
      id: 'ast',
      label: '1. AST Code Scan',
      cmd: 'devmind ast scan --repo active',
      icon: Code,
      run: () => ({
        type: 'ast',
        title: 'Babel AST Code Symbol Extractor',
        lines: [
          '⚡ Initializing Babel AST Parser Engine...',
          '✓ Scanned repository files across active codebase',
          '✓ Parsed AST code symbols (Functions, Classes, Contexts)',
          '📊 Cyclomatic Complexity: Verified Low Risk Profile',
          '🏆 Repository Maintainability Index: Grade A',
        ],
      }),
    },
    {
      id: 'twin',
      label: '2. Blast Radius Simulation',
      cmd: 'devmind twin simulate --file AuthContext.tsx',
      icon: Cpu,
      run: () => ({
        type: 'twin',
        title: 'Software Digital Twin BFS Impact Analyzer',
        lines: [
          '⚡ Simulating File Deletion / Modification for target module...',
          '🔍 Traversed upstream dependency tree via BFS Traversal...',
          '⚠ Direct Dependents Affected: 4 (Controllers & Components)',
          '⚠ Downstream REST APIs Impacted: Endpoint Handlers',
          '🚨 Final Blast Radius Risk Level: HIGH (Score 78/100)',
        ],
      }),
    },
    {
      id: 'sec',
      label: '3. Security Static Audit',
      cmd: 'devmind security audit --scan secrets',
      icon: ShieldAlert,
      run: () => ({
        type: 'sec',
        title: 'Static Security & Secret Leak Scanner',
        lines: [
          '⚡ Running Static Credential Regex Scanner across codebase...',
          '✓ Zero hardcoded API keys or private RSA keys exposed in source tree',
          '✓ Helmet Security Headers & Rate-Limiting Middleware Verified',
          '✓ OAuth2 Token Refresh Flow Validation: Passed',
          '🛡 Security Audit: 0 Secrets Exposed in Scanned Files',
        ],
      }),
    },
    {
      id: 'ai',
      label: '4. Gemini Grounded Chat',
      cmd: 'devmind ask "Why is maintainability 88?"',
      icon: Sparkles,
      run: () => ({
        type: 'ai',
        title: 'Repository-Grounded Gemini 3.6 Flash Inference',
        lines: [
          '⚡ Intent Classification: SCORE_EXPLANATION (Confidence 0.97)',
          '🔍 Retrieved grounded AST snippet evidence (githubIngestionService.ts)',
          '💡 AI Answer: "Maintainability is 88 because inline documentation ratio is 12.4%, cyclomatic complexity averages 4.2, and zero secrets are exposed."',
        ],
      }),
    },
  ];

  const handleRunPreset = (preset: typeof presets[0]) => {
    setCommand(preset.cmd);
    setIsExecuting(true);
    setTimeout(() => {
      setOutput(preset.run());
      setIsExecuting(false);
    }, 350);
  };

  return (
    <section id="demo" className="py-20 border-b border-white/5 font-sans">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12 space-y-10">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-void-900 border border-white/10 text-cyber-cyan text-xs font-mono font-semibold">
            <Zap className="w-3.5 h-3.5" />
            <span>INTERACTIVE COMMAND SIMULATOR</span>
          </div>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white font-mono">
            Test DevMind OS Commands Live
          </h2>
          <p className="text-sm text-slate-300 max-w-xl mx-auto font-sans">
            Click any telemetry preset command below to test live AST parsing, blast radius traversal, static security auditing, and grounded AI reasoning.
          </p>
        </div>

        {/* Preset Command Controls */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {presets.map((p) => {
            const Icon = p.icon;
            return (
              <button
                key={p.id}
                onClick={() => handleRunPreset(p)}
                className="p-4 rounded-xl bg-void-900/90 border border-white/10 hover:border-cyber-cyan/40 hover:bg-white/5 transition-all text-left space-y-2 group"
              >
                <div className="flex items-center justify-between text-cyber-cyan">
                  <Icon className="w-4 h-4" />
                  <Play className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 transition-opacity" />
                </div>
                <div className="text-xs font-mono font-bold text-white">{p.label}</div>
              </button>
            );
          })}
        </div>

        {/* Live Interactive Terminal Container */}
        <Card interactive={false} className="p-6 bg-void-950 border border-white/15 shadow-2xl space-y-4 font-mono">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-cyber-cyan" />
              <span className="text-xs font-bold text-white">DEVMIND OS AGENTIC TERMINAL</span>
            </div>
            <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold">
              SYSTEM ONLINE
            </span>
          </div>

          {/* Command Line Prompt */}
          <div className="flex items-center gap-3 bg-void-900 p-3 rounded-xl border border-white/10 text-xs">
            <span className="text-cyber-cyan font-bold">devmind@os:~$</span>
            <span className="text-white font-mono flex-1">{command}</span>
            <Button
              variant="primary"
              size="sm"
              onClick={() => handleRunPreset(presets[0])}
              disabled={isExecuting}
              className="bg-cyber-cyan text-void-950 text-xs font-bold py-1 px-4"
            >
              {isExecuting ? 'RUNNING...' : 'EXECUTE'}
            </Button>
          </div>

          {/* Terminal Execution Output */}
          <div className="p-4 rounded-xl bg-void-900/90 border border-white/10 space-y-3 min-h-[180px] text-xs">
            <AnimatePresence mode="wait">
              {isExecuting ? (
                <motion.div
                  key="exec"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="py-10 text-center space-y-2 text-cyber-cyan"
                >
                  <div className="inline-block animate-spin">
                    <Zap className="w-5 h-5" />
                  </div>
                  <p className="text-xs font-mono">Executing telemetry command on DevMind AST Engine...</p>
                </motion.div>
              ) : (
                <motion.div
                  key={output.title}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-2"
                >
                  <div className="text-cyber-cyan font-bold border-b border-white/10 pb-2 flex items-center justify-between">
                    <span>{output.title}</span>
                    <span className="text-[10px] text-slate-400">STATUS: 200 OK</span>
                  </div>
                  <div className="space-y-1.5 pt-1">
                    {output.lines.map((line: string, idx: number) => (
                      <p
                        key={idx}
                        className={
                          line.includes('⚠') || line.includes('🚨')
                            ? 'text-rose-400 font-semibold'
                            : line.includes('✓') || line.includes('🛡')
                            ? 'text-emerald-400 font-semibold'
                            : 'text-slate-300'
                        }
                      >
                        {line}
                      </p>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </Card>
      </div>
    </section>
  );
};
