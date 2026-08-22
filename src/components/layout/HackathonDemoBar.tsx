import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Zap,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  X,
  Play,
  Pause,
  Clock,
  Sparkles,
} from 'lucide-react';

export interface DemoStep {
  step: number;
  title: string;
  durationSeconds: number;
  route: string;
  actionGuidance: string;
}

export const DEMO_STEPS: DemoStep[] = [
  {
    step: 1,
    title: 'Repository Overview',
    durationSeconds: 15,
    route: '/app/overview',
    actionGuidance: 'Show total scanned files, AST symbols, maintainability score, and static security posture.',
  },
  {
    step: 2,
    title: 'Architecture & Digital Twin',
    durationSeconds: 20,
    route: '/app/architecture',
    actionGuidance: 'Explore 3-tier architecture layers and AST graph topology.',
  },
  {
    step: 3,
    title: 'Select Real Function',
    durationSeconds: 10,
    route: '/app/architecture',
    actionGuidance: 'Click any target function node (e.g. validateUser) to open Node Inspector.',
  },
  {
    step: 4,
    title: 'Simulate Code Change',
    durationSeconds: 35,
    route: '/app/simulator',
    actionGuidance: 'Select proposed change action (Rename / Change signature) and click [ RUN SIMULATION ].',
  },
  {
    step: 5,
    title: 'Blast Radius Impact Graph',
    durationSeconds: 20,
    route: '/app/architecture',
    actionGuidance: 'View direct callers, transitive cascades, and impacted REST API routes.',
  },
  {
    step: 6,
    title: 'Evidence Trail + Code Viewer',
    durationSeconds: 20,
    route: '/app/architecture',
    actionGuidance: 'Click [ VIEW SOURCE ] on evidence lines to open IDE-style Code Viewer.',
  },
  {
    step: 7,
    title: 'Risk Explanation Formula',
    durationSeconds: 15,
    route: '/app/simulator',
    actionGuidance: 'Click [ WHY THIS SCORE? ] to expose the transparent evidence-based point formula.',
  },
  {
    step: 8,
    title: 'Generate Patch / Fix',
    durationSeconds: 20,
    route: '/app/simulator',
    actionGuidance: 'Click [ GENERATE AI CODE FIX ] to view real unified Git diff patch.',
  },
  {
    step: 9,
    title: 'AI Explanation',
    durationSeconds: 15,
    route: '/app/copilot',
    actionGuidance: 'Ask DevMind WHY and view AST-grounded repository reasoning.',
  },
  {
    step: 10,
    title: 'Final Impact Summary',
    durationSeconds: 10,
    route: '/app/overview',
    actionGuidance: 'Verify post-refactor system state with reduced risk score.',
  },
];

interface HackathonDemoBarProps {
  onCloseDemoMode: () => void;
}

export const HackathonDemoBar: React.FC<HackathonDemoBarProps> = ({ onCloseDemoMode }) => {
  const navigate = useNavigate();

  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(180);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(true);

  const currentStep = DEMO_STEPS[currentStepIdx];

  // 180-second Countdown Timer
  useEffect(() => {
    let interval: any;
    if (isTimerRunning && secondsRemaining > 0) {
      interval = setInterval(() => {
        setSecondsRemaining((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, secondsRemaining]);

  // Keyboard Shortcuts (ArrowRight = Next, ArrowLeft = Prev)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToNextStep();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToPrevStep();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentStepIdx]);

  const goToNextStep = () => {
    if (currentStepIdx < DEMO_STEPS.length - 1) {
      const nextIdx = currentStepIdx + 1;
      setCurrentStepIdx(nextIdx);
      navigate(DEMO_STEPS[nextIdx].route);
    }
  };

  const goToPrevStep = () => {
    if (currentStepIdx > 0) {
      const prevIdx = currentStepIdx - 1;
      setCurrentStepIdx(prevIdx);
      navigate(DEMO_STEPS[prevIdx].route);
    }
  };

  const handleResetDemo = () => {
    setCurrentStepIdx(0);
    setSecondsRemaining(180);
    setIsTimerRunning(true);
    navigate(DEMO_STEPS[0].route);
  };

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="w-full bg-void-950 border-b border-cyber-cyan/40 px-4 py-2.5 font-mono text-xs shadow-2xl relative z-40 select-none">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        {/* Left: Mode Badge & Step Indicator */}
        <div className="flex items-center gap-3">
          <div className="px-2.5 py-1 rounded-lg bg-cyber-cyan/15 border border-cyber-cyan/40 text-cyber-cyan font-extrabold flex items-center gap-1.5 shadow-neon-glow">
            <Zap className="w-4 h-4 text-cyber-cyan animate-pulse" />
            <span>DEMO MODE ● 180s PITCH</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-bold text-white">
              STEP {currentStep.step} / {DEMO_STEPS.length}:
            </span>
            <span className="text-cyber-cyan font-bold">{currentStep.title}</span>
          </div>
        </div>

        {/* Center: Live Action Guidance */}
        <div className="text-slate-300 font-sans text-xs bg-void-900 px-3 py-1.5 rounded-lg border border-white/10 flex items-center gap-2 max-w-xl truncate">
          <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="truncate">{currentStep.actionGuidance}</span>
        </div>

        {/* Right: Pitch Timer & Stepper Navigation */}
        <div className="flex items-center gap-3">
          {/* 180-second Timer */}
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-void-900 border border-white/15 text-white font-bold">
            <Clock className="w-3.5 h-3.5 text-cyber-cyan" />
            <span className={secondsRemaining < 30 ? 'text-rose-400 font-extrabold animate-pulse' : 'text-white'}>
              {formatTimer(secondsRemaining)}
            </span>
            <button
              onClick={() => setIsTimerRunning(!isTimerRunning)}
              className="ml-1 text-slate-400 hover:text-white"
            >
              {isTimerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            </button>
          </div>

          {/* Stepper Controls */}
          <div className="flex items-center gap-1">
            <button
              onClick={goToPrevStep}
              disabled={currentStepIdx === 0}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 text-white font-bold border border-white/10 transition-colors"
              title="Previous Step (Left Arrow)"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              onClick={goToNextStep}
              disabled={currentStepIdx === DEMO_STEPS.length - 1}
              className="px-3 py-1.5 rounded-lg bg-cyber-cyan text-void-950 hover:bg-cyber-cyan/90 font-extrabold flex items-center gap-1 shadow-neon-glow transition-all"
              title="Next Step (Right Arrow)"
            >
              <span>NEXT</span>
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              onClick={handleResetDemo}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/10 transition-colors"
              title="Reset Demo (Start Over)"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              onClick={onCloseDemoMode}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 border border-white/10 transition-colors ml-1"
              title="Exit Demo Mode"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
