import React from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Cpu, Activity, Database, Shield, ArrowRight } from 'lucide-react';

export const ProjectArchitectureTab: React.FC = () => {
  const nodes = [
    { name: 'Auth & Identity Gateway', icon: Shield, type: 'API Gateway', status: '8.4ms', glow: 'cyan' as const },
    { name: 'DevMind Core Engine', icon: Cpu, type: 'Microservice', status: '14.2ms', glow: 'indigo' as const },
    { name: 'Redis Cache Mesh', icon: Activity, type: 'In-Memory Cache', status: '1.2ms', glow: 'emerald' as const },
    { name: 'Vector Embeddings DB', icon: Database, type: 'AI Database', status: '34.8ms', glow: 'rose' as const },
  ];

  return (
    <Card interactive={false} className="p-6 space-y-6">
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div>
          <h3 className="text-sm font-bold text-white font-mono">Microservice Topology Mesh</h3>
          <p className="text-xs text-slate-400 font-sans">Live AST dependency call graph across active service nodes.</p>
        </div>
        <Badge variant="healthy" size="md">
          DYNAMIC AST GRAPH
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative">
        {nodes.map((node, idx) => (
          <div key={idx} className="relative flex flex-col items-center">
            <Card interactive glowColor={node.glow} className="w-full p-4 space-y-3 text-center">
              <div className="w-10 h-10 rounded-xl bg-void-900 border border-white/10 flex items-center justify-center mx-auto text-cyber-cyan">
                <node.icon className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white font-mono">{node.name}</h4>
                <span className="text-[10px] text-slate-500 font-mono">{node.type}</span>
              </div>
              <Badge size="sm" variant="healthy" className="mx-auto">
                {node.status}
              </Badge>
            </Card>

            {idx < nodes.length - 1 && (
              <div className="hidden md:flex absolute -right-3 top-1/2 -translate-y-1/2 z-20 text-cyber-cyan animate-pulse">
                <ArrowRight className="w-5 h-5" />
              </div>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
};
