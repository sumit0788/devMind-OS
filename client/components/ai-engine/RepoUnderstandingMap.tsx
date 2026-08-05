import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { GitMerge } from 'lucide-react';

export const RepoUnderstandingMap: React.FC = () => {
  const [selectedLayer, setSelectedLayer] = useState<'all' | 'modules' | 'services' | 'database'>('all');

  const mapNodes = [
    { title: 'Core UI Shell', type: 'Module', category: 'modules', tech: 'React 18 / Vite', status: 'Parsed' },
    { title: 'Auth Context Provider', type: 'Module', category: 'modules', tech: 'TypeScript AST', status: 'Parsed' },
    { title: 'Auth Gateway Service', type: 'Service', category: 'services', tech: 'Go + gRPC', status: 'Connected' },
    { title: 'PostgreSQL Relational DB', type: 'Database', category: 'database', tech: 'PostgreSQL 16', status: 'Indexed' },
    { title: 'Redis Cache Mesh', type: 'Service', category: 'services', tech: 'Redis Cluster', status: 'Synced' },
  ];

  const filteredMap = mapNodes.filter((n) => selectedLayer === 'all' || n.category === selectedLayer);

  return (
    <div className="space-y-6 font-sans select-none">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-white/10 pb-4 gap-3">
        <div>
          <h3 className="text-lg font-bold font-mono text-white flex items-center gap-2">
            <GitMerge className="w-5 h-5 text-cyber-cyan" />
            <span>Repository Code Map & System Relationships</span>
          </h3>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            VISUAL DEPENDENCY MATRIX • MODULES • SERVICES • DB TABLES
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 font-mono text-xs">
          {(['all', 'modules', 'services', 'database'] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setSelectedLayer(l)}
              className={`px-3 py-1 rounded-lg font-bold uppercase transition-all border ${
                selectedLayer === l
                  ? 'bg-cyber-cyan/20 border-cyber-cyan text-white shadow-glow-cyan'
                  : 'bg-void-900 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {/* Map Nodes Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredMap.map((node) => (
          <Card key={node.title} interactive glowColor="cyan" className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono text-slate-400 uppercase">{node.type}</span>
              <Badge variant="healthy" size="sm">
                {node.status}
              </Badge>
            </div>
            <h4 className="text-base font-bold font-mono text-white">{node.title}</h4>
            <p className="text-xs text-cyber-cyan font-mono">{node.tech}</p>
          </Card>
        ))}
      </div>
    </div>
  );
};
