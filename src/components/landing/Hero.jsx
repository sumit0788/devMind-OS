import { useState } from 'react';
import { Button } from '../ui/Button';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Terminal, ArrowRight, Code, Cpu, Activity, ChevronRight, ShieldCheck, Zap, Check, Bomb } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export const Hero = ({ lastBlast, onBreakFile }) => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');

  const heroStats = [
    {
      icon: Code,
      badge: 'AST ENGINE',
      title: 'AST-Grounded Intelligence',
      value: 'Verified Graph',
      detail: 'Build a verified code and symbol graph.',
      color: 'text-cyber-cyan',
    },
    {
      icon: Cpu,
      badge: 'DIGITAL TWIN',
      title: 'Software Digital Twin',
      value: 'Full Topology',
      detail: 'Understand architecture, dependencies, and system structure.',
      color: 'text-purple-400',
    },
    {
      icon: Activity,
      badge: 'BLAST RADIUS',
      title: 'Change Simulator',
      value: 'Pre-Commit Risk',
      detail: 'Predict the blast radius before committing.',
      color: 'text-rose-400',
    },
    {
      icon: Zap,
      badge: 'GROUNDED AI',
      title: 'Grounded AI',
      value: 'Evidence-Backed',
      detail: 'Explain risks using repository evidence.',
      color: 'text-emerald-400',
    },
  ];

  return (
    <section className="relative pb-16 overflow-hidden font-sans border-b border-white/10">
      {/* First screen: the headline, with the 3D graph from BlastUniverse showing through */}
      <div data-blast-stage className="relative min-h-[calc(100svh-4rem)] flex select-none lg:cursor-crosshair">
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-b lg:bg-gradient-to-r from-void-950/90 via-void-950/50 to-transparent to-60%" />
        <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12 pt-8 pb-8 flex flex-col gap-10 relative">
        {/* Top Announcement Badge */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex justify-start"
        >
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-void-900 border border-cyber-cyan/30 text-slate-300 text-xs font-mono">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyber-cyan opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-cyber-cyan"></span>
            </span>
            <span className="font-extrabold text-cyber-cyan uppercase tracking-wider">DEV MIND OS</span>
            <span className="text-slate-500">•</span>
            <span>REPOSITORY-GROUNDED CODE CHANGE SIMULATOR</span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
          </div>
        </motion.div>

          {/* Headline & Value Prop */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            data-blast-ignore
            className="lg:w-1/2 lg:my-auto space-y-7 text-left select-text cursor-auto"
          >
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white font-mono leading-[1.12]">
              DEV MIND OS <br />
              <span className="text-cyber-cyan">SIMULATE YOUR CODE CHANGES</span> <br />
              BEFORE THEY BREAK PRODUCTION.
            </h1>

            <p className="text-base sm:text-lg text-slate-300 font-sans leading-relaxed max-w-2xl font-normal">
              DevMind builds a live software digital twin from your repository, maps dependencies and architecture, predicts change blast radius, identifies affected tests, and explains engineering risk with repository-grounded AI.
            </p>

            {/* CTAs */}
            <div className="flex items-center gap-4 flex-wrap pt-1">
              <Button
                variant="primary"
                size="lg"
                onClick={() => navigate('/app/simulator')}
                leftIcon={<Sparkles className="w-4 h-4 text-void-950" />}
                rightIcon={<ArrowRight className="w-4 h-4 text-void-950" />}
                className="bg-cyber-cyan text-void-950 hover:bg-cyan-300 font-mono font-extrabold text-xs px-7 py-4 shadow-neon-glow uppercase tracking-wider"
              >
                SIMULATE A CODE CHANGE
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => navigate('/app/architecture')}
                leftIcon={<Terminal className="w-4 h-4 text-slate-300" />}
                className="font-mono text-xs border-white/20 text-slate-200 hover:bg-white/5 px-6 py-4 uppercase tracking-wider font-bold"
              >
                EXPLORE SOFTWARE DIGITAL TWIN
              </Button>
            </div>

            {/* Trust Bullets */}
            <div className="pt-4 border-t border-white/10 flex items-center gap-6 text-xs font-mono text-slate-400 flex-wrap">
              <div className="flex items-center gap-2 text-slate-300">
                <Check className="w-4 h-4 text-cyber-cyan" />
                <span>Repository-Grounded AI</span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <Check className="w-4 h-4 text-cyber-cyan" />
                <span>AST-Grounded Reasoning</span>
              </div>
              <div className="flex items-center gap-2 text-slate-300">
                <Check className="w-4 h-4 text-cyber-cyan" />
                <span>Evidence-Backed Analysis</span>
              </div>
            </div>
          </motion.div>

          {onBreakFile && (
            <div className="mt-64 lg:mt-0 lg:absolute lg:top-8 lg:right-12 rounded-xl bg-void-950/80 p-3 flex flex-col items-start lg:items-end gap-2 font-mono text-xs text-slate-300">
              <button
                type="button"
                onClick={onBreakFile}
                className="inline-flex items-center gap-2 rounded-lg border border-rose-400/50 bg-rose-500/10 px-4 py-2.5 font-bold text-rose-300 transition-colors hover:bg-rose-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300 cursor-pointer"
              >
                <Bomb className="w-4 h-4" />
                Break a random file
              </button>
              <p>Every crystal is a file. Click one to break it.</p>
              <p className="min-h-4 tabular-nums text-rose-300">
                {lastBlast && `${lastBlast.file} changed: ${lastBlast.affected} of ${lastBlast.total} files affected`}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12 pt-12 space-y-12 relative">
        <div className="max-w-4xl mx-auto">
          {/* Interactive IDE Window */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
          >
            <div className="rounded-2xl border border-white/15 bg-void-900/95 shadow-2xl overflow-hidden text-left font-mono">
              {/* IDE Header */}
              <div className="flex items-center justify-between px-4 py-3 bg-void-950 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-rose-500/80" />
                  <div className="w-3 h-3 rounded-full bg-amber-500/80" />
                  <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
                  <span className="ml-2 text-xs font-semibold text-slate-300">devmind-os // command-center-workspace</span>
                </div>
                <div className="text-[11px] text-cyber-cyan font-semibold flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5" /> Engine Online
                </div>
              </div>

              {/* IDE Tabs */}
              <div className="flex border-b border-white/10 bg-void-950 px-2 pt-2 gap-1 text-xs">
                <button
                  onClick={() => setActiveTab('overview')}
                  className={`px-3.5 py-2 rounded-t-lg font-semibold transition-all flex items-center gap-1.5 ${
                    activeTab === 'overview'
                      ? 'bg-void-900 text-cyber-cyan border-t border-x border-cyber-cyan/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Activity className="w-3.5 h-3.5" />
                  <span>Telemetry</span>
                </button>
                <button
                  onClick={() => setActiveTab('ast')}
                  className={`px-3.5 py-2 rounded-t-lg font-semibold transition-all flex items-center gap-1.5 ${
                    activeTab === 'ast'
                      ? 'bg-void-900 text-cyber-cyan border-t border-x border-cyber-cyan/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Code className="w-3.5 h-3.5" />
                  <span>AST Symbols</span>
                </button>
                <button
                  onClick={() => setActiveTab('twin')}
                  className={`px-3.5 py-2 rounded-t-lg font-semibold transition-all flex items-center gap-1.5 ${
                    activeTab === 'twin'
                      ? 'bg-void-900 text-cyber-cyan border-t border-x border-cyber-cyan/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Cpu className="w-3.5 h-3.5" />
                  <span>Blast Radius</span>
                </button>
                <button
                  onClick={() => setActiveTab('security')}
                  className={`px-3.5 py-2 rounded-t-lg font-semibold transition-all flex items-center gap-1.5 ${
                    activeTab === 'security'
                      ? 'bg-void-900 text-cyber-cyan border-t border-x border-cyber-cyan/30'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Security Audit</span>
                </button>
              </div>

              {/* IDE Content */}
              <div className="p-6 space-y-4 min-h-[280px] bg-void-900/70">
                <AnimatePresence mode="wait">
                  {activeTab === 'overview' && (
                    <motion.div
                      key="overview"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="space-y-4 text-xs"
                    >
                      <div className="grid grid-cols-3 gap-3">
                        <div className="p-3 rounded-xl bg-void-950 border border-white/10 space-y-1">
                          <div className="text-slate-400 uppercase text-[10px]">MAINTAINABILITY</div>
                          <div className="text-xl font-bold text-cyber-cyan">88 / 100</div>
                          <div className="text-[10px] text-emerald-400">Grade A</div>
                        </div>
                        <div className="p-3 rounded-xl bg-void-950 border border-white/10 space-y-1">
                          <div className="text-slate-400 uppercase text-[10px]">AST SYMBOLS</div>
                          <div className="text-xl font-bold text-white">AST Scanned</div>
                          <div className="text-[10px] text-slate-400">Verified AST Tree</div>
                        </div>
                        <div className="p-3 rounded-xl bg-void-950 border border-white/10 space-y-1">
                          <div className="text-slate-400 uppercase text-[10px]">SECURITY</div>
                          <div className="text-xl font-bold text-emerald-400">0 Secrets</div>
                          <div className="text-[10px] text-slate-400">No Credentials Found</div>
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl bg-void-950 border border-white/10 space-y-1.5">
                        <div className="text-cyber-cyan font-bold text-[11px] uppercase flex items-center justify-between">
                          <span>AI PRIORITY ACTION #1</span>
                          <span className="text-[10px] text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">HIGH PRIORITY</span>
                        </div>
                        <p className="text-slate-200 text-xs font-sans">
                          Refactor high-coupling service handlers into sub-services to improve repository maintainability grade.
                        </p>
                      </div>
                    </motion.div>
                  )}

                  {activeTab === 'ast' && (
                    <motion.div
                      key="ast"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="space-y-2.5 text-xs text-slate-300"
                    >
                      <div className="text-cyber-cyan font-semibold">$ devmind-os ast inspect --file server/src/server.js</div>
                      <div className="p-4 rounded-xl bg-void-950 border border-white/10 space-y-1.5 text-slate-400 text-[11px]">
                        <p className="text-white font-bold">• AST Symbol Tree Parsed in 3.4ms</p>
                        <p>• Symbol: express (Module Import)</p>
                        <p>• Symbol: app.listen() [Line 78] (HTTP Server Listener)</p>
                        <p>• Cyclomatic Complexity Score: 4 (Low Risk)</p>
                        <p>• Inline Comment Ratio: 12.4% LOC</p>
                      </div>
                    </motion.div>
                  )}

                  {activeTab === 'twin' && (
                    <motion.div
                      key="twin"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="space-y-2.5 text-xs text-slate-300"
                    >
                      <div className="text-cyber-cyan font-semibold">$ devmind-os twin blast-radius --file AuthContext.jsx</div>
                      <div className="p-4 rounded-xl bg-void-950 border border-white/10 space-y-1.5 text-[11px] text-slate-400">
                        <p className="text-amber-400 font-bold">⚠ BLAST RADIUS RISK: HIGH (Score 78 / 100)</p>
                        <p>• Direct Dependents: Header, DockSidebar, AppLayout, Login</p>
                        <p>• Downstream REST APIs Impacted: 14 Endpoint Handlers</p>
                        <p>• Pre-commit Action: Run unit integration suite for auth token state before refactoring.</p>
                      </div>
                    </motion.div>
                  )}

                  {activeTab === 'security' && (
                    <motion.div
                      key="security"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="space-y-2.5 text-xs text-slate-300"
                    >
                      <div className="text-cyber-cyan font-semibold">$ devmind-os security audit --repo active</div>
                      <div className="p-4 rounded-xl bg-void-950 border border-white/10 space-y-1.5 text-[11px] text-slate-400">
                        <p className="text-emerald-400 font-bold">✓ SECURITY HEALTH GRADE: A+ (100 / 100)</p>
                        <p>✓ Zero exposed static secret keys found in scanned source tree.</p>
                        <p>✓ Helmet Security Headers & Rate-Limiting configured.</p>
                        <p>✓ OAuth2 Session Refresh token flow validated.</p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </div>

        {/* HERO BOTTOM FEATURE STRIP (HIGH-CONTENT COVERAGE RIGHT AT STARTING) */}
        <div className="pt-6 border-t border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-xs font-mono text-slate-400 font-semibold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyber-cyan" />
              <span>CORE SYSTEM CAPABILITIES AT A GLANCE</span>
            </div>
            <span className="text-[11px] font-mono text-slate-400">Grounded AST Scanned • Zero Mock Data</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
            {heroStats.map((stat, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + idx * 0.08 }}
                className="p-5 rounded-2xl bg-void-900/90 border border-white/10 hover:border-cyber-cyan/40 transition-all space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="w-9 h-9 rounded-xl bg-void-950 border border-white/10 flex items-center justify-center text-cyber-cyan">
                    <stat.icon className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-void-950 text-slate-300 border border-white/10">
                    {stat.badge}
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="text-xs font-semibold text-slate-400">{stat.title}</div>
                  <div className={`text-base font-extrabold ${stat.color}`}>{stat.value}</div>
                  <div className="text-[11px] text-slate-300 font-sans">{stat.detail}</div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
