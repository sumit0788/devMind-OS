import React, { useState } from 'react';
import { AIRadarView } from '../components/intelligence/AIRadarView';
import { AiKnowledgeCenter } from '../components/ai-engine/AiKnowledgeCenter';
import { AiAssistantView } from '../components/ai-engine/AiAssistantView';
import { AiPipelineVisualizer } from '../components/ai-engine/AiPipelineVisualizer';
import { RepoUnderstandingMap } from '../components/ai-engine/RepoUnderstandingMap';
import { ExplainabilityInspector } from '../components/ai-engine/ExplainabilityInspector';
import { AiSkillsGallery } from '../components/ai-engine/AiSkillsGallery';
import { AiPlaygroundView } from '../components/ai-engine/AiPlaygroundView';
import { Brain, MessageSquare, GitMerge, ShieldCheck, Sparkles, Terminal, Activity, Radar } from 'lucide-react';
import { clsx } from 'clsx';

export const AiEnginePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<
    'radar' | 'knowledge-center' | 'assistant' | 'pipeline' | 'repo-map' | 'explainability' | 'skills' | 'playground'
  >('radar');

  const tabs = [
    { id: 'radar', label: 'AI Radar Diagnostics', icon: Radar },
    { id: 'knowledge-center', label: 'Knowledge Center', icon: Brain },
    { id: 'assistant', label: 'AI Assistant', icon: MessageSquare },
    { id: 'pipeline', label: 'AI Pipeline', icon: Activity },
    { id: 'repo-map', label: 'Repo Map', icon: GitMerge },
    { id: 'explainability', label: 'Explainability', icon: ShieldCheck },
    { id: 'skills', label: 'AI Skills & Agents', icon: Sparkles },
    { id: 'playground', label: 'AI Playground', icon: Terminal },
  ] as const;

  return (
    <div className="space-y-6 font-sans select-none pb-12">
      {/* Header */}
      <div className="border-b border-white/10 pb-6">
        <h1 className="text-2xl font-bold font-mono tracking-tight text-white flex items-center gap-2">
          <Brain className="w-6 h-6 text-cyber-cyan animate-pulse" />
          <span>AI Knowledge & Radar Engine</span>
        </h1>
        <p className="text-xs text-slate-400 font-mono mt-1">
          EXPLAINABLE AI WORKSPACE • REAL 8-AXIS RADAR DIAGNOSTICS • FULL REPOSITORY CONTEXT
        </p>
      </div>

      {/* 8 Navigation Tabs Bar */}
      <div className="flex items-center gap-1.5 border-b border-white/10 overflow-x-auto no-scrollbar pb-1">
        {tabs.map((t) => (
          <button
            type="button"
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={clsx(
              'flex items-center gap-2 px-3.5 py-2 text-xs font-mono font-bold rounded-xl whitespace-nowrap transition-all outline-none focus-visible:ring-2 focus-visible:ring-cyber-cyan',
              activeTab === t.id
                ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/30 shadow-glow-cyan'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            )}
          >
            <t.icon className="w-4 h-4" />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Display Tab Content */}
      <div>
        {activeTab === 'radar' && <AIRadarView />}
        {activeTab === 'knowledge-center' && <AiKnowledgeCenter />}
        {activeTab === 'assistant' && <AiAssistantView />}
        {activeTab === 'pipeline' && <AiPipelineVisualizer />}
        {activeTab === 'repo-map' && <RepoUnderstandingMap />}
        {activeTab === 'explainability' && <ExplainabilityInspector />}
        {activeTab === 'skills' && <AiSkillsGallery />}
        {activeTab === 'playground' && <AiPlaygroundView />}
      </div>
    </div>
  );
};
