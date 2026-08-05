import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { GitBranch, UploadCloud } from 'lucide-react';

export const GitProviderConnect: React.FC = () => {
  const [connectedProvider, setConnectedProvider] = useState<string | null>('GitHub');

  const providers = [
    {
      name: 'GitHub Enterprise',
      icon: GitBranch,
      desc: 'Connect GitHub Organization repositories & OAuth Webhooks.',
      status: 'Connected',
    },
    {
      name: 'GitLab Self-Hosted',
      icon: GitBranch,
      desc: 'Connect GitLab CI/CD pipelines and Merge Request telemetry.',
      status: 'Available',
    },
    {
      name: 'Bitbucket Cloud',
      icon: GitBranch,
      desc: 'Connect Atlassian Bitbucket pipelines and workspace repos.',
      status: 'Available',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {providers.map((p) => {
          const isConnected = connectedProvider === p.name || (p.name.includes('GitHub') && connectedProvider === 'GitHub');
          return (
            <Card key={p.name} interactive glowColor={isConnected ? 'cyan' : 'indigo'} className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="p-2.5 rounded-xl bg-void-900 border border-white/10 text-cyber-cyan">
                  <p.icon className="w-5 h-5" />
                </div>
                <Badge variant={isConnected ? 'healthy' : 'neutral'} size="sm">
                  {isConnected ? 'Connected' : 'Available'}
                </Badge>
              </div>

              <div>
                <h4 className="text-sm font-bold text-white font-mono">{p.name}</h4>
                <p className="text-xs text-slate-400 mt-1 leading-snug">{p.desc}</p>
              </div>

              <Button
                variant={isConnected ? 'secondary' : 'primary'}
                size="sm"
                className="w-full"
                onClick={() => setConnectedProvider(isConnected ? null : p.name)}
              >
                {isConnected ? 'Disconnect Integration' : `Connect ${p.name.split(' ')[0]}`}
              </Button>
            </Card>
          );
        })}
      </div>

      {/* Drag and Drop Zip Upload UI */}
      <Card interactive glowColor="indigo" className="p-6 border-dashed border-2 border-white/20 text-center space-y-3">
        <div className="mx-auto w-12 h-12 rounded-2xl bg-cyber-indigo/10 border border-cyber-indigo/30 flex items-center justify-center text-cyber-indigo shadow-glow-indigo">
          <UploadCloud className="w-6 h-6 animate-bounce" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-white font-mono">Drag & Drop Repository Archive</h4>
          <p className="text-xs text-slate-400 mt-0.5">
            Upload `.zip` or `.tar.gz` source code snapshot for instant AI graph indexing.
          </p>
        </div>
        <Button variant="outline" size="sm" className="mx-auto">
          Browse Archive File
        </Button>
      </Card>
    </div>
  );
};
