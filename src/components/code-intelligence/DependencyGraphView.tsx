import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { mockDependencyNodes } from '../../data/mockPhase3Data';
import { ZoomIn, ZoomOut, RotateCcw, Maximize2, GitMerge, Search } from 'lucide-react';

export const DependencyGraphView: React.FC = () => {
  const [zoomLevel, setZoomLevel] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('node_app');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const selectedNode = mockDependencyNodes.find((n) => n.id === selectedNodeId) || mockDependencyNodes[0];

  const filteredNodes = mockDependencyNodes.filter(
    (n) =>
      n.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.type.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <Card
      interactive={false}
      className={`p-5 font-sans border border-white/10 select-none transition-all ${
        isFullscreen ? 'fixed inset-4 z-50 bg-void-950/95 backdrop-blur-2xl overflow-y-auto' : ''
      }`}
    >
      {/* Controls Header */}
      <div className="flex flex-wrap items-center justify-between border-b border-white/10 pb-4 gap-3">
        <div className="flex items-center gap-3">
          <h3 className="text-sm font-bold font-mono text-white flex items-center gap-2">
            <GitMerge className="w-4 h-4 text-cyber-cyan" />
            <span>Interactive AST Dependency Topology</span>
          </h3>
          <span className="text-[10px] font-mono text-slate-500">MODULE GRAPH • IMPORTS & EXPORTS</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search module..."
              className="bg-void-900 border border-white/10 text-slate-100 placeholder-slate-500 rounded-lg text-xs pl-8 pr-2 py-1 outline-none focus:border-cyber-cyan font-mono"
            />
          </div>

          {/* Zoom Buttons */}
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.min(1.5, z + 0.1))}
            className="p-1.5 rounded-lg bg-void-900 border border-white/10 text-slate-300 hover:text-white"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.1))}
            className="p-1.5 rounded-lg bg-void-900 border border-white/10 text-slate-300 hover:text-white"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoomLevel(1)}
            className="p-1.5 rounded-lg bg-void-900 border border-white/10 text-slate-300 hover:text-white"
            title="Reset Zoom"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-1.5 rounded-lg bg-void-900 border border-white/10 text-slate-300 hover:text-white"
            title="Toggle Fullscreen"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Graph Visual Area + Node Detail Inspector */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 pt-4">
        {/* Interactive Canvas Grid (3 cols) */}
        <div
          className="md:col-span-3 bg-void-950 p-6 rounded-2xl border border-white/5 min-h-[360px] flex items-center justify-center overflow-hidden relative"
          style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center' }}
        >
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 w-full max-w-xl">
            {filteredNodes.map((node) => {
              const isSelected = selectedNodeId === node.id;
              return (
                <div
                  key={node.id}
                  onClick={() => setSelectedNodeId(node.id)}
                  className={`p-4 rounded-xl border text-left cursor-pointer transition-all duration-300 shadow-xl ${
                    isSelected
                      ? 'bg-cyber-cyan/20 border-cyber-cyan text-white shadow-glow-cyan scale-105'
                      : 'bg-void-900 border-white/10 text-slate-300 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono font-bold text-xs">
                    <span className="truncate">{node.label}</span>
                    <Badge variant={node.type === 'package' ? 'warning' : 'healthy'} size="sm">
                      {node.type}
                    </Badge>
                  </div>

                  <div className="mt-3 pt-2 border-t border-white/10 text-[10px] font-mono text-slate-400 flex justify-between">
                    <span>{node.imports.length} imports</span>
                    <span>{node.exports.length} exports</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Node AST Inspector (1 col) */}
        <div className="md:col-span-1 bg-void-900/80 p-4 rounded-2xl border border-white/10 space-y-4 font-mono text-xs">
          <div className="border-b border-white/10 pb-2">
            <h4 className="font-bold text-white text-sm">{selectedNode.label}</h4>
            <Badge variant="active" size="sm" className="mt-1">
              Type: {selectedNode.type}
            </Badge>
          </div>

          <div>
            <div className="text-[10px] text-slate-400 uppercase font-bold mb-1">Imports ({selectedNode.imports.length})</div>
            <div className="flex flex-wrap gap-1">
              {selectedNode.imports.length === 0 ? (
                <span className="text-[10px] text-slate-600">None</span>
              ) : (
                selectedNode.imports.map((imp) => (
                  <span key={imp} className="px-2 py-0.5 rounded bg-void-950 text-cyber-cyan text-[10px] border border-white/10">
                    {imp}
                  </span>
                ))
              )}
            </div>
          </div>

          <div>
            <div className="text-[10px] text-slate-400 uppercase font-bold mb-1">Exports ({selectedNode.exports.length})</div>
            <div className="flex flex-wrap gap-1">
              {selectedNode.exports.map((exp) => (
                <span key={exp} className="px-2 py-0.5 rounded bg-void-950 text-cyber-emerald text-[10px] border border-white/10">
                  {exp}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
};
