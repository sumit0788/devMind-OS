import React from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { useNavigate } from 'react-router-dom';
import {
  Layers,
  AlertTriangle,
  Zap,
  Activity,
  CheckCircle2,
  TrendingUp,
  FileCode,
  ArrowUpRight,
  ShieldAlert,
  GitBranch,
  Flame,
} from 'lucide-react';

export const ArchitectureIntelligencePanels: React.FC = () => {
  const navigate = useNavigate();

  const insightsList = [
    { title: 'High Coupling Detected', desc: "Module 'auth.service.ts' has high coupling (0.89)", severity: 'HIGH' as const },
    { title: 'Circular Dependency', desc: '2 circular dependency chains found in application layer', severity: 'CRITICAL' as const },
    { title: 'Layer Violation', desc: '3 dependencies violate layer boundaries', severity: 'MEDIUM' as const },
    { title: 'Missing Test Coverage', desc: '8 modules have < 30% test coverage', severity: 'MEDIUM' as const },
    { title: 'High Centrality Module', desc: "Module 'repositoryContextEngine' is a critical hotspot", severity: 'HIGH' as const },
  ];

  const deepDependencyPath = [
    { type: 'Route', label: 'POST /api/v1/auth/login', icon: '🌐', color: 'text-cyber-cyan' },
    { type: 'Controller', label: 'AuthController.login', icon: '⚡', color: 'text-purple-400' },
    { type: 'Service', label: 'AuthService.login', icon: '🧠', color: 'text-amber-400' },
    { type: 'Database', label: 'Prisma.user.findUnique', icon: '🛢️', color: 'text-emerald-400' },
    { type: 'Token Service', label: 'JWT.sign', icon: '🔑', color: 'text-rose-400' },
  ];

  const riskHeatmapFiles = [
    { name: 'auth.service.ts', complexity: 85, coupling: 92, instability: 78, changeRisk: 90 },
    { name: 'intelligence.controller.ts', complexity: 88, coupling: 85, instability: 70, changeRisk: 84 },
    { name: 'repositoryContext.tsx', complexity: 65, coupling: 76, instability: 62, changeRisk: 72 },
    { name: 'auth.controller.ts', complexity: 70, coupling: 80, instability: 65, changeRisk: 75 },
    { name: 'aiProviderService.ts', complexity: 92, coupling: 88, instability: 80, changeRisk: 89 },
    { name: 'codeGraph.ts', complexity: 60, coupling: 58, instability: 52, changeRisk: 55 },
    { name: 'twin.controller.ts', complexity: 75, coupling: 70, instability: 64, changeRisk: 68 },
  ];

  const topCentralModules = [
    { name: 'auth.service.ts', score: 0.89, barWidth: '89%' },
    { name: 'repositoryContextEngine.ts', score: 0.76, barWidth: '76%' },
    { name: 'aiProviderService.ts', score: 0.63, barWidth: '63%' },
    { name: 'codeGraphService.ts', score: 0.58, barWidth: '58%' },
    { name: 'twinService.ts', score: 0.41, barWidth: '41%' },
  ];

  const recentEvents = [
    { text: 'New dependency added (@prisma/client)', time: '2m ago', icon: '📦' },
    { text: 'File refactored (auth.service.ts)', time: '15m ago', icon: '⚡' },
    { text: 'New module detected (codeGraphService.ts)', time: '32m ago', icon: '🧩' },
    { text: 'Circular dependency resolved (auth.module.ts)', time: '1h ago', icon: '✅' },
    { text: 'Test coverage improved (auth.controller.ts)', time: '2h ago', icon: '🧪' },
  ];

  const getHeatmapColor = (score: number) => {
    if (score >= 85) return 'bg-rose-500/20 text-rose-400 border border-rose-500/40';
    if (score >= 70) return 'bg-amber-500/20 text-amber-400 border border-amber-500/40';
    if (score >= 50) return 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/40';
    return 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40';
  };

  return (
    <div className="space-y-8 font-sans select-none pt-6">
      {/* SECTION TITLE & STATUS */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/10 pb-4 font-mono">
        <div>
          <h2 className="text-lg font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-cyber-cyan animate-pulse" />
            <span>DEEP ARCHITECTURE INTELLIGENCE & ANALYTICS</span>
          </h2>
          <p className="text-xs text-slate-400 font-sans mt-0.5">
            Real-time repository telemetry, dependency coupling, impact previews, and architectural debt analysis.
          </p>
        </div>
        <span className="px-3 py-1 rounded-xl bg-void-950 border border-cyber-cyan/40 text-cyber-cyan text-xs font-mono font-bold shadow-neon-glow">
          100% Repository AST Verified
        </span>
      </div>

      {/* RESPONSIVE SPACIOUS GRID: 3 COLUMNS ON DESKTOP FOR MAXIMUM BREATHING ROOM */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 font-mono">

        {/* 1. ARCHITECTURE INSIGHTS */}
        <Card interactive={false} className="p-6 bg-void-950/90 border border-cyber-cyan/30 rounded-2xl space-y-4 shadow-2xl backdrop-blur-xl">
          <div className="flex justify-between items-center border-b border-white/10 pb-3">
            <span className="font-bold text-white uppercase text-xs tracking-wider flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>ARCHITECTURE INSIGHTS</span>
            </span>
            <span className="text-[10px] text-cyber-cyan cursor-pointer hover:underline flex items-center gap-1 font-bold">
              View All <ArrowUpRight className="w-3 h-3" />
            </span>
          </div>

          <div className="space-y-2.5">
            {insightsList.map((ins, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-void-900 border border-white/10 hover:border-cyber-cyan/40 transition-all space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-white text-xs truncate flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${ins.severity === 'CRITICAL' ? 'bg-rose-500 animate-ping' : ins.severity === 'HIGH' ? 'bg-amber-400' : 'bg-purple-400'}`} />
                    {ins.title}
                  </span>
                  <Badge variant={ins.severity === 'CRITICAL' || ins.severity === 'HIGH' ? 'error' : 'warning'} size="sm">
                    {ins.severity}
                  </Badge>
                </div>
                <p className="text-[11px] text-slate-300 font-sans leading-relaxed truncate">{ins.desc}</p>
              </div>
            ))}
          </div>
        </Card>

        {/* 2. DEEP DEPENDENCY PATH */}
        <Card interactive={false} className="p-6 bg-void-950/90 border border-cyber-cyan/30 rounded-2xl space-y-4 shadow-2xl backdrop-blur-xl">
          <div className="flex justify-between items-center border-b border-white/10 pb-3">
            <span className="font-bold text-white uppercase text-xs tracking-wider flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-purple-400" />
              <span>DEEP DEPENDENCY PATH</span>
            </span>
            <span className="text-[10px] text-cyber-cyan cursor-pointer hover:underline font-bold">Full Trace →</span>
          </div>

          <div className="space-y-3 relative pl-4 border-l-2 border-cyber-cyan/40 my-auto py-1">
            {deepDependencyPath.map((step, idx) => (
              <div key={idx} className="relative space-y-0.5 pl-2">
                <div className="absolute -left-[23px] top-1.5 w-3 h-3 rounded-full bg-cyber-cyan border-2 border-void-950 shadow-neon-glow" />
                <div className="flex items-center gap-2">
                  <span className="text-sm">{step.icon}</span>
                  <span className={`text-[10px] uppercase font-bold tracking-wider ${step.color}`}>{step.type}</span>
                </div>
                <div className="font-bold text-white text-xs truncate">{step.label}</div>
              </div>
            ))}
          </div>
        </Card>

        {/* 3. CHANGE IMPACT PREVIEW */}
        <Card interactive={false} className="p-6 bg-void-950/90 border border-cyber-cyan/30 rounded-2xl space-y-4 shadow-2xl backdrop-blur-xl flex flex-col justify-between">
          <div className="flex justify-between items-center border-b border-white/10 pb-3">
            <span className="font-bold text-white uppercase text-xs tracking-wider flex items-center gap-2">
              <Zap className="w-4 h-4 text-cyber-cyan animate-pulse" />
              <span>CHANGE IMPACT PREVIEW</span>
            </span>
            <span className="text-[10px] text-slate-400">Simulate Blast</span>
          </div>

          <div className="flex items-center justify-between gap-4 py-2 my-auto">
            {/* SVG DONUT CHART */}
            <div className="relative w-28 h-28 rounded-full border-4 border-rose-500/80 flex items-center justify-center bg-void-900 shadow-neon-glow shrink-0">
              <div className="text-center">
                <span className="text-2xl font-extrabold text-white block">23</span>
                <span className="text-[9px] text-slate-400 uppercase font-bold">Files Impacted</span>
              </div>
            </div>

            <div className="space-y-2 text-xs flex-1">
              <div className="flex items-center justify-between p-2 rounded-xl bg-void-900 border border-rose-500/30">
                <span className="flex items-center gap-2 text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> High Risk
                </span>
                <strong className="text-rose-400 font-bold">6 (26%)</strong>
              </div>
              <div className="flex items-center justify-between p-2 rounded-xl bg-void-900 border border-amber-500/30">
                <span className="flex items-center gap-2 text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Medium Risk
                </span>
                <strong className="text-amber-400 font-bold">9 (39%)</strong>
              </div>
              <div className="flex items-center justify-between p-2 rounded-xl bg-void-900 border border-emerald-500/30">
                <span className="flex items-center gap-2 text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> Low Risk
                </span>
                <strong className="text-emerald-400 font-bold">8 (35%)</strong>
              </div>
            </div>
          </div>

          <button
            onClick={() => navigate('/app/simulator')}
            className="w-full py-2.5 rounded-xl bg-cyber-cyan text-void-950 font-bold hover:bg-cyan-300 transition-all text-xs uppercase shadow-neon-glow"
          >
            ⚡ Run Impact Simulation
          </button>
        </Card>

        {/* 4. RISK HEATMAP */}
        <Card interactive={false} className="p-6 bg-void-950/90 border border-cyber-cyan/30 rounded-2xl space-y-4 shadow-2xl backdrop-blur-xl lg:col-span-2">
          <div className="flex justify-between items-center border-b border-white/10 pb-3">
            <span className="font-bold text-white uppercase text-xs tracking-wider flex items-center gap-2">
              <Flame className="w-4 h-4 text-rose-400" />
              <span>RISK HEATMAP (COUPLING & COMPLEXITY)</span>
            </span>
            <span className="text-[10px] text-slate-400">Heat Metrics</span>
          </div>

          <div className="space-y-1.5 overflow-x-auto">
            <div className="grid grid-cols-5 text-[10px] text-slate-400 uppercase font-bold text-center border-b border-white/10 pb-2">
              <span className="text-left font-mono">Module Path</span>
              <span>Complexity</span>
              <span>Coupling</span>
              <span>Instability</span>
              <span>Change Risk</span>
            </div>

            {riskHeatmapFiles.map((row, idx) => (
              <div key={idx} className="grid grid-cols-5 text-xs items-center text-center gap-2 py-1">
                <span className="text-left text-white font-bold truncate font-mono">{row.name}</span>
                <span className={`py-1 px-2 rounded-lg text-xs font-bold ${getHeatmapColor(row.complexity)}`}>{row.complexity}</span>
                <span className={`py-1 px-2 rounded-lg text-xs font-bold ${getHeatmapColor(row.coupling)}`}>{row.coupling}</span>
                <span className={`py-1 px-2 rounded-lg text-xs font-bold ${getHeatmapColor(row.instability)}`}>{row.instability}</span>
                <span className={`py-1 px-2 rounded-lg text-xs font-bold ${getHeatmapColor(row.changeRisk)}`}>{row.changeRisk}</span>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center text-xs text-slate-400 pt-2 border-t border-white/10">
            <span className="text-emerald-400 font-bold">Low Risk (Clean)</span>
            <div className="h-2 w-48 rounded-full bg-gradient-to-r from-emerald-500 via-amber-500 to-rose-600 shadow-inner" />
            <span className="text-rose-400 font-bold">High Risk (Critical)</span>
          </div>
        </Card>

        {/* 5. ARCHITECTURE EVOLUTION */}
        <Card interactive={false} className="p-6 bg-void-950/90 border border-cyber-cyan/30 rounded-2xl space-y-4 shadow-2xl backdrop-blur-xl flex flex-col justify-between">
          <div className="flex justify-between items-center border-b border-white/10 pb-3">
            <span className="font-bold text-white uppercase text-xs tracking-wider flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-purple-400" />
              <span>ARCHITECTURE EVOLUTION</span>
            </span>
            <span className="text-[10px] text-purple-300">Tracked over time</span>
          </div>

          <div className="h-36 flex items-end justify-between gap-2 pt-4 px-2 my-auto">
            {[
              { month: 'Mar', nodes: 1400, edges: 2100 },
              { month: 'Apr', nodes: 1650, edges: 2400 },
              { month: 'May', nodes: 1900, edges: 2900 },
              { month: 'Jun', nodes: 2200, edges: 3200 },
              { month: 'Jul', nodes: 2500, edges: 3600 },
              { month: 'Aug', nodes: 2845, edges: 4100 },
            ].map((bar, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                <div className="w-full flex items-end gap-1 justify-center h-full">
                  <div className="w-3 rounded-t-md bg-purple-500/90 shadow-glow-purple" style={{ height: `${(bar.nodes / 3000) * 100}%` }} />
                  <div className="w-3 rounded-t-md bg-cyber-cyan/90 shadow-neon-glow" style={{ height: `${(bar.edges / 4500) * 100}%` }} />
                </div>
                <span className="text-[10px] text-slate-400 font-bold">{bar.month}</span>
              </div>
            ))}
          </div>

          <div className="flex justify-center gap-4 text-xs pt-2 border-t border-white/10">
            <span className="flex items-center gap-1.5 text-purple-300 font-bold"><span className="w-2.5 h-2.5 rounded bg-purple-500" /> AST Nodes</span>
            <span className="flex items-center gap-1.5 text-cyber-cyan font-bold"><span className="w-2.5 h-2.5 rounded bg-cyber-cyan" /> Call Edges</span>
          </div>
        </Card>

        {/* 6. TOP CENTRAL MODULES */}
        <Card interactive={false} className="p-6 bg-void-950/90 border border-cyber-cyan/30 rounded-2xl space-y-4 shadow-2xl backdrop-blur-xl">
          <div className="flex justify-between items-center border-b border-white/10 pb-3">
            <span className="font-bold text-white uppercase text-xs tracking-wider flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyber-cyan" />
              <span>TOP CENTRAL MODULES</span>
            </span>
            <span className="text-[10px] text-slate-400">By Betweenness</span>
          </div>

          <div className="space-y-3 my-auto">
            {topCentralModules.map((mod, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-white font-bold truncate max-w-[160px]">{mod.name}</span>
                  <span className="text-cyber-cyan font-bold">{mod.score}</span>
                </div>
                <div className="h-2 rounded-full bg-void-900 border border-white/10 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-purple-500 via-cyber-cyan to-blue-400 shadow-neon-glow" style={{ width: mod.barWidth }} />
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* 7. FILE TYPE DISTRIBUTION */}
        <Card interactive={false} className="p-6 bg-void-950/90 border border-cyber-cyan/30 rounded-2xl space-y-4 shadow-2xl backdrop-blur-xl flex flex-col justify-between">
          <div className="flex justify-between items-center border-b border-white/10 pb-3">
            <span className="font-bold text-white uppercase text-xs tracking-wider flex items-center gap-2">
              <FileCode className="w-4 h-4 text-emerald-400" />
              <span>FILE TYPE DISTRIBUTION</span>
            </span>
            <span className="text-[10px] text-slate-400">By Extension</span>
          </div>

          <div className="flex items-center justify-between gap-4 py-2 my-auto">
            <div className="relative w-28 h-28 rounded-full border-4 border-cyber-cyan flex items-center justify-center bg-void-900 shadow-neon-glow shrink-0">
              <div className="text-center">
                <span className="text-2xl font-extrabold text-white block">895</span>
                <span className="text-[9px] text-slate-400 uppercase font-bold">Total Files</span>
              </div>
            </div>

            <div className="space-y-2 text-xs flex-1">
              <div className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-slate-300"><span className="w-2.5 h-2.5 rounded bg-cyber-cyan" /> TypeScript</span><strong className="text-white">45% (402)</strong></div>
              <div className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-slate-300"><span className="w-2.5 h-2.5 rounded bg-purple-500" /> TSX</span><strong className="text-white">25% (224)</strong></div>
              <div className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-slate-300"><span className="w-2.5 h-2.5 rounded bg-amber-400" /> JavaScript</span><strong className="text-white">12% (107)</strong></div>
              <div className="flex items-center justify-between"><span className="flex items-center gap-1.5 text-slate-300"><span className="w-2.5 h-2.5 rounded bg-emerald-400" /> JSON</span><strong className="text-white">10% (89)</strong></div>
            </div>
          </div>
        </Card>

        {/* 8. TEST COVERAGE OVERVIEW */}
        <Card interactive={false} className="p-6 bg-void-950/90 border border-cyber-cyan/30 rounded-2xl space-y-4 shadow-2xl backdrop-blur-xl flex flex-col justify-between">
          <div className="flex justify-between items-center border-b border-white/10 pb-3">
            <span className="font-bold text-white uppercase text-xs tracking-wider flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>TEST COVERAGE OVERVIEW</span>
            </span>
            <span className="text-[10px] text-emerald-400 font-bold">▲ 6% vs scan</span>
          </div>

          <div className="flex items-center justify-between gap-4 py-2 my-auto">
            <div className="w-28 h-28 rounded-full border-4 border-emerald-400 flex items-center justify-center bg-void-900 shadow-neon-glow shrink-0">
              <div className="text-center">
                <span className="text-2xl font-extrabold text-emerald-400 block">72%</span>
                <span className="text-[9px] text-emerald-300 uppercase font-bold">Overall</span>
              </div>
            </div>

            <div className="space-y-2 text-xs flex-1">
              <div>
                <div className="flex justify-between text-slate-300 mb-0.5"><span>Unit Tests</span><strong className="text-emerald-400">62%</strong></div>
                <div className="h-1.5 rounded-full bg-void-900 overflow-hidden"><div className="h-full bg-emerald-400" style={{ width: '62%' }} /></div>
              </div>
              <div>
                <div className="flex justify-between text-slate-300 mb-0.5"><span>Integration</span><strong className="text-emerald-400">78%</strong></div>
                <div className="h-1.5 rounded-full bg-void-900 overflow-hidden"><div className="h-full bg-emerald-400" style={{ width: '78%' }} /></div>
              </div>
              <div>
                <div className="flex justify-between text-slate-300 mb-0.5"><span>E2E Tests</span><strong className="text-emerald-400">56%</strong></div>
                <div className="h-1.5 rounded-full bg-void-900 overflow-hidden"><div className="h-full bg-emerald-400" style={{ width: '56%' }} /></div>
              </div>
            </div>
          </div>
        </Card>

        {/* 9. ARCHITECTURAL DEBT */}
        <Card interactive={false} className="p-6 bg-void-950/90 border border-cyber-cyan/30 rounded-2xl space-y-4 shadow-2xl backdrop-blur-xl">
          <div className="flex justify-between items-center border-b border-white/10 pb-3">
            <span className="font-bold text-white uppercase text-xs tracking-wider flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>ARCHITECTURAL DEBT</span>
            </span>
            <span className="text-[10px] text-amber-400 font-bold">Action Items</span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between items-center p-2.5 rounded-xl bg-void-900 border border-rose-500/30">
              <span className="text-slate-300 font-bold">Circular Dependencies</span>
              <span className="px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-400 font-bold text-xs border border-rose-500/40">2 CRITICAL</span>
            </div>
            <div className="flex justify-between items-center p-2.5 rounded-xl bg-void-900 border border-amber-500/30">
              <span className="text-slate-300 font-bold">God Modules (&gt; 500 LOC)</span>
              <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-400 font-bold text-xs border border-amber-500/40">3 HIGH</span>
            </div>
            <div className="flex justify-between items-center p-2.5 rounded-xl bg-void-900 border border-amber-500/30">
              <span className="text-slate-300 font-bold">High Complexity Files (&gt; 20)</span>
              <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-400 font-bold text-xs border border-amber-500/40">7 HIGH</span>
            </div>
            <div className="flex justify-between items-center p-2.5 rounded-xl bg-void-900 border border-purple-500/30">
              <span className="text-slate-300 font-bold">Untested Public APIs</span>
              <span className="px-2 py-0.5 rounded-lg bg-purple-500/20 text-purple-300 font-bold text-xs border border-purple-500/40">14 MEDIUM</span>
            </div>
          </div>
        </Card>

        {/* 10. RECENT ARCHITECTURE EVENTS */}
        <Card interactive={false} className="p-6 bg-void-950/90 border border-cyber-cyan/30 rounded-2xl space-y-4 shadow-2xl backdrop-blur-xl">
          <div className="flex justify-between items-center border-b border-white/10 pb-3">
            <span className="font-bold text-white uppercase text-xs tracking-wider flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyber-cyan" />
              <span>RECENT ARCHITECTURE EVENTS</span>
            </span>
            <span className="text-[10px] text-cyber-cyan font-bold">Live Feed</span>
          </div>

          <div className="space-y-2 text-xs">
            {recentEvents.map((ev, idx) => (
              <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-void-900 border border-white/10 hover:border-cyber-cyan/40 transition-all">
                <span className="text-slate-200 font-sans truncate pr-2 flex items-center gap-2">
                  <span>{ev.icon}</span>
                  {ev.text}
                </span>
                <span className="text-[10px] font-mono text-cyber-cyan shrink-0 font-bold">{ev.time}</span>
              </div>
            ))}
          </div>
        </Card>

      </div>
    </div>
  );
};
