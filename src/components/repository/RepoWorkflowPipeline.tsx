import React, { useState, useEffect } from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import {
  CheckCircle2,
  Loader2,
  GitBranch,
  FileCode,
  Network,
  Cpu,
  ShieldCheck,
  Building2,
  LayoutDashboard,
  Sparkles,
} from 'lucide-react';

export interface WorkflowStep {
  id: number;
  label: string;
  desc: string;
  icon: React.ElementType;
}

const steps: WorkflowStep[] = [
  { id: 1, label: 'Authenticating GitHub', desc: 'Validating OAuth token & permissions', icon: GitBranch },
  { id: 2, label: 'Downloading Repository', desc: 'Cloning source archive', icon: FileCode },
  { id: 3, label: 'Reading Files', desc: 'Recursively scanning codebase files', icon: FileCode },
  { id: 4, label: 'Parsing AST', desc: 'Babel AST symbol extraction', icon: Network },
  { id: 5, label: 'Dependency Graph', desc: 'Mapping package imports', icon: Building2 },
  { id: 6, label: 'Creating Embeddings', desc: '1,024-dim normalized vectors', icon: Cpu },
  { id: 7, label: 'Generating Index', desc: 'Indexing AST vector space', icon: ShieldCheck },
  { id: 8, label: 'Ready', desc: 'Analysis complete & live', icon: LayoutDashboard },
];

export const RepoWorkflowPipeline: React.FC<{ isRunning?: boolean; onComplete?: () => void }> = ({
  isRunning = false,
  onComplete,
}) => {
  const [activeStep, setActiveStep] = useState<number>(isRunning ? 1 : 8);

  useEffect(() => {
    if (!isRunning) {
      setActiveStep(8);
      return;
    }

    const interval = setInterval(() => {
      setActiveStep((prev) => {
        if (prev >= 8) {
          clearInterval(interval);
          if (onComplete) onComplete();
          return 8;
        }
        return prev + 1;
      });
    }, 600);

    return () => clearInterval(interval);
  }, [isRunning, onComplete]);

  return (
    <Card interactive={false} className="p-6 border-cyber-cyan/30 bg-void-900/90 shadow-2xl relative overflow-hidden font-sans">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-cyber-cyan/10 border border-cyber-cyan/30 text-cyber-cyan">
            <Sparkles className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h3 className="text-base font-bold font-mono text-white flex items-center gap-2">
              GitHub Repository Ingestion Workflow
            </h3>
            <p className="text-xs text-slate-400 font-sans">
              8-Stage live AST parsing & vector index pipeline
            </p>
          </div>
        </div>

        <Badge variant={activeStep === 8 ? 'healthy' : 'active'} size="md">
          {activeStep === 8 ? 'ANALYSIS READY (100%)' : `STAGE ${activeStep}/8 PROCESSING`}
        </Badge>
      </div>

      {/* 8-Step Horizontal Progress Tracker */}
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-2 pt-6">
        {steps.map((step) => {
          const StepIcon = step.icon;
          const isDone = activeStep > step.id;
          const isCurrent = activeStep === step.id;

          return (
            <div
              key={step.id}
              className={`p-3 rounded-xl border transition-all duration-300 flex flex-col justify-between ${
                isDone
                  ? 'border-cyber-emerald/40 bg-cyber-emerald/5 text-slate-200'
                  : isCurrent
                  ? 'border-cyber-cyan bg-cyber-cyan/15 text-white shadow-glow-cyan scale-[1.02]'
                  : 'border-white/10 bg-void-950/50 text-slate-500'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <StepIcon
                  className={`w-4 h-4 ${
                    isDone
                      ? 'text-cyber-emerald'
                      : isCurrent
                      ? 'text-cyber-cyan animate-bounce'
                      : 'text-slate-500'
                  }`}
                />
                {isDone ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyber-emerald" />
                ) : isCurrent ? (
                  <Loader2 className="w-3.5 h-3.5 text-cyber-cyan animate-spin" />
                ) : (
                  <span className="text-[10px] font-mono text-slate-600">#{step.id}</span>
                )}
              </div>

              <div>
                <div className="text-[11px] font-bold font-mono leading-tight truncate">{step.label}</div>
                <div className="text-[9px] font-sans text-slate-400 truncate mt-0.5">{step.desc}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Pipeline Telemetry Console */}
      <div className="mt-6 p-3 rounded-xl bg-void-950 border border-white/10 font-mono text-xs flex items-center justify-between text-slate-300">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-cyber-cyan animate-ping" />
          <span className="text-cyber-cyan font-bold">CURRENT STAGE:</span>
          <span>{steps[activeStep - 1]?.label} — {steps[activeStep - 1]?.desc}</span>
        </div>
      </div>
    </Card>
  );
};
