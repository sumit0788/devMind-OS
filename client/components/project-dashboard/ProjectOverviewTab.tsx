import React from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import type { Project } from '../../types';
import { Cpu, ShieldCheck, Sparkles } from 'lucide-react';

interface ProjectOverviewTabProps {
  project: Project;
}

export const ProjectOverviewTab: React.FC<ProjectOverviewTabProps> = ({ project }) => {
  return (
    <div className="space-y-6">
      {/* AI Engine Status Banner */}
      <Card interactive glowColor="cyan" className="p-5 border-cyber-cyan/30 bg-cyber-cyan/5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyber-cyan/20 text-cyber-cyan flex items-center justify-center border border-cyber-cyan/40 shadow-glow-cyan shrink-0">
              <Cpu className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white font-mono">AI Code Graph Engine Active</h3>
              <p className="text-xs text-slate-400">AST parsing and semantic graph index is active for {project.name}.</p>
            </div>
          </div>
          <Badge variant="healthy" size="md">
            INDEXED {project.aiIndexingProgress}%
          </Badge>
        </div>

        {/* Progress bar */}
        <div className="w-full h-2 rounded-full bg-void-900 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-cyber-cyan to-cyber-indigo transition-all duration-500"
            style={{ width: `${project.aiIndexingProgress}%` }}
          />
        </div>
      </Card>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card interactive glowColor="emerald" className="p-4 space-y-1">
          <span className="text-[10px] font-mono text-slate-400 uppercase">SLA Health Score</span>
          <div className="text-2xl font-bold font-mono text-cyber-emerald">{project.healthScore}%</div>
          <p className="text-[11px] text-slate-400 font-mono">Zero Critical Vulnerabilities</p>
        </Card>

        <Card interactive glowColor="indigo" className="p-4 space-y-1">
          <span className="text-[10px] font-mono text-slate-400 uppercase">Active Branches</span>
          <div className="text-2xl font-bold font-mono text-white">{project.branchesCount} Branches</div>
          <p className="text-[11px] text-cyber-indigo font-mono">Default: main</p>
        </Card>

        <Card interactive glowColor="cyan" className="p-4 space-y-1">
          <span className="text-[10px] font-mono text-slate-400 uppercase">Total Commits</span>
          <div className="text-2xl font-bold font-mono text-white">{project.commitsCount} Commits</div>
          <p className="text-[11px] text-slate-400 font-mono">Updated {project.updatedAt}</p>
        </Card>
      </div>

      {/* Project Meta Info */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card interactive={false} className="p-5 space-y-3">
          <h4 className="text-xs font-bold font-mono text-white uppercase tracking-wider">
            Technical Specification
          </h4>
          <div className="space-y-2 text-xs font-mono">
            <div className="flex justify-between py-1.5 border-b border-white/5">
              <span className="text-slate-400">Framework</span>
              <span className="text-white font-semibold">{project.framework}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-white/5">
              <span className="text-slate-400">Primary Language</span>
              <span className="text-cyber-cyan font-semibold">{project.language}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-white/5">
              <span className="text-slate-400">Repository</span>
              <a href={project.repoUrl} target="_blank" rel="noreferrer" className="text-cyber-indigo underline truncate max-w-[200px]">
                {project.repoUrl}
              </a>
            </div>
            <div className="flex justify-between py-1.5 border-b border-white/5">
              <span className="text-slate-400">Deployment Target</span>
              <span className="text-cyber-emerald font-semibold">{project.deployEnv}</span>
            </div>
          </div>
        </Card>

        <Card interactive={false} className="p-5 space-y-3">
          <h4 className="text-xs font-bold font-mono text-white uppercase tracking-wider">
            Quick Project Actions
          </h4>
          <div className="space-y-2">
            <Button variant="secondary" size="sm" className="w-full justify-between" onClick={() => alert('Phase 2: Triggered AST Re-Index')}>
              <span>Trigger Full AST Re-Index</span>
              <Sparkles className="w-4 h-4 text-cyber-cyan" />
            </Button>
            <Button variant="secondary" size="sm" className="w-full justify-between" onClick={() => alert('Phase 2: Security Scan Started')}>
              <span>Run Dependency Audit</span>
              <ShieldCheck className="w-4 h-4 text-cyber-emerald" />
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
};
