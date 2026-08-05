import React from 'react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Terminal, ArrowRight, ShieldCheck, Code, Cpu, Database } from 'lucide-react';
import { motion } from 'framer-motion';

export const Hero: React.FC = () => {
  const navigate = useNavigate();

  return (
    <section className="relative pt-12 pb-20 overflow-hidden text-center space-y-8">
      {/* OS Status Pill */}
      <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="inline-flex items-center gap-2"
      >
        <Badge variant="healthy" size="md">
          <span className="font-mono">DevMind OS • AI Operating System & Developer Workspace for Software Engineers</span>
        </Badge>
      </motion.div>

      {/* Main Headline */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="max-w-4xl mx-auto space-y-4 px-4"
      >
        <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-tight text-white font-mono">
          AI Operating System for{' '}
          <span className="cyber-gradient-text">Software Engineers</span>
        </h1>
        <p className="text-base md:text-xl text-slate-400 max-w-3xl mx-auto leading-relaxed font-sans font-light">
          An autonomous AI workspace engineered with Babel AST code intelligence, 1,024-dimensional Cosine Vector Search, 8 specialized AI agents, and a Software Digital Twin impact simulator.
        </p>
      </motion.div>

      {/* CTA Buttons */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="flex items-center justify-center gap-4 pt-2"
      >
        <Button
          variant="primary"
          size="lg"
          onClick={() => navigate('/app/overview')}
          leftIcon={<Sparkles className="w-5 h-5" />}
          rightIcon={<ArrowRight className="w-5 h-5" />}
        >
          Launch DevMind OS Workspace
        </Button>
        <Button
          variant="secondary"
          size="lg"
          onClick={() => navigate('/login')}
          leftIcon={<Terminal className="w-5 h-5" />}
        >
          Sign In (OAuth / Guest)
        </Button>
      </motion.div>

      {/* Cyber Desktop Mockup Preview Teaser */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 30 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.4 }}
        className="max-w-5xl mx-auto pt-8 px-4"
      >
        <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-void-900/90 shadow-2xl backdrop-blur-2xl p-4 text-left">
          {/* OS Window Control Header */}
          <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-cyber-rose/80" />
              <div className="w-3 h-3 rounded-full bg-cyber-amber/80" />
              <div className="w-3 h-3 rounded-full bg-cyber-emerald/80" />
              <span className="ml-2 text-xs font-mono text-slate-400">devmind-os // intelligence-core</span>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono text-slate-500">
              <span className="text-cyber-cyan flex items-center gap-1">
                <Code className="w-3 h-3" /> 1,248 AST Symbols
              </span>
              <span>•</span>
              <span className="text-cyber-emerald flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> Zero Hallucination
              </span>
            </div>
          </div>

          {/* Inner Teaser Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-void-850/80 border border-white/5 space-y-2">
              <div className="text-xs font-mono text-cyber-cyan uppercase flex items-center gap-1.5">
                <Code className="w-3.5 h-3.5" /> AST Symbol Graph
              </div>
              <div className="text-lg font-bold text-white font-mono">Babel AST Engine</div>
              <p className="text-xs text-slate-400">Parses TypeScript & JSX syntax into structured function, class, and component nodes.</p>
            </div>

            <div className="p-4 rounded-xl bg-void-850/80 border border-white/5 space-y-2">
              <div className="text-xs font-mono text-cyber-emerald uppercase flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" /> RAG Vector Index
              </div>
              <div className="text-lg font-bold text-white font-mono">1,024-Dim Cosine Index</div>
              <p className="text-xs text-slate-400">Semantic code search over repository chunks with similarity score ranking.</p>
            </div>

            <div className="p-4 rounded-xl bg-void-850/80 border border-white/5 space-y-2">
              <div className="text-xs font-mono text-cyber-indigo uppercase flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5" /> Multi-Agent Swarm
              </div>
              <div className="text-lg font-bold text-white font-mono">8 Domain Agents</div>
              <p className="text-xs text-slate-400">Specialized agents for Architecture, Security, Backend, Frontend, DB, and DevOps.</p>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
};
