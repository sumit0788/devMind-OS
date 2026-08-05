import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { mockApiEndpoints } from '../../data/mockPhase3Data';
import { Server, Lock, Search, Code2 } from 'lucide-react';

export const ApiExplorerView: React.FC = () => {
  const [selectedMethod, setSelectedMethod] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeEndpointId, setActiveEndpointId] = useState<string>(mockApiEndpoints[0].id);

  const filteredEndpoints = mockApiEndpoints.filter((ep) => {
    const matchesMethod = selectedMethod === 'ALL' || ep.method === selectedMethod;
    const matchesSearch =
      ep.path.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ep.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ep.group.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesMethod && matchesSearch;
  });

  const activeEp = mockApiEndpoints.find((ep) => ep.id === activeEndpointId) || mockApiEndpoints[0];

  const getMethodBadgeClass = (method: string) => {
    switch (method) {
      case 'GET':
        return 'bg-cyber-cyan/20 text-cyber-cyan border-cyber-cyan/40';
      case 'POST':
        return 'bg-cyber-emerald/20 text-cyber-emerald border-cyber-emerald/40';
      case 'PUT':
        return 'bg-cyber-indigo/20 text-cyber-indigo border-cyber-indigo/40';
      case 'DELETE':
        return 'bg-cyber-rose/20 text-cyber-rose border-cyber-rose/40';
      default:
        return 'bg-white/10 text-slate-300';
    }
  };

  return (
    <div className="space-y-6 font-sans select-none">
      {/* Header & Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-white/10 pb-4 gap-4">
        <div>
          <h3 className="text-lg font-bold font-mono text-white flex items-center gap-2">
            <Server className="w-5 h-5 text-cyber-cyan" />
            <span>REST API Discovery & Schema Explorer</span>
          </h3>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            AUTOMATICALLY DISCOVERED ROUTE ENDPOINTS • OpenAPI v3 Specs
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Method Pills */}
          {['ALL', 'GET', 'POST', 'PUT', 'DELETE'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setSelectedMethod(m)}
              className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition-all border ${
                selectedMethod === m
                  ? 'bg-cyber-cyan/20 border-cyber-cyan text-white shadow-glow-cyan'
                  : 'bg-void-900 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid: Endpoint List (left) + Payload Explorer (right) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Endpoint List (5 cols) */}
        <div className="md:col-span-5 space-y-3">
          <div className="relative mb-3">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search route path or description..."
              className="w-full bg-void-900 border border-white/10 text-slate-100 placeholder-slate-500 rounded-xl text-xs pl-9 pr-3 py-2 outline-none focus:border-cyber-cyan font-mono"
            />
          </div>

          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
            {filteredEndpoints.map((ep) => {
              const isSelected = ep.id === activeEndpointId;
              return (
                <Card
                  key={ep.id}
                  interactive
                  onClick={() => setActiveEndpointId(ep.id)}
                  className={`p-3.5 space-y-2 border transition-all ${
                    isSelected ? 'bg-void-850 border-cyber-cyan shadow-glow-cyan' : 'border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-xs">
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${getMethodBadgeClass(ep.method)}`}>
                      {ep.method}
                    </span>
                    <span className="text-slate-400 text-[11px] truncate max-w-[200px]">{ep.path}</span>
                  </div>
                  <p className="text-xs text-slate-300 font-sans line-clamp-1">{ep.description}</p>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Right JSON Request/Response Inspector (7 cols) */}
        <div className="md:col-span-7 space-y-4">
          <Card interactive={false} className="p-5 space-y-4 font-mono text-xs">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <span className={`px-2.5 py-1 rounded border font-bold ${getMethodBadgeClass(activeEp.method)}`}>
                  {activeEp.method}
                </span>
                <span className="text-white font-bold text-sm">{activeEp.path}</span>
              </div>

              {activeEp.authRequired && (
                <Badge variant="healthy" size="sm">
                  <Lock className="w-3 h-3 mr-1 inline" /> Bearer JWT
                </Badge>
              )}
            </div>

            <p className="text-xs font-sans text-slate-300 leading-relaxed">{activeEp.description}</p>

            {/* Request Body if applicable */}
            {activeEp.requestBody && (
              <div className="space-y-1.5">
                <div className="text-[10px] text-slate-400 uppercase font-bold flex items-center gap-1">
                  <Code2 className="w-3 h-3 text-cyber-cyan" />
                  <span>Request Payload Schema (JSON)</span>
                </div>
                <pre className="p-3 bg-void-950 rounded-xl border border-white/5 text-cyber-cyan font-mono text-xs overflow-x-auto">
                  <code>{activeEp.requestBody}</code>
                </pre>
              </div>
            )}

            {/* Response Payload */}
            <div className="space-y-1.5">
              <div className="text-[10px] text-slate-400 uppercase font-bold flex items-center gap-1">
                <Code2 className="w-3 h-3 text-cyber-emerald" />
                <span>Response Payload Schema (200 OK)</span>
              </div>
              <pre className="p-3 bg-void-950 rounded-xl border border-white/5 text-cyber-emerald font-mono text-xs overflow-x-auto">
                <code>{activeEp.responsePayload}</code>
              </pre>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
