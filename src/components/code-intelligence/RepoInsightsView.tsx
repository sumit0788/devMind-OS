import React from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { mockRepoInsights } from '../../data/mockPhase3Data';
import { BarChart3, Activity, GitCommit, FileCode, Users } from 'lucide-react';

export const RepoInsightsView: React.FC = () => {
  // Generate mock 52-week commit activity heatmap grid
  const heatmapWeeks = Array.from({ length: 24 }, (_, i) => i);
  const heatmapDays = Array.from({ length: 7 }, (_, i) => i);

  return (
    <div className="space-y-6 font-sans select-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-white/10 pb-4 gap-3">
        <div>
          <h3 className="text-lg font-bold font-mono text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-cyber-cyan" />
            <span>Repository Code Insights & Velocity Telemetry</span>
          </h3>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            CHURN METRICS • FILE SIZES • COMMIT HEATMAP
          </p>
        </div>

        <Badge variant="healthy" size="md">
          Overall Health Score: 98%
        </Badge>
      </div>

      {/* GitHub-style Commit Heatmap Calendar */}
      <Card interactive={false} className="p-5 space-y-3 font-mono text-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-white font-bold">
            <GitCommit className="w-4 h-4 text-cyber-cyan" />
            <span>24-Week Commit Activity Heatmap</span>
          </div>
          <span className="text-[10px] text-slate-400">4,280 Commits Total</span>
        </div>

        <div className="overflow-x-auto py-2">
          <div className="flex gap-1.5 min-w-[600px]">
            {heatmapWeeks.map((weekIdx) => (
              <div key={weekIdx} className="flex flex-col gap-1.5">
                {heatmapDays.map((dayIdx) => {
                  const intensity = (weekIdx * 7 + dayIdx) % 5;
                  let bgClass = 'bg-void-900 border-white/5';
                  if (intensity === 1) bgClass = 'bg-cyber-cyan/30 border-cyber-cyan/30';
                  if (intensity === 2) bgClass = 'bg-cyber-cyan/50 border-cyber-cyan/50';
                  if (intensity === 3) bgClass = 'bg-cyber-cyan/80 border-cyber-cyan';
                  if (intensity === 4) bgClass = 'bg-cyber-cyan shadow-glow-cyan';
                  return <div key={dayIdx} className={`w-3.5 h-3.5 rounded-sm border ${bgClass}`} />;
                })}
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Tables Grid: Largest Files & Most Changed Files */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Largest Files Table */}
        <Card interactive={false} className="p-5 space-y-3 font-mono text-xs">
          <div className="flex items-center gap-2 border-b border-white/10 pb-2.5 text-white font-bold">
            <FileCode className="w-4 h-4 text-cyber-cyan" />
            <span>Largest Files (by Size & LOC)</span>
          </div>

          <div className="space-y-2">
            {mockRepoInsights.largestFiles.map((file) => (
              <div key={file.path} className="flex items-center justify-between p-2.5 rounded-xl bg-void-900 border border-white/5">
                <span className="text-slate-200 truncate max-w-[220px]">{file.path}</span>
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="text-cyber-cyan font-bold">{file.size}</span>
                  <span className="text-slate-400">{file.lines} lines</span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Most Changed Files (Code Churn) */}
        <Card interactive={false} className="p-5 space-y-3 font-mono text-xs">
          <div className="flex items-center gap-2 border-b border-white/10 pb-2.5 text-white font-bold">
            <Activity className="w-4 h-4 text-cyber-indigo" />
            <span>Most Changed Files (High Churn)</span>
          </div>

          <div className="space-y-2">
            {mockRepoInsights.mostChangedFiles.map((file) => (
              <div key={file.path} className="flex items-center justify-between p-2.5 rounded-xl bg-void-900 border border-white/5">
                <span className="text-slate-200 truncate max-w-[220px]">{file.path}</span>
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="text-white font-bold">{file.commits} commits</span>
                  <span className="text-cyber-emerald font-mono">{file.churn}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Contributors Ranking */}
      <Card interactive={false} className="p-5 space-y-3 font-mono text-xs">
        <div className="flex items-center gap-2 border-b border-white/10 pb-2.5 text-white font-bold">
          <Users className="w-4 h-4 text-cyber-emerald" />
          <span>Top Engineering Contributors</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          {mockRepoInsights.contributors.map((c) => (
            <div key={c.name} className="p-3.5 rounded-xl bg-void-900 border border-white/5 space-y-1">
              <h5 className="font-bold text-white text-xs">{c.name}</h5>
              <p className="text-[10px] text-slate-400">{c.role}</p>
              <div className="pt-2 text-cyber-emerald font-bold text-sm">{c.commits} Commits</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
