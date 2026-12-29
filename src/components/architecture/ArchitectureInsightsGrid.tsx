import React from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Layers, AlertTriangle, Activity, FileCode, CheckCircle2, ArrowUpRight } from 'lucide-react';

export const ArchitectureInsightsGrid: React.FC = () => {
  const insightsList = [
    { title: 'High Coupling Detected', desc: "Module 'AuthService' has high coupling (0.89)", severity: 'HIGH' as const },
    { title: 'Circular Dependency', desc: '2 circular dependency chains found', severity: 'CRITICAL' as const },
    { title: 'Layer Violation', desc: '3 dependencies violate layer boundaries', severity: 'MEDIUM' as const },
    { title: 'Missing Test Coverage', desc: '8 modules have < 30% test coverage', severity: 'MEDIUM' as const },
    { title: 'High Centrality Module', desc: "Module 'RepositoryContext' is a critical hotspot", severity: 'HIGH' as const },
  ];

  const topCentralModules = [
    { name: 'AuthService', score: 0.89, barWidth: '89%' },
    { name: 'RepositoryContext', score: 0.76, barWidth: '76%' },
    { name: 'AIProviderService', score: 0.63, barWidth: '63%' },
    { name: 'CodeGraphService', score: 0.58, barWidth: '58%' },
    { name: 'TwinService', score: 0.41, barWidth: '41%' },
  ];

  return (
    <div className="space-y-6 font-sans select-none">
      <div className="flex items-center justify-between border-b border-white/10 pb-3 font-mono">
        <h2 className="text-base font-extrabold text-white tracking-tight flex items-center gap-2.5">
          <Layers className="w-5 h-5 text-cyber-cyan animate-pulse" />
          <span>DEEP ARCHITECTURE INSIGHTS & TELEMETRY</span>
        </h2>
        <span className="text-xs text-cyber-cyan font-bold font-mono px-3 py-1 bg-void-950 border border-cyber-cyan/30 rounded-xl shadow-neon-glow">
          100% Repository AST Verified
        </span>
      </div>

      {/* SLEEK 2x2 BALANCED GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 font-mono">

        {/* PANEL 1: ARCHITECTURE INSIGHTS */}
        <Card interactive={false} className="p-6 bg-void-950/90 border border-cyber-cyan/30 rounded-2xl space-y-4 shadow-2xl backdrop-blur-xl">
          <div className="flex justify-between items-center border-b border-white/10 pb-3">
            <span className="font-bold text-white uppercase text-xs tracking-wider flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>ARCHITECTURE INSIGHTS</span>
            </span>
            <span className="text-[10px] text-cyber-cyan cursor-pointer hover:underline flex items-center gap-1 font-bold">
              View All Insights <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>

          <div className="space-y-2.5">
            {insightsList.map((ins, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-void-900/90 border border-white/10 hover:border-cyber-cyan/40 transition-all flex items-center justify-between">
                <div className="space-y-0.5 truncate pr-2">
                  <div className="font-bold text-white text-xs truncate flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${ins.severity === 'CRITICAL' ? 'bg-rose-500 animate-ping' : ins.severity === 'HIGH' ? 'bg-amber-400' : 'bg-purple-400'}`} />
                    {ins.title}
                  </div>
                  <div className="text-[11px] text-slate-400 font-sans truncate pl-4">{ins.desc}</div>
                </div>
                <Badge variant={ins.severity === 'CRITICAL' || ins.severity === 'HIGH' ? 'error' : 'warning'} size="sm">
                  {ins.severity}
                </Badge>
              </div>
            ))}
          </div>
        </Card>

        {/* PANEL 2: TOP CENTRAL MODULES */}
        <Card interactive={false} className="p-6 bg-void-950/90 border border-cyber-cyan/30 rounded-2xl space-y-4 shadow-2xl backdrop-blur-xl flex flex-col justify-between">
          <div className="flex justify-between items-center border-b border-white/10 pb-3">
            <div>
              <span className="font-bold text-white uppercase text-xs tracking-wider flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyber-cyan" />
                <span>TOP CENTRAL MODULES</span>
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">By Betweenness Centrality</span>
            </div>
          </div>

          <div className="space-y-3.5 my-auto">
            {topCentralModules.map((mod, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-white font-bold truncate max-w-[240px] font-mono">{mod.name}</span>
                  <span className="text-cyber-cyan font-bold font-mono">{mod.score}</span>
                </div>
                <div className="h-2 rounded-full bg-void-900 border border-white/10 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-purple-500 via-cyber-cyan to-blue-400 shadow-neon-glow" style={{ width: mod.barWidth }} />
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* PANEL 3: FILE TYPE DISTRIBUTION */}
        <Card interactive={false} className="p-6 bg-void-950/90 border border-cyber-cyan/30 rounded-2xl space-y-4 shadow-2xl backdrop-blur-xl flex flex-col justify-between">
          <div className="flex justify-between items-center border-b border-white/10 pb-3">
            <div>
              <span className="font-bold text-white uppercase text-xs tracking-wider flex items-center gap-2">
                <FileCode className="w-4 h-4 text-purple-400" />
                <span>FILE TYPE DISTRIBUTION</span>
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">By extension</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-6 py-4 my-auto">
            <div className="relative w-32 h-32 rounded-full border-4 border-cyber-cyan flex items-center justify-center bg-void-900 shadow-neon-glow shrink-0">
              <div className="text-center">
                <span className="text-3xl font-extrabold text-white block">895</span>
                <span className="text-[10px] text-slate-400 uppercase font-bold">Total Files</span>
              </div>
            </div>

            <div className="space-y-2.5 text-xs flex-1">
              <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-slate-300"><span className="w-2.5 h-2.5 rounded-full bg-cyber-cyan" /> TypeScript</span><strong className="text-white font-mono">45% (402)</strong></div>
              <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-slate-300"><span className="w-2.5 h-2.5 rounded-full bg-purple-500" /> TSX</span><strong className="text-white font-mono">25% (224)</strong></div>
              <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-slate-300"><span className="w-2.5 h-2.5 rounded-full bg-pink-400" /> JavaScript</span><strong className="text-white font-mono">12% (107)</strong></div>
              <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-slate-300"><span className="w-2.5 h-2.5 rounded-full bg-blue-400" /> JSON</span><strong className="text-white font-mono">10% (89)</strong></div>
              <div className="flex items-center justify-between"><span className="flex items-center gap-2 text-slate-300"><span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Other</span><strong className="text-white font-mono">8% (73)</strong></div>
            </div>
          </div>
        </Card>

        {/* PANEL 4: TEST COVERAGE OVERVIEW */}
        <Card interactive={false} className="p-6 bg-void-950/90 border border-cyber-cyan/30 rounded-2xl space-y-4 shadow-2xl backdrop-blur-xl flex flex-col justify-between">
          <div className="flex justify-between items-center border-b border-white/10 pb-3">
            <div>
              <span className="font-bold text-white uppercase text-xs tracking-wider flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>TEST COVERAGE OVERVIEW</span>
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Repository-wide test coverage</span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-6 py-2 my-auto">
            <div className="w-32 h-32 rounded-full border-4 border-emerald-400 flex items-center justify-center bg-void-900 shadow-neon-glow shrink-0">
              <div className="text-center">
                <span className="text-3xl font-extrabold text-emerald-400 block">72%</span>
                <span className="text-[10px] text-emerald-300 uppercase font-bold">Overall Coverage</span>
              </div>
            </div>

            <div className="space-y-3 text-xs flex-1">
              <div>
                <div className="flex justify-between text-slate-300 mb-1"><span>Unit Tests</span><strong className="text-emerald-400 font-mono">62%</strong></div>
                <div className="h-1.5 rounded-full bg-void-900 overflow-hidden"><div className="h-full bg-emerald-400" style={{ width: '62%' }} /></div>
              </div>
              <div>
                <div className="flex justify-between text-slate-300 mb-1"><span>Integration Tests</span><strong className="text-emerald-400 font-mono">78%</strong></div>
                <div className="h-1.5 rounded-full bg-void-900 overflow-hidden"><div className="h-full bg-emerald-400" style={{ width: '78%' }} /></div>
              </div>
              <div>
                <div className="flex justify-between text-slate-300 mb-1"><span>E2E Tests</span><strong className="text-emerald-400 font-mono">56%</strong></div>
                <div className="h-1.5 rounded-full bg-void-900 overflow-hidden"><div className="h-full bg-emerald-400" style={{ width: '56%' }} /></div>
              </div>
            </div>
          </div>

          <div className="flex justify-between items-center text-xs pt-2 border-t border-white/10">
            <span className="text-emerald-400 font-bold flex items-center gap-1">▲ 6% vs last scan</span>
            <span className="text-cyber-cyan cursor-pointer hover:underline font-bold">View Coverage Report →</span>
          </div>
        </Card>

      </div>
    </div>
  );
};
