import React from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Terminal, ExternalLink } from 'lucide-react';

export const ProjectDeploymentsTab: React.FC = () => {
  const deployments = [
    { env: 'Production', url: 'https://devmind.os', status: 'healthy', build: 'v2.4.0-stable', time: '10 mins ago' },
    { env: 'Staging Preview', url: 'https://staging.devmind.os', status: 'healthy', build: 'v2.4.1-rc', time: '1 hr ago' },
    { env: 'PR-1402 Canary', url: 'https://pr-1402.devmind.os', status: 'active', build: 'v2.4.1-canary', time: '2 hrs ago' },
  ];

  return (
    <Card interactive={false} className="p-5 space-y-4 font-sans text-xs">
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <h3 className="text-sm font-bold font-mono text-white">Deployment Environments</h3>
        <span className="text-[10px] font-mono text-slate-500">MULTI-REGION PIPELINE</span>
      </div>

      <div className="space-y-3">
        {deployments.map((d) => (
          <div key={d.env} className="flex items-center justify-between p-3.5 rounded-xl bg-void-900 border border-white/5">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-void-850 text-cyber-cyan border border-white/10">
                <Terminal className="w-4 h-4" />
              </div>
              <div>
                <div className="font-bold text-white font-mono flex items-center gap-2">
                  <span>{d.env}</span>
                  <a href={d.url} target="_blank" rel="noreferrer" className="text-cyber-cyan hover:underline flex items-center gap-1 text-[11px]">
                    <span>{d.url}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="text-[10px] text-slate-400 font-mono mt-0.5">Build: {d.build} • {d.time}</div>
              </div>
            </div>
            <Badge variant="healthy" size="sm">{d.status}</Badge>
          </div>
        ))}
      </div>
    </Card>
  );
};
