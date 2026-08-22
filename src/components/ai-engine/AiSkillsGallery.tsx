import React from 'react';
import { Card } from '../ui/Card';
import { mockAiSkillAgents } from '../../data/mockPhase4Data';
import { Sparkles, ShieldCheck } from 'lucide-react';

export const AiSkillsGallery: React.FC = () => {
  return (
    <div className="space-y-6 font-sans select-none">
      <div className="border-b border-white/10 pb-4">
        <h3 className="text-lg font-bold font-mono text-white flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-cyber-cyan" />
          <span>Specialized AI Staff Engineer Agents</span>
        </h3>
        <p className="text-xs text-slate-400 font-mono mt-0.5">
          8 DOMAIN EXPERTS WITH DEEP REPOSITORY AST KNOWLEDGE
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {mockAiSkillAgents.map((agent) => (
          <Card key={agent.id} interactive glowColor="cyan" className="p-5 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyber-cyan/30 to-purple-500/30 border border-cyber-cyan/40 flex items-center justify-center shrink-0 text-cyber-cyan font-bold text-sm font-mono">
                  {agent.name ? agent.name[0].toUpperCase() : 'A'}
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white font-mono leading-tight">{agent.name}</h4>
                  <p className="text-[11px] text-cyber-cyan font-mono mt-0.5">{agent.role}</p>
                </div>
              </div>

              <p className="text-xs text-slate-300 font-sans line-clamp-3 leading-relaxed">
                {agent.description}
              </p>

              {/* Specialties */}
              <div className="flex flex-wrap gap-1 pt-1">
                {agent.specialties.map((s) => (
                  <span key={s} className="text-[10px] font-mono px-2 py-0.5 rounded bg-void-900 text-slate-300 border border-white/10">
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs font-mono">
              <div className="flex items-center gap-1 text-cyber-emerald font-bold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{agent.confidenceScore}% SLA</span>
              </div>
              <span className="text-slate-400 text-[10px]">{agent.queriesAnswered} solved</span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};
