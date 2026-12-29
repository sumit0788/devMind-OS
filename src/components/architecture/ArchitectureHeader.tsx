import React from 'react';
import { Terminal, Download, Zap, GitBranch, CheckCircle, RefreshCw } from 'lucide-react';
import { Button } from '../ui/Button';
import type { RepositoryAnalysisPayload } from '../../context/RepositoryContext';

interface ArchitectureHeaderProps {
  repo: RepositoryAnalysisPayload;
  onExport?: () => void;
  onOpenSimulator?: () => void;
  nodesCount?: number;
  edgesCount?: number;
  viewMode?: 'LEVEL_1' | 'LEVEL_2' | 'LEVEL_3';
  onViewModeChange?: (mode: 'LEVEL_1' | 'LEVEL_2' | 'LEVEL_3') => void;
}

export const ArchitectureHeader: React.FC<ArchitectureHeaderProps> = ({
  repo,
  onExport,
  onOpenSimulator,
  nodesCount = 1248,
  edgesCount = 2731,
}) => {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-5 font-mono select-none">
      <div className="space-y-1">
        {/* Top Eyebrow Tag */}
        <div className="flex items-center gap-2 text-xs text-cyber-cyan uppercase tracking-wider font-bold">
          <Terminal className="w-4 h-4 text-cyber-cyan" />
          <span>ARCHITECTURE COMMAND CENTER</span>
          <span className="text-[10px] text-slate-500">•</span>
          <span className="text-slate-400 font-sans font-normal text-[11px]">{repo.name}</span>
        </div>

        {/* Title */}
        <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-3">
          <span>System Architecture</span>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-cyber-cyan/15 text-cyber-cyan border border-cyber-cyan/30">
            {repo.name}
          </span>
        </h1>

        {/* Subtitle */}
        <p className="text-xs text-slate-400 font-sans">
          Understand how your system is structured, how it communicates, where it is fragile, and what will break before you change it.
        </p>

        {/* Repository Synced Status Bar */}
        <div className="flex items-center gap-3 pt-1 text-[11px] text-slate-400 font-mono">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold">
            <CheckCircle className="w-3 h-3 text-emerald-400" />
            <span>Repository Synced</span>
          </span>

          <span className="inline-flex items-center gap-1 text-slate-300">
            <GitBranch className="w-3 h-3 text-cyber-cyan" />
            <span>{repo.defaultBranch || 'main'}</span>
          </span>

          <span>•</span>
          <span className="text-slate-300 font-bold">{nodesCount.toLocaleString()} files</span>
          <span>•</span>
          <span className="text-slate-300 font-bold">{edgesCount.toLocaleString()} relationships</span>
          <span>•</span>
          <span className="text-slate-500 flex items-center gap-1">
            <RefreshCw className="w-3 h-3" />
            Last analyzed 2m ago
          </span>
        </div>
      </div>

      {/* Navigation Actions */}
      <div className="flex items-center gap-3 shrink-0 text-xs">
        {onExport && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onExport}
            className="text-slate-300 border-white/15"
            leftIcon={<Download className="w-3.5 h-3.5 text-cyber-cyan" />}
          >
            Export
          </Button>
        )}

        {onOpenSimulator && (
          <Button
            variant="primary"
            size="sm"
            onClick={onOpenSimulator}
            className="shadow-glow-cyan font-bold"
            leftIcon={<Zap className="w-3.5 h-3.5" />}
          >
            Simulator
          </Button>
        )}
      </div>
    </div>
  );
};
