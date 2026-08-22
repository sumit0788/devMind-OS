import React from 'react';
import { Card } from '../ui/Card';
import { Code, Database, Activity, Bot } from 'lucide-react';
import { motion } from 'framer-motion';

export const Features: React.FC = () => {
  const pillars = [
    {
      icon: Code,
      badge: 'AST ENGINE',
      title: 'AST-GROUNDED INTELLIGENCE',
      description:
        'Build a verified code and symbol graph. Parses TypeScript, JavaScript, and framework AST nodes in real time to guarantee non-hallucinated accuracy.',
      stat: 'Verified AST Graph',
    },
    {
      icon: Database,
      badge: 'DIGITAL TWIN',
      title: 'SOFTWARE DIGITAL TWIN',
      description:
        'Understand architecture, dependencies, and system structure across System → Module → Code Graph levels.',
      stat: 'Full Topology Map',
    },
    {
      icon: Activity,
      badge: 'CHANGE SIMULATOR',
      title: 'CHANGE SIMULATOR',
      description:
        'Predict the blast radius before committing. Simulates direct and transitive impacts, affected API routes, and required test suites.',
      stat: 'Pre-Commit Simulation',
    },
    {
      icon: Bot,
      badge: 'GROUNDED AI',
      title: 'GROUNDED AI',
      description:
        'Explain risks using repository evidence. Structured FACTS, REASONING, and RECOMMENDATION answers strictly grounded on AST facts.',
      stat: 'Evidence-Backed AI',
    },
  ];

  const workflowSteps = [
    {
      step: '01',
      title: 'Repository Ingestion & AST Parsing',
      description:
        'Clone or connect any GitHub repository. DevMind AST Engine scans every file, extracts function signatures, class structures, and complexity metrics in seconds.',
    },
    {
      step: '02',
      title: 'Digital Twin Graph & Blast Radius',
      description:
        'DevMind builds an in-memory dependency graph. Run change simulations before committing code to calculate direct and indirect breaking risks.',
    },
    {
      step: '03',
      title: 'Grounded AI Guidance & Priority Queue',
      description:
        'Gemini 3.6 Flash analyzes repository telemetry and ranks an actionable engineering priority queue with score remediation estimates.',
    },
  ];

  const swarmAgents = [
    { name: 'Architecture Agent', role: 'Coupling & Refactoring' },
    { name: 'Security Auditor', role: 'Secrets & Header Audits' },
    { name: 'Testing Agent', role: 'Coverage & Untested Modules' },
    { name: 'Dependency Auditor', role: 'Package Manifest Scan' },
    { name: 'Backend Specialist', role: 'Express & API Performance' },
    { name: 'Frontend Engineer', role: 'React State & Render Tuning' },
    { name: 'Database Architect', role: 'Prisma ORM & Schema Rules' },
    { name: 'Documentation Agent', role: 'Docstrings & README Specs' },
  ];

  return (
    <section id="features" className="py-20 border-b border-white/5 font-sans">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12 space-y-20">
        {/* Section 1: 4 Core Pillars Grid */}
        <div className="space-y-12">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-void-900 border border-white/10 text-cyber-cyan text-xs font-mono font-semibold">
              <Activity className="w-3.5 h-3.5" />
              <span>FOUR CORE PILLARS</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white font-mono">
              Engineered for Software Intelligence
            </h2>
            <p className="text-sm text-slate-300 max-w-xl mx-auto font-sans">
              DevMind OS provides full-stack repository transparency, pre-commit blast radius simulation, and actionable engineering queues.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {pillars.map((p, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 15 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.08 }}
              >
                <Card interactive={false} className="p-6 space-y-4 bg-void-900/80 border-white/10 hover:border-cyber-cyan/40 transition-all flex flex-col justify-between h-full">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-void-950 border border-white/10 flex items-center justify-center text-cyber-cyan">
                        <p.icon className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-void-950 text-cyber-cyan border border-cyber-cyan/20">
                        {p.badge}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-base font-bold text-white font-mono">{p.title}</h3>
                      <p className="text-xs text-slate-300 leading-relaxed font-sans font-light">{p.description}</p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span>Metric</span>
                    <span className="text-white font-bold">{p.stat}</span>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Section 2: 3-Step Execution Pipeline */}
        <div className="space-y-10 pt-8 border-t border-white/5">
          <div className="text-center space-y-2">
            <div className="text-xs font-mono font-bold text-cyber-cyan uppercase">WORKFLOW PIPELINE</div>
            <h3 className="text-2xl sm:text-3xl font-bold font-mono text-white">How DevMind OS Evaluates Code</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono">
            {workflowSteps.map((step, sIdx) => (
              <div key={sIdx} className="p-6 rounded-2xl bg-void-900/70 border border-white/10 space-y-3 relative">
                <div className="text-2xl font-extrabold text-cyber-cyan">{step.step}</div>
                <h4 className="text-base font-bold text-white">{step.title}</h4>
                <p className="text-xs text-slate-300 font-sans leading-relaxed">{step.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Section 3: 8 Specialized AI Swarm Agents */}
        <div className="space-y-8 pt-8 border-t border-white/5">
          <div className="text-center space-y-2">
            <div className="text-xs font-mono font-bold text-cyber-cyan uppercase flex items-center justify-center gap-1.5">
              <Bot className="w-4 h-4" />
              <span>SPECIALIZED AI AGENTS</span>
            </div>
            <h3 className="text-2xl sm:text-3xl font-bold font-mono text-white">Multi-Agent AI Swarm Studio</h3>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 font-mono">
            {swarmAgents.map((agent, aIdx) => (
              <div key={aIdx} className="p-4 rounded-xl bg-void-900/60 border border-white/10 space-y-1 text-left">
                <div className="text-xs font-bold text-white flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-cyber-cyan" />
                  <span>{agent.name}</span>
                </div>
                <div className="text-[11px] text-slate-400 font-sans">{agent.role}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
