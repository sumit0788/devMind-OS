import React from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Cpu, HardDrive, CheckCircle2, Box } from 'lucide-react';

export const ProjectAnalyzerCard: React.FC = () => {
  const telemetry = {
    framework: 'React 18.3.1',
    language: 'TypeScript 5.4.5',
    packageManager: 'pnpm v9.1.0',
    nodeVersion: '>= 20.12.0 LTS',
    projectSize: '14.2 MB',
    folderCount: 42,
    fileCount: 184,
    astStatus: 'Synced & Validated',
  };

  const stackCards = [
    { title: 'Frontend Core', tech: 'React 18 + Vite', status: 'Optimal' },
    { title: 'Styling Engine', tech: 'Tailwind CSS v4', status: 'Active' },
    { title: 'Motion Physics', tech: 'Framer Motion 11', status: 'Active' },
    { title: 'Iconography', tech: 'Lucide React', status: 'Active' },
  ];

  return (
    <div className="space-y-6">
      {/* Top Telemetry Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card interactive glowColor="cyan" className="p-4 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 uppercase">
            <span>Framework & Runtime</span>
            <Cpu className="w-4 h-4 text-cyber-cyan" />
          </div>
          <div className="text-xl font-bold font-mono text-white">{telemetry.framework}</div>
          <p className="text-[11px] text-cyber-cyan font-mono">Node {telemetry.nodeVersion}</p>
        </Card>

        <Card interactive glowColor="emerald" className="p-4 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 uppercase">
            <span>Package Manager</span>
            <Box className="w-4 h-4 text-cyber-emerald" />
          </div>
          <div className="text-xl font-bold font-mono text-white">{telemetry.packageManager}</div>
          <p className="text-[11px] text-cyber-emerald font-mono">Lockfile Verified</p>
        </Card>

        <Card interactive glowColor="indigo" className="p-4 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 uppercase">
            <span>Project Size</span>
            <HardDrive className="w-4 h-4 text-cyber-indigo" />
          </div>
          <div className="text-xl font-bold font-mono text-white">{telemetry.projectSize}</div>
          <p className="text-[11px] text-slate-400 font-mono">{telemetry.fileCount} Files / {telemetry.folderCount} Folders</p>
        </Card>

        <Card interactive glowColor="rose" className="p-4 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 uppercase">
            <span>AST Telemetry</span>
            <CheckCircle2 className="w-4 h-4 text-cyber-rose" />
          </div>
          <div className="text-xl font-bold font-mono text-white">100% Parsed</div>
          <p className="text-[11px] text-slate-400 font-mono">{telemetry.astStatus}</p>
        </Card>
      </div>

      {/* Tech Stack Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stackCards.map((card) => (
          <Card key={card.title} interactive glowColor="indigo" className="p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono text-slate-400 uppercase">{card.title}</span>
              <Badge variant="healthy" size="sm">
                {card.status}
              </Badge>
            </div>
            <div className="text-base font-bold font-mono text-white">{card.tech}</div>
          </Card>
        ))}
      </div>
    </div>
  );
};
