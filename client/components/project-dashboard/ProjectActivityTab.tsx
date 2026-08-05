import React from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { mockCommits } from '../../data/mockPhase2Data';

export const ProjectActivityTab: React.FC = () => {
  return (
    <Card interactive={false} className="p-5 space-y-4 font-sans text-xs">
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <h3 className="text-sm font-bold font-mono text-white">Engineering Activity Timeline</h3>
        <span className="text-[10px] font-mono text-slate-500">COMMITS & DEPLOYS</span>
      </div>

      <div className="space-y-3">
        {mockCommits.map((c) => (
          <div key={c.id} className="flex items-center justify-between p-3.5 rounded-xl bg-void-900/80 border border-white/5">
            <div className="flex items-center gap-3">
              <img src={c.author.avatar} alt={c.author.name} className="w-8 h-8 rounded-lg object-cover border border-white/10" />
              <div>
                <div className="font-semibold text-white">{c.message}</div>
                <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                  {c.author.name} • commit: <span className="text-cyber-cyan">{c.hash}</span>
                </div>
              </div>
            </div>
            <Badge size="sm" variant="healthy">{c.timestamp}</Badge>
          </div>
        ))}
      </div>
    </Card>
  );
};
