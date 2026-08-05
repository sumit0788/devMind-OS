import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import {
  Folder,
  FileCode,
  Search,
  ChevronRight,
  ChevronDown,
  Star,
  Clock,
  Code2,
  ListTree,
} from 'lucide-react';

interface RepoExplorerProps {
  onSelectFile?: (filepath: string) => void;
  selectedFile?: string;
}

export const RepoExplorer: React.FC<RepoExplorerProps> = ({
  onSelectFile,
  selectedFile = 'src/App.tsx',
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    src: true,
    components: true,
    pages: true,
    context: true,
  });

  const recentFiles = ['src/App.tsx', 'src/components/layout/Header.tsx', 'src/context/AuthContext.tsx'];
  const favoriteFiles = ['src/App.tsx', 'src/data/mockData.ts'];

  const toggleFolder = (folder: string) => {
    setExpandedFolders((prev) => ({ ...prev, [folder]: !prev[folder] }));
  };

  const collapseAll = () => {
    setExpandedFolders({ src: false });
  };

  const expandAll = () => {
    setExpandedFolders({ src: true, components: true, pages: true, context: true });
  };

  return (
    <Card interactive={false} className="p-0 overflow-hidden font-mono text-xs border border-white/10 select-none">
      {/* Breadcrumb Header Bar */}
      <div className="flex flex-wrap items-center justify-between p-3 bg-void-900 border-b border-white/10 gap-2">
        <div className="flex items-center gap-2 text-slate-300">
          <Code2 className="w-4 h-4 text-cyber-cyan" />
          <span className="text-slate-500">devmind-os</span>
          <span className="text-slate-600">/</span>
          <span className="text-white font-bold">{selectedFile}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={collapseAll}
            className="px-2 py-1 rounded bg-white/5 text-slate-400 hover:text-white text-[10px]"
          >
            Collapse All
          </button>
          <button
            type="button"
            onClick={expandAll}
            className="px-2 py-1 rounded bg-white/5 text-slate-400 hover:text-white text-[10px]"
          >
            Expand All
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4">
        {/* Left Explorer Sidebar */}
        <div className="md:col-span-1 border-r border-white/10 bg-void-950 p-3 space-y-4">
          {/* Search Box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search files..."
              className="w-full bg-void-900 border border-white/10 text-slate-100 placeholder-slate-500 rounded-lg text-xs pl-8 pr-2 py-1.5 outline-none focus:border-cyber-cyan"
            />
          </div>

          {/* Quick Favorites & Recents */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] text-slate-500 uppercase">
              <Star className="w-3 h-3 text-cyber-cyan" />
              <span>Favorite Bookmarks</span>
            </div>
            <div className="space-y-1 pl-1">
              {favoriteFiles.map((f) => (
                <button
                  type="button"
                  key={f}
                  onClick={() => onSelectFile && onSelectFile(f)}
                  className={`w-full text-left truncate text-[11px] py-1 px-2 rounded hover:bg-white/5 ${
                    selectedFile === f ? 'text-cyber-cyan font-bold' : 'text-slate-400'
                  }`}
                >
                  {f.split('/').pop()}
                </button>
              ))}
            </div>
          </div>

          {/* Recents */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] text-slate-500 uppercase">
              <Clock className="w-3 h-3 text-cyber-indigo" />
              <span>Recent Files</span>
            </div>
            <div className="space-y-1 pl-1">
              {recentFiles.map((f) => (
                <button
                  type="button"
                  key={f}
                  onClick={() => onSelectFile && onSelectFile(f)}
                  className={`w-full text-left truncate text-[11px] py-1 px-2 rounded hover:bg-white/5 ${
                    selectedFile === f ? 'text-cyber-cyan font-bold' : 'text-slate-400'
                  }`}
                >
                  {f.split('/').pop()}
                </button>
              ))}
            </div>
          </div>

          {/* VS Code Tree */}
          <div className="space-y-1 pt-2 border-t border-white/5">
            <div className="flex items-center gap-1.5 text-[10px] text-slate-500 uppercase mb-2">
              <ListTree className="w-3 h-3 text-slate-400" />
              <span>Project Explorer</span>
            </div>

            <div
              onClick={() => toggleFolder('src')}
              className="flex items-center gap-1.5 py-1 px-1.5 rounded hover:bg-white/5 cursor-pointer text-slate-300 font-bold"
            >
              {expandedFolders.src ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
              <Folder className="w-3.5 h-3.5 text-cyber-cyan" />
              <span>src</span>
            </div>

            {expandedFolders.src && (
              <div className="pl-4 space-y-1">
                {/* Components */}
                <div
                  onClick={() => toggleFolder('components')}
                  className="flex items-center gap-1.5 py-1 px-1.5 rounded hover:bg-white/5 cursor-pointer text-slate-300"
                >
                  {expandedFolders.components ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  <Folder className="w-3.5 h-3.5 text-cyber-indigo" />
                  <span>components</span>
                </div>

                {expandedFolders.components && (
                  <div className="pl-4 space-y-1">
                    <button
                      type="button"
                      onClick={() => onSelectFile && onSelectFile('src/components/layout/Header.tsx')}
                      className={`flex items-center gap-1.5 py-1 px-1.5 rounded w-full text-left ${
                        selectedFile === 'src/components/layout/Header.tsx' ? 'bg-cyber-cyan/20 text-cyber-cyan font-bold' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <FileCode className="w-3.5 h-3.5" />
                      <span>Header.tsx</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectFile && onSelectFile('src/components/layout/DockSidebar.tsx')}
                      className={`flex items-center gap-1.5 py-1 px-1.5 rounded w-full text-left ${
                        selectedFile === 'src/components/layout/DockSidebar.tsx' ? 'bg-cyber-cyan/20 text-cyber-cyan font-bold' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <FileCode className="w-3.5 h-3.5" />
                      <span>DockSidebar.tsx</span>
                    </button>
                  </div>
                )}

                {/* Pages */}
                <div
                  onClick={() => toggleFolder('pages')}
                  className="flex items-center gap-1.5 py-1 px-1.5 rounded hover:bg-white/5 cursor-pointer text-slate-300"
                >
                  {expandedFolders.pages ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  <Folder className="w-3.5 h-3.5 text-cyber-emerald" />
                  <span>pages</span>
                </div>

                {expandedFolders.pages && (
                  <div className="pl-4 space-y-1">
                    <button
                      type="button"
                      onClick={() => onSelectFile && onSelectFile('src/pages/DashboardOverviewPage.tsx')}
                      className={`flex items-center gap-1.5 py-1 px-1.5 rounded w-full text-left ${
                        selectedFile === 'src/pages/DashboardOverviewPage.tsx' ? 'bg-cyber-cyan/20 text-cyber-cyan font-bold' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <FileCode className="w-3.5 h-3.5" />
                      <span>DashboardOverviewPage.tsx</span>
                    </button>
                  </div>
                )}

                {/* Root src files */}
                <button
                  type="button"
                  onClick={() => onSelectFile && onSelectFile('src/App.tsx')}
                  className={`flex items-center gap-1.5 py-1 px-1.5 rounded w-full text-left ${
                    selectedFile === 'src/App.tsx' ? 'bg-cyber-cyan/20 text-cyber-cyan font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <FileCode className="w-3.5 h-3.5" />
                  <span>App.tsx</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectFile && onSelectFile('src/main.tsx')}
                  className={`flex items-center gap-1.5 py-1 px-1.5 rounded w-full text-left ${
                    selectedFile === 'src/main.tsx' ? 'bg-cyber-cyan/20 text-cyber-cyan font-bold' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <FileCode className="w-3.5 h-3.5" />
                  <span>main.tsx</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Code File Info View */}
        <div className="md:col-span-3 p-5 bg-void-900/60 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <h3 className="text-sm font-bold text-white">{selectedFile}</h3>
              <p className="text-[11px] text-slate-400 mt-0.5">AST Indexed • Read Only</p>
            </div>
            <Badge variant="healthy" size="sm">
              TypeScript React
            </Badge>
          </div>

          <pre className="p-4 bg-void-950 rounded-xl border border-white/5 text-slate-300 font-mono text-xs overflow-x-auto leading-relaxed">
            <code>{`// ${selectedFile} - DevMind OS Kernel Architecture
import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';

export const DevMindKernel = () => {
  return (
    <div className="devmind-kernel-shell">
      {/* Code Intelligence Explorer Active */}
    </div>
  );
};`}</code>
          </pre>
        </div>
      </div>
    </Card>
  );
};
