import React from 'react';
import { Card } from '../ui/Card';

export const ProjectInsightsTab: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card interactive glowColor="cyan" className="p-4 space-y-2">
          <span className="text-[10px] font-mono text-slate-400 uppercase">PR Review Turnaround</span>
          <div className="text-2xl font-bold font-mono text-white">4.2 Hours</div>
          <p className="text-[11px] text-cyber-emerald font-mono">-38% vs last sprint</p>
        </Card>

        <Card interactive glowColor="indigo" className="p-4 space-y-2">
          <span className="text-[10px] font-mono text-slate-400 uppercase">Deployment Frequency</span>
          <div className="text-2xl font-bold font-mono text-white">18 deploys/day</div>
          <p className="text-[11px] text-cyber-indigo font-mono">Automated CI/CD Canary</p>
        </Card>
      </div>
    </div>
  );
};
