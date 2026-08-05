import React from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Cpu, Database, Server, Zap, ShieldCheck, Globe } from 'lucide-react';

export const SystemArchitectureView: React.FC = () => {
  const archNodes = [
    { id: 'n1', title: 'Frontend OS Shell', tech: 'React 18 + Vite', icon: Cpu, type: 'Client UI', status: 'Optimal', latency: '2.4ms' },
    { id: 'n2', title: 'API Gateway Mesh', tech: 'Go + gRPC', icon: Server, type: 'Gateway', status: 'Healthy', latency: '8.4ms' },
    { id: 'n3', title: 'Primary Relational DB', tech: 'PostgreSQL 16', icon: Database, type: 'Storage', status: 'Synced', latency: '12.1ms' },
    { id: 'n4', title: 'In-Memory Cache', tech: 'Redis Cluster v7', icon: Zap, type: 'Caching', status: 'Healthy', latency: '0.8ms' },
    { id: 'n5', title: 'Async Task Swarm', tech: 'Kafka + Go Workers', icon: Cpu, type: 'Workers', status: 'Running', latency: '14ms' },
    { id: 'n6', title: 'Cloud Infrastructure', tech: 'AWS EKS + Vercel', icon: Globe, type: 'Cloud Host', status: 'Active', latency: 'N/A' },
  ];

  return (
    <div className="space-y-6 font-sans select-none">
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div>
          <h3 className="text-lg font-bold font-mono text-white flex items-center gap-2">
            <Cpu className="w-5 h-5 text-cyber-cyan" />
            <span>Automated Distributed System Architecture</span>
          </h3>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            MULTI-TIER TOPOLOGY • REAL-TIME MICROSERVICE MESH
          </p>
        </div>

        <Badge variant="healthy" size="md">
          <ShieldCheck className="w-3.5 h-3.5 mr-1 inline" /> 100% SLA SLA Healthy
        </Badge>
      </div>

      {/* Interactive Topology Graph Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {archNodes.map((node) => (
          <Card key={node.id} interactive glowColor="cyan" className="p-5 space-y-3 relative group">
            <div className="flex items-center justify-between">
              <div className="p-2.5 rounded-xl bg-void-900 border border-white/10 text-cyber-cyan group-hover:scale-110 transition-transform">
                <node.icon className="w-5 h-5" />
              </div>
              <Badge variant="healthy" size="sm">
                {node.status}
              </Badge>
            </div>

            <div>
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">{node.type}</span>
              <h4 className="text-base font-bold font-mono text-white">{node.title}</h4>
              <p className="text-xs text-cyber-cyan font-mono mt-0.5">{node.tech}</p>
            </div>

            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs font-mono text-slate-400">
              <span>P99 Latency:</span>
              <span className="text-white font-semibold">{node.latency}</span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};
