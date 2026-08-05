import React, { useState } from 'react';
import { CursorCodeIntelligenceView } from '../components/code-intelligence/CursorCodeIntelligenceView';
import { RepoExplorer } from '../components/code-intelligence/RepoExplorer';
import { FileViewer } from '../components/code-intelligence/FileViewer';
import { ProjectAnalyzerCard } from '../components/code-intelligence/ProjectAnalyzerCard';
import { DependencyGraphView } from '../components/code-intelligence/DependencyGraphView';
import { ApiExplorerView } from '../components/code-intelligence/ApiExplorerView';
import { DatabaseErDiagram } from '../components/code-intelligence/DatabaseErDiagram';
import { SystemArchitectureView } from '../components/code-intelligence/SystemArchitectureView';
import { RepoInsightsView } from '../components/code-intelligence/RepoInsightsView';
import { Cpu, Code2, Server, Database, GitMerge, BarChart3, ListTree, FileCode, Sparkles } from 'lucide-react';
import { clsx } from 'clsx';

export const CodeIntelligencePage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<
    'cursor-audit' | 'explorer' | 'file-viewer' | 'analyzer' | 'dependencies' | 'api' | 'database' | 'architecture' | 'insights'
  >('cursor-audit');
  const [selectedFilepath, setSelectedFilepath] = useState<string>('src/App.tsx');

  const tabs = [
    { id: 'cursor-audit', label: 'Cursor Code Intelligence', icon: Sparkles },
    { id: 'explorer', label: 'Repo Explorer', icon: ListTree },
    { id: 'file-viewer', label: 'File Viewer', icon: FileCode },
    { id: 'analyzer', label: 'Project Analyzer', icon: Cpu },
    { id: 'dependencies', label: 'Dependency Graph', icon: GitMerge },
    { id: 'api', label: 'API Explorer', icon: Server },
    { id: 'database', label: 'Database Schema', icon: Database },
    { id: 'architecture', label: 'System Architecture', icon: Code2 },
    { id: 'insights', label: 'Repository Insights', icon: BarChart3 },
  ] as const;

  const handleSelectFileFromExplorer = (filepath: string) => {
    setSelectedFilepath(filepath);
    setActiveTab('file-viewer');
  };

  return (
    <div className="space-y-6 font-sans select-none pb-12">
      {/* Header */}
      <div className="border-b border-white/10 pb-6">
        <h1 className="text-2xl font-bold font-mono tracking-tight text-white flex items-center gap-2">
          <Cpu className="w-6 h-6 text-cyber-cyan animate-pulse" />
          <span>Code Intelligence Engine</span>
        </h1>
        <p className="text-xs text-slate-400 font-mono mt-1">
          STRUCTURAL AST ANALYSIS • CURSOR-STYLE CODE AUDIT • DEAD CODE, CYCLOMATIC COMPLEXITY & CIRCULAR IMPORTS
        </p>
      </div>

      {/* 9 Module Navigation Tabs Bar */}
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

      {/* Module Content Display */}
      <div>
        {activeTab === 'cursor-audit' && <CursorCodeIntelligenceView />}
        {activeTab === 'explorer' && (
          <RepoExplorer onSelectFile={handleSelectFileFromExplorer} selectedFile={selectedFilepath} />
        )}
        {activeTab === 'file-viewer' && <FileViewer initialFile={selectedFilepath} />}
        {activeTab === 'analyzer' && <ProjectAnalyzerCard />}
        {activeTab === 'dependencies' && <DependencyGraphView />}
        {activeTab === 'api' && <ApiExplorerView />}
        {activeTab === 'database' && <DatabaseErDiagram />}
        {activeTab === 'architecture' && <SystemArchitectureView />}
        {activeTab === 'insights' && <RepoInsightsView />}
      </div>
    </div>
  );
};
