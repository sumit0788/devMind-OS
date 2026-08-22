import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import type { RepoStats, Commit } from '../../types';
import { GitBranch } from 'lucide-react';

interface RepoHealthCardProps {
  stats: RepoStats;
  commits: Commit[];
}

export const RepoHealthCard: React.FC<RepoHealthCardProps> = ({ stats, commits }) => {
  const [selectedBranch, setSelectedBranch] = useState('main');

  return (
    <div className="space-y-6">
      {/* Top Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card interactive glowColor="cyan" className="p-4 space-y-2">
          <span className="text-[10px] font-mono text-slate-400 uppercase">Lines of Code</span>
          <div className="text-2xl font-bold font-mono text-white">{stats.loc}</div>
          <p className="text-[11px] text-cyber-cyan font-mono">14,200 Files Indexed</p>
        </Card>

        <Card interactive glowColor="emerald" className="p-4 space-y-2">
          <span className="text-[10px] font-mono text-slate-400 uppercase">Repo Health Score</span>
          <div className="text-2xl font-bold font-mono text-cyber-emerald">{stats.healthScore}/100</div>
          <p className="text-[11px] text-slate-400 font-mono">Zero Critical Flaws</p>
        </Card>

        <Card interactive glowColor="indigo" className="p-4 space-y-2">
          <span className="text-[10px] font-mono text-slate-400 uppercase">Code Coverage</span>
          <div className="text-2xl font-bold font-mono text-white">{stats.codeCoverage}</div>
          <p className="text-[11px] text-cyber-indigo font-mono">Integration Tests Passed</p>
        </Card>

        <Card interactive glowColor="rose" className="p-4 space-y-2">
          <span className="text-[10px] font-mono text-slate-400 uppercase">Open Pull Requests</span>
          <div className="text-2xl font-bold font-mono text-white">{stats.openPRs} Active</div>
          <p className="text-[11px] text-slate-400 font-mono">Avg Turnaround: 4.2 hrs</p>
        </Card>
      </div>

      {/* Language Breakdown Bar */}
      <Card interactive={false} className="p-5 space-y-3">
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="text-white font-bold">Language Composition</span>
          <span className="text-slate-400">Primary: TypeScript</span>
        </div>

        {/* Stacked Progress Bar */}
        <div className="h-3 rounded-full bg-void-900 overflow-hidden flex">
          {stats.languageDist.map((item, idx) => (
            <div
              key={idx}
              style={{ width: `${item.percentage}%`, backgroundColor: item.color }}
              className="h-full transition-all duration-500"
              title={`${item.language}: ${item.percentage}%`}
            />
          ))}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-4 pt-1">
          {stats.languageDist.map((item, idx) => (
            <div key={idx} className="flex items-center gap-1.5 text-xs font-mono">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
              <span className="text-slate-300">{item.language}</span>
              <span className="text-slate-500">{item.percentage}%</span>
            </div>
          ))}
        </div>
      </Card>

      {/* Branch Selector & Commit History Stream */}
      <Card interactive={false} className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between border-b border-white/10 pb-3 gap-2">
          <div className="flex items-center gap-3">
            <h4 className="text-sm font-bold font-mono text-white">Commit History</h4>
            <div className="flex items-center gap-1.5 bg-void-900 border border-white/10 px-2.5 py-1 rounded-lg text-xs font-mono">
              <GitBranch className="w-3.5 h-3.5 text-cyber-cyan" />
              <select
                value={selectedBranch}
                onChange={(e) => setSelectedBranch(e.target.value)}
                className="bg-transparent text-slate-200 outline-none cursor-pointer"
              >
                <option value="main">main</option>
                <option value="dev">dev</option>
                <option value="feature/redis-autoscale">feature/redis-autoscale</option>
              </select>
            </div>
          </div>

          <span className="text-[10px] font-mono text-slate-500">BRANCH: {selectedBranch}</span>
        </div>

        <div className="space-y-3">
          {commits.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between p-3 rounded-xl bg-void-900/80 border border-white/5 hover:border-cyber-cyan/30 transition-all text-xs"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyber-cyan/30 to-purple-500/30 border border-cyber-cyan/40 flex items-center justify-center text-xs font-bold text-cyber-cyan shrink-0">
                  {c.author.name ? c.author.name[0].toUpperCase() : 'A'}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-cyber-cyan">{c.hash}</span>
                    <span className="text-white font-medium">{c.message}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                    {c.author.name} • branch: <span className="text-slate-300">{c.branch}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 font-mono text-right shrink-0">
                <span className="text-cyber-emerald">+{c.stats.additions}</span>
                <span className="text-cyber-rose">-{c.stats.deletions}</span>
                <Badge size="sm" variant="neutral">
                  {c.timestamp}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
