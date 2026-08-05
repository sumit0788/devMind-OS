import React from 'react';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { useNavigate } from 'react-router-dom';
import { Sparkles, Terminal, ArrowRight, Activity, ShieldCheck } from 'lucide-react';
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
          <span className="font-mono">DevMind OS v2.4 Released • Autonomous Swarms Active</span>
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
          The Operating System for{' '}
          <span className="cyber-gradient-text">Software Engineering</span>
        </h1>
        <p className="text-base md:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed font-sans font-light">
          A unified, cyber-minimal desktop shell engineered for modern developers. Unifying microservice telemetry, ephemeral dev environments, and code graph intelligence.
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
          Boot DevMind OS Workspace
        </Button>
        <Button
          variant="secondary"
          size="lg"
          onClick={() => navigate('/login')}
          leftIcon={<Terminal className="w-5 h-5" />}
        >
          Sign In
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
              <span className="ml-2 text-xs font-mono text-slate-400">devmind-os // command-center</span>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-mono text-slate-500">
              <span className="text-cyber-cyan flex items-center gap-1">
                <Activity className="w-3 h-3" /> 42 Services
              </span>
              <span>•</span>
              <span className="text-cyber-emerald flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> SLA 99.994%
              </span>
            </div>
          </div>

          {/* Inner Teaser Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-void-850/80 border border-white/5 space-y-2">
              <div className="text-xs font-mono text-cyber-cyan uppercase">Active Agent Swarm</div>
              <div className="text-lg font-bold text-white font-mono">8 Agents Live</div>
              <p className="text-xs text-slate-400">Refactoring Auth Service, auto-resolving memory leaks in Redis driver.</p>
            </div>

            <div className="p-4 rounded-xl bg-void-850/80 border border-white/5 space-y-2">
              <div className="text-xs font-mono text-cyber-emerald uppercase">Microservice Mesh</div>
              <div className="text-lg font-bold text-white font-mono">14.2k req/sec</div>
              <p className="text-xs text-slate-400">Distributed telemetry active across 4 global cloud regions.</p>
            </div>

            <div className="p-4 rounded-xl bg-void-850/80 border border-white/5 space-y-2">
              <div className="text-xs font-mono text-cyber-indigo uppercase">Ephemeral DevBoxes</div>
              <div className="text-lg font-bold text-white font-mono">64 Cloud Boxes</div>
              <p className="text-xs text-slate-400">Instant vCPU & RAM scaling with zero local configuration overhead.</p>
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
};
