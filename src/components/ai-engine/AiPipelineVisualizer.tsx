import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { mockPipelineStages } from '../../data/mockPhase4Data';
import { CheckCircle2, Cpu, HardDrive, Brain, Sparkles } from 'lucide-react';

export const AiPipelineVisualizer: React.FC = () => {
  const [activeStageId, setActiveStageId] = useState<number>(3);

  const icons = [Cpu, HardDrive, Brain, Sparkles, CheckCircle2, Sparkles];

  return (
    <div className="space-y-6 font-sans select-none">
      <div className="border-b border-white/10 pb-4">
        <h3 className="text-lg font-bold font-mono text-white flex items-center gap-2">
          <Brain className="w-5 h-5 text-cyber-cyan" />
          <span>Interactive AI Code Understanding Pipeline</span>
        </h3>
        <p className="text-xs text-slate-400 font-mono mt-0.5">
          REPOSITORY → PARSER → KNOWLEDGE GRAPH → EMBEDDINGS → REASONING → ANSWER
        </p>
      </div>

      {/* Horizontal Pipeline Steps */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        {mockPipelineStages.map((stage, idx) => {
          const isSelected = stage.id === activeStageId;
          const Icon = icons[idx % icons.length];
          return (
            <Card
              key={stage.id}
              interactive
              onClick={() => setActiveStageId(stage.id)}
              className={`p-4 space-y-3 border transition-all text-center ${
                isSelected ? 'bg-void-850 border-cyber-cyan shadow-glow-cyan scale-[1.03]' : 'border-white/10'
              }`}
            >
              <div className="mx-auto w-10 h-10 rounded-xl bg-void-900 border border-white/10 text-cyber-cyan flex items-center justify-center">
                <Icon className="w-5 h-5" />
              </div>

              <div>
                <span className="text-[10px] font-mono text-slate-500 uppercase">Stage 0{stage.id}</span>
                <h4 className="text-xs font-bold font-mono text-white leading-tight">{stage.name}</h4>
              </div>

              <Badge variant="healthy" size="sm" className="mx-auto">
                {stage.status}
              </Badge>
            </Card>
          );
        })}
      </div>

      {/* Stage Detail Inspector Card */}
      {(() => {
        const activeStage = mockPipelineStages.find((s) => s.id === activeStageId) || mockPipelineStages[0];
        return (
          <Card interactive={false} className="p-6 space-y-4 font-mono text-xs border border-white/10">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h4 className="text-base font-bold text-white">Stage {activeStage.id}: {activeStage.name}</h4>
              <Badge variant="active" size="md">
                Telemetry: {activeStage.metrics}
              </Badge>
            </div>
            <p className="text-sm font-sans text-slate-300 leading-relaxed">{activeStage.description}</p>
          </Card>
        );
      })()}
    </div>
  );
};
