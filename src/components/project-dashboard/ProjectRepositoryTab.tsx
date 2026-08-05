import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Folder, FileCode, ChevronRight, ChevronDown, GitBranch } from 'lucide-react';

export const ProjectRepositoryTab: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<string>('src/App.tsx');
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({
    src: true,
    components: true,
    pages: true,
  });

  const toggleFolder = (folderName: string) => {
    setExpandedFolders((prev) => ({ ...prev, [folderName]: !prev[folderName] }));
  };

  return (
    <Card interactive={false} className="p-0 overflow-hidden font-mono text-xs">
      <div className="grid grid-cols-1 md:grid-cols-4 border-b border-white/10 min-h-[420px]">
        {/* Left Sidebar: File Tree */}
        <div className="md:col-span-1 border-r border-white/10 bg-void-900/90 p-4 space-y-2">
          <div className="flex items-center justify-between text-slate-400 pb-2 border-b border-white/5">
            <span>REPOSITORY FILES</span>
            <GitBranch className="w-3.5 h-3.5 text-cyber-cyan" />
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 py-1 px-2 text-slate-300 font-bold">
              <Folder className="w-4 h-4 text-cyber-cyan" />
              <span>devmind-os-core/</span>
            </div>

            <div className="pl-4 space-y-1">
              <div
                onClick={() => toggleFolder('src')}
                className="flex items-center gap-1.5 py-1 px-2 rounded hover:bg-white/5 cursor-pointer text-slate-300"
              >
                {expandedFolders.src ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                <Folder className="w-3.5 h-3.5 text-cyber-indigo" />
                <span>src</span>
              </div>

              {expandedFolders.src && (
                <div className="pl-4 space-y-1">
                  <div
                    onClick={() => setSelectedFile('src/App.tsx')}
                    className={`flex items-center gap-1.5 py-1 px-2 rounded cursor-pointer ${
                      selectedFile === 'src/App.tsx' ? 'bg-cyber-cyan/20 text-cyber-cyan font-bold' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <FileCode className="w-3.5 h-3.5" />
                    <span>App.tsx</span>
                  </div>

                  <div
                    onClick={() => setSelectedFile('src/main.tsx')}
                    className={`flex items-center gap-1.5 py-1 px-2 rounded cursor-pointer ${
                      selectedFile === 'src/main.tsx' ? 'bg-cyber-cyan/20 text-cyber-cyan font-bold' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <FileCode className="w-3.5 h-3.5" />
                    <span>main.tsx</span>
                  </div>

                  <div
                    onClick={() => setSelectedFile('src/index.css')}
                    className={`flex items-center gap-1.5 py-1 px-2 rounded cursor-pointer ${
                      selectedFile === 'src/index.css' ? 'bg-cyber-cyan/20 text-cyber-cyan font-bold' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <FileCode className="w-3.5 h-3.5" />
                    <span>index.css</span>
                  </div>
                </div>
              )}

              <div
                onClick={() => setSelectedFile('package.json')}
                className={`flex items-center gap-1.5 py-1 px-2 rounded cursor-pointer ${
                  selectedFile === 'package.json' ? 'bg-cyber-cyan/20 text-cyber-cyan font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                <FileCode className="w-3.5 h-3.5" />
                <span>package.json</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Code Viewer */}
        <div className="md:col-span-3 bg-void-950 p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2 text-slate-400">
            <span className="text-cyber-cyan font-bold">{selectedFile}</span>
            <span className="text-[10px] text-slate-500">UTF-8 • TypeScript</span>
          </div>

          <pre className="text-slate-300 font-mono text-xs leading-relaxed overflow-x-auto p-3 bg-void-900/60 rounded-xl border border-white/5">
            <code>{`// ${selectedFile} - DevMind OS Kernel Component
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          {/* DevMind OS Desktop Shell Active */}
          <Routes>
            <Route path="/app" element={<AppLayout />} />
          </Routes>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}`}</code>
          </pre>
        </div>
      </div>
    </Card>
  );
};
