import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Cpu, RefreshCw, Sparkles } from 'lucide-react';

/* 1. Repository Indexing Animation */
export const RepoIndexingAnimation: React.FC<{ progressMsg?: string; step?: number }> = ({
  progressMsg = 'Extracting Babel AST Symbols & Generating Embeddings...',
  step = 3,
}) => {
  return (
    <div className="p-6 rounded-2xl bg-void-900 border border-cyber-cyan/40 shadow-glow-cyan font-mono space-y-4 text-center relative overflow-hidden">
      {/* Orbital Glow Ring */}
      <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 4, ease: 'linear' }}
          className="absolute inset-0 rounded-full border-2 border-t-cyber-cyan border-r-transparent border-b-cyber-indigo border-l-transparent shadow-glow-cyan"
        />
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ repeat: Infinity, duration: 2.5, ease: 'linear' }}
          className="absolute inset-2 rounded-full border-2 border-t-cyber-emerald border-r-transparent border-b-transparent border-l-cyber-cyan"
        />
        <Cpu className="w-8 h-8 text-cyber-cyan animate-pulse" />
      </div>

      <div className="space-y-1">
        <h4 className="text-sm font-bold text-white uppercase tracking-wider flex items-center justify-center gap-2">
          <Sparkles className="w-4 h-4 text-cyber-cyan" />
          <span>AST Indexing Engine Active</span>
        </h4>
        <p className="text-xs text-cyber-cyan">{progressMsg}</p>
      </div>

      <div className="w-full bg-void-950 rounded-full h-2 overflow-hidden border border-white/10">
        <motion.div
          initial={{ width: '0%' }}
          animate={{ width: `${(step / 5) * 100}%` }}
          transition={{ duration: 0.5 }}
          className="h-full bg-gradient-to-r from-cyber-cyan via-cyber-indigo to-cyber-emerald shadow-glow-cyan rounded-full"
        />
      </div>
    </div>
  );
};

/* 2. Typewriter Typing Effect */
export const TypingEffect: React.FC<{ text: string; speed?: number; onComplete?: () => void }> = ({
  text,
  speed = 15,
  onComplete,
}) => {
  const [displayedText, setDisplayedText] = useState('');

  useEffect(() => {
    let index = 0;
    setDisplayedText('');

    const interval = setInterval(() => {
      if (index < text.length) {
        setDisplayedText((prev) => prev + text.charAt(index));
        index++;
      } else {
        clearInterval(interval);
        if (onComplete) onComplete();
      }
    }, speed);

    return () => clearInterval(interval);
  }, [text, speed, onComplete]);

  return (
    <span className="font-mono leading-relaxed">
      {displayedText}
      <motion.span
        animate={{ opacity: [1, 0, 1] }}
        transition={{ repeat: Infinity, duration: 0.8 }}
        className="inline-block w-2 h-4 ml-1 bg-cyber-cyan align-middle shadow-glow-cyan"
      />
    </span>
  );
};

/* 3. AI Thinking Animation */
export const AiThinkingAnimation: React.FC<{ steps?: string[] }> = ({
  steps = [
    'Traversing Babel AST Call Graph...',
    'Ranking 1,024-Dim Cosine Similarity Embeddings...',
    'Synthesizing Verified Code Citations...',
  ],
}) => {
  const [currentStepIdx, setCurrentStepIdx] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentStepIdx((prev) => (prev + 1) % steps.length);
    }, 1800);
    return () => clearInterval(interval);
  }, [steps.length]);

  return (
    <div className="flex items-center gap-3 p-3.5 rounded-xl bg-void-900/90 border border-cyber-cyan/30 text-xs font-mono text-slate-200">
      <div className="relative flex items-center justify-center w-6 h-6 shrink-0">
        <motion.div
          animate={{ scale: [1, 1.4, 1], opacity: [0.6, 1, 0.6] }}
          transition={{ repeat: Infinity, duration: 1.5 }}
          className="absolute inset-0 rounded-full bg-cyber-cyan/30 blur-sm"
        />
        <RefreshCw className="w-4 h-4 text-cyber-cyan animate-spin relative z-10" />
      </div>

      <div className="space-y-0.5">
        <div className="flex items-center gap-2">
          <span className="font-bold text-white uppercase text-[10px] text-cyber-cyan tracking-wider">
            AI RAG THINKING
          </span>
          <span className="flex gap-1">
            <motion.span animate={{ opacity: [0.2, 1, 0.2] }} transition={{ repeat: Infinity, duration: 1, delay: 0 }} className="w-1.5 h-1.5 rounded-full bg-cyber-cyan" />
            <motion.span animate={{ opacity: [0.2, 1, 0.2] }} transition={{ repeat: Infinity, duration: 1, delay: 0.2 }} className="w-1.5 h-1.5 rounded-full bg-cyber-cyan" />
            <motion.span animate={{ opacity: [0.2, 1, 0.2] }} transition={{ repeat: Infinity, duration: 1, delay: 0.4 }} className="w-1.5 h-1.5 rounded-full bg-cyber-cyan" />
          </span>
        </div>

        <AnimatePresence mode="wait">
          <motion.p
            key={currentStepIdx}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
            className="text-[11px] text-slate-300 font-sans"
          >
            {steps[currentStepIdx]}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
};

/* 4. Graph Edge Line Pulse Animation */
export const GraphEdgePulseAnimation: React.FC<{ active?: boolean }> = ({ active = true }) => {
  return (
    <div className="relative w-full h-8 flex items-center justify-center my-1">
      <svg className="w-full h-full overflow-visible">
        <line
          x1="10%"
          y1="50%"
          x2="90%"
          y2="50%"
          stroke="rgba(6, 182, 212, 0.2)"
          strokeWidth="2"
          strokeDasharray="4 4"
        />
        {active && (
          <motion.circle
            r="4"
            fill="#06b6d4"
            className="shadow-glow-cyan"
            animate={{ cx: ['10%', '90%'] }}
            transition={{ repeat: Infinity, duration: 2, ease: 'easeInOut' }}
            cy="50%"
          />
        )}
      </svg>
    </div>
  );
};
