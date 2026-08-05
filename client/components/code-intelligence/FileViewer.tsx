import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { X, Lock, FileCode } from 'lucide-react';

interface FileViewerProps {
  initialFile?: string;
}

export const FileViewer: React.FC<FileViewerProps> = ({ initialFile = 'src/App.tsx' }) => {
  const [openTabs, setOpenTabs] = useState<string[]>([
    'src/App.tsx',
    'src/context/AuthContext.tsx',
    'src/components/ui/Card.tsx',
  ]);
  const [activeTab, setActiveTab] = useState<string>(initialFile);

  const closeTab = (fileToClose: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const filtered = openTabs.filter((t) => t !== fileToClose);
    setOpenTabs(filtered);
    if (activeTab === fileToClose && filtered.length > 0) {
      setActiveTab(filtered[0]);
    }
  };

  const sampleCodeSnippet = `// DevMind OS — Code Intelligence File Viewer
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export interface CodeIntelligenceState {
  astIndexed: boolean;
  activeGraphNodes: number;
  healthScore: number;
}

export const CodeViewerEngine: React.FC = () => {
  const [metrics, setMetrics] = useState<CodeIntelligenceState>({
    astIndexed: true,
    activeGraphNodes: 142,
    healthScore: 99.4,
  });

  useEffect(() => {
    console.log("[DevMind OS] AST Kernel telemetry connected.");
  }, []);

  return (
    <div className="code-viewer-canvas font-mono text-xs">
      <header className="flex justify-between border-b">
        <h1>{metrics.astIndexed ? "AST Synced" : "Parsing..."}</h1>
      </header>
    </div>
  );
};`;

  const lines = sampleCodeSnippet.split('\n');

  return (
    <Card interactive={false} className="p-0 overflow-hidden font-mono text-xs border border-white/10 select-none">
      {/* File Tabs Bar */}
      <div className="flex items-center gap-1 bg-void-950 px-2 pt-2 border-b border-white/10 overflow-x-auto no-scrollbar">
        {openTabs.map((tab) => (
          <div
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex items-center gap-2 px-3 py-2 rounded-t-xl text-xs cursor-pointer border-t border-x transition-all ${
              activeTab === tab
                ? 'bg-void-900 border-white/15 text-cyber-cyan font-bold shadow-glow-cyan'
                : 'bg-void-950 border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            <span>{tab.split('/').pop()}</span>
            <button
              type="button"
              onClick={(e) => closeTab(tab, e)}
              className="p-0.5 rounded hover:bg-white/10 text-slate-500 hover:text-white"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}

        <div className="ml-auto flex items-center gap-2 pb-2 pr-2">
          <Badge variant="healthy" size="sm">
            <Lock className="w-3 h-3 mr-1 inline" /> Read Only
          </Badge>
          <Badge variant="active" size="sm">
            TSX / React
          </Badge>
        </div>
      </div>

      {/* Main Canvas + Minimap Grid */}
      <div className="grid grid-cols-12 bg-void-950 min-h-[380px]">
        {/* Main Code View (10 cols) */}
        <div className="col-span-11 p-4 overflow-x-auto flex">
          {/* Line Numbers */}
          <div className="pr-4 border-r border-white/10 text-slate-600 text-right select-none space-y-1">
            {lines.map((_, i) => (
              <div key={i}>{i + 1}</div>
            ))}
          </div>

          {/* Syntax Code Content */}
          <pre className="pl-4 text-slate-200 leading-relaxed font-mono overflow-x-auto space-y-1">
            <code>
              {lines.map((line, i) => (
                <div key={i} className="hover:bg-white/5 px-1 rounded">
                  {line.includes('import') && <span className="text-cyber-rose">import </span>}
                  {line.includes('export') && <span className="text-cyber-rose">export </span>}
                  {line.includes('const') && <span className="text-cyber-cyan">const </span>}
                  {line.includes('function') && <span className="text-cyber-indigo">function </span>}
                  {!line.includes('import') && !line.includes('export') && !line.includes('const') && !line.includes('function') && (
                    <span>{line}</span>
                  )}
                </div>
              ))}
            </code>
          </pre>
        </div>

        {/* Minimap Preview Sidebar (1 col) */}
        <div className="col-span-1 bg-void-900/80 border-l border-white/10 p-1.5 flex flex-col justify-between select-none">
          <div className="space-y-1 opacity-60">
            {lines.map((l, i) => (
              <div
                key={i}
                className="h-1 rounded bg-white/20"
                style={{ width: `${Math.min(100, Math.max(20, l.length * 2))}%` }}
              />
            ))}
          </div>
          <div className="text-[9px] text-slate-500 text-center font-mono py-1">
            MINIMAP
          </div>
        </div>
      </div>
    </Card>
  );
};
