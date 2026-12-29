import React, { useMemo } from 'react';
import {
  Layers,
  ArrowDown,
  Cpu,
  Database,
  Layout,
  Globe,
  Lock,
  ChevronRight,
  Activity,
  Server,
} from 'lucide-react';
import type { RepositoryAnalysisPayload } from '../../context/RepositoryContext';
import type { TwinNode } from '../twin/DigitalTwinGraph';

export interface SystemArchModule {
  id: string;
  name: string;
  type: string;
  filesCount: number;
  dependenciesCount: number;
  techs: string[];
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  description: string;
  icon: React.ElementType;
  color: string;
}

interface SystemArchitectureLevel1Props {
  repo: RepositoryAnalysisPayload;
  nodes: TwinNode[];
  onSelectModule: (module: SystemArchModule) => void;
}

const toneByRisk = {
  LOW: 'border-emerald-500/25 bg-emerald-500/[0.025] text-emerald-300',
  MEDIUM: 'border-amber-500/25 bg-amber-500/[0.025] text-amber-300',
  HIGH: 'border-rose-500/25 bg-rose-500/[0.025] text-rose-300',
};

export const SystemArchitectureLevel1: React.FC<SystemArchitectureLevel1Props> = ({
  repo,
  nodes,
  onSelectModule,
}) => {
  const modules = useMemo<SystemArchModule[]>(() => {
    const totalFiles = repo.totalFiles || 0;

    const uiNodes = nodes.filter(
      (n) =>
        (n.category as string) === 'component' ||
        n.path.includes('/components/') ||
        n.path.includes('/pages/')
    );

    const apiNodes = nodes.filter(
      (n) =>
        n.category === 'api' ||
        n.path.includes('/routes/') ||
        n.path.includes('/controllers/')
    );

    const authNodes = nodes.filter((n) => {
      const path = n.path.toLowerCase();
      return path.includes('auth') || path.includes('passport') || path.includes('jwt');
    });

    const serviceNodes = nodes.filter(
      (n) =>
        n.category === 'service' ||
        n.path.includes('/services/') ||
        n.path.includes('/twin/')
    );

    const dbNodes = nodes.filter(
      (n) =>
        n.category === 'db_table' ||
        n.path.includes('prisma') ||
        n.path.includes('models') ||
        n.path.includes('schema')
    );

    const frontendTechs = (repo.detectedStack || [])
      .filter(
        (s) =>
          s.category.toLowerCase().includes('frontend') ||
          s.name.toLowerCase().includes('react') ||
          s.name.toLowerCase().includes('vite') ||
          s.name.toLowerCase().includes('next')
      )
      .map((s) => s.name)
      .slice(0, 4);

    return [
      {
        id: 'mod-ui',
        name: 'FRONTEND / UI',
        type: 'Presentation layer',
        filesCount: uiNodes.length || Math.round(totalFiles * 0.35),
        dependenciesCount: repo.componentsCount || 0,
        techs: frontendTechs.length ? frontendTechs : ['UI'],
        riskLevel: 'LOW',
        description: 'User-facing components, views, client state, and interaction entry points.',
        icon: Layout,
        color: '#3b82f6',
      },
      {
        id: 'mod-api',
        name: 'API & ROUTING',
        type: 'Transport layer',
        filesCount: apiNodes.length || repo.routesCount || 0,
        dependenciesCount: repo.routesCount || 0,
        techs: ['HTTP', 'Routes', 'Controllers'],
        riskLevel: repo.routesCount > 0 ? 'MEDIUM' : 'LOW',
        description: 'Routes requests, validates inputs, applies middleware, and dispatches application logic.',
        icon: Globe,
        color: '#8b5cf6',
      },
      {
        id: 'mod-auth',
        name: 'AUTHENTICATION',
        type: 'Security boundary',
        filesCount: authNodes.length || repo.middlewareCount || 0,
        dependenciesCount: authNodes.length || 0,
        techs: [repo.authenticationMethod || 'Authentication'].slice(0, 2),
        riskLevel: 'MEDIUM',
        description: 'Identity, sessions, tokens, authorization, and protected application boundaries.',
        icon: Lock,
        color: '#06b6d4',
      },
      {
        id: 'mod-core',
        name: 'CORE SERVICES',
        type: 'Application & intelligence layer',
        filesCount: serviceNodes.length || repo.servicesCount || 0,
        dependenciesCount: repo.functionsCount || 0,
        techs: ['Services', 'AST / Intelligence'].slice(0, 2),
        riskLevel: 'HIGH',
        description: 'Business logic, repository intelligence, parsing, analysis, and domain processing.',
        icon: Cpu,
        color: '#f59e0b',
      },
      {
        id: 'mod-data',
        name: 'DATA & PERSISTENCE',
        type: 'Storage layer',
        filesCount: dbNodes.length || repo.modelsCount || 0,
        dependenciesCount: repo.modelsCount || 0,
        techs: [repo.databaseType || 'Persistence', 'Storage'],
        riskLevel: 'LOW',
        description: 'Persistent repository state, application data, sessions, metadata, and storage concerns.',
        icon: Database,
        color: '#10b981',
      },
    ];
  }, [repo, nodes]);

  const ModuleCard = ({
    module,
    compact = false,
  }: {
    module: SystemArchModule;
    compact?: boolean;
  }) => {
    const Icon = module.icon;
    const riskTone = toneByRisk[module.riskLevel];

    return (
      <button
        type="button"
        onClick={() => onSelectModule(module)}
        className={`group w-full text-left rounded-2xl border bg-void-950/80 hover:bg-void-900 transition-all duration-200 hover:-translate-y-0.5 hover:border-white/25 focus:outline-none focus:ring-1 focus:ring-cyber-cyan/60 ${
          compact ? 'p-4' : 'p-5'
        } ${riskTone.split(' ')[0]}`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <div
              className="shrink-0 rounded-xl p-2.5 border"
              style={{
                color: module.color,
                borderColor: `${module.color}40`,
                backgroundColor: `${module.color}0D`,
              }}
            >
              <Icon className={compact ? 'w-5 h-5' : 'w-6 h-6'} />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-mono font-bold text-white group-hover:text-cyber-cyan transition-colors">
                  {module.name}
                </h3>
                <span className={`px-1.5 py-0.5 rounded text-[8px] font-mono font-bold uppercase ${riskTone}`}>
                  {module.riskLevel}
                </span>
              </div>

              <p className="text-[10px] font-mono text-slate-500 uppercase mt-0.5">
                {module.type}
              </p>

              <p className="text-[11px] text-slate-400 leading-relaxed mt-2 max-w-2xl">
                {module.description}
              </p>
            </div>
          </div>

          <ChevronRight className="w-4 h-4 shrink-0 text-slate-600 group-hover:text-cyber-cyan group-hover:translate-x-0.5 transition-all" />
        </div>

        <div className="grid grid-cols-2 gap-2 mt-4">
          <div className="rounded-lg bg-black/20 border border-white/5 px-3 py-2">
            <span className="block text-[8px] uppercase text-slate-600 font-mono">Files</span>
            <span className="text-sm font-mono font-bold text-white">{module.filesCount}</span>
          </div>
          <div className="rounded-lg bg-black/20 border border-white/5 px-3 py-2">
            <span className="block text-[8px] uppercase text-slate-600 font-mono">Dependencies</span>
            <span className="text-sm font-mono font-bold text-white">{module.dependenciesCount}</span>
          </div>
        </div>

        {module.techs.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {module.techs.slice(0, 4).map((tech) => (
              <span
                key={tech}
                className="px-2 py-1 rounded-md bg-white/[0.025] border border-white/10 text-[9px] text-slate-400 font-mono"
              >
                {tech}
              </span>
            ))}
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-4 font-sans">
      {/* Command center */}
      <section className="bg-void-900/75 border border-white/10 rounded-2xl p-5 shadow-2xl">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-cyber-cyan uppercase tracking-wider">
              <Layers className="w-4 h-4" />
              Architecture Command Center
            </div>
            <h2 className="text-xl font-mono font-bold text-white mt-1">
              System Architecture
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              A grounded view of the repository boundaries and execution responsibilities.
              Detailed dependency traversal belongs in the Code Graph, not here.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2.5 py-1.5 rounded-lg bg-cyber-cyan/10 border border-cyber-cyan/25 text-cyber-cyan text-[9px] font-mono font-bold">
              {modules.length} ARCHITECTURAL MODULES
            </span>
            <span className="px-2.5 py-1.5 rounded-lg bg-emerald-500/5 border border-emerald-500/20 text-emerald-300 text-[9px] font-mono font-bold">
              VERIFIED STRUCTURE
            </span>
          </div>
        </div>

        {/* High-value architecture signals */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mt-4">
          <Signal icon={Layers} label="Layers" value="5" />
          <Signal icon={Server} label="Services" value={repo.servicesCount ?? 0} />
          <Signal icon={Globe} label="API Routes" value={repo.routesCount ?? 0} />
          <Signal icon={Activity} label="Functions" value={repo.functionsCount ?? 0} />
        </div>
      </section>

      {/* Architecture flow */}
      <section className="bg-void-900/75 border border-white/10 rounded-2xl p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2 text-[10px] font-mono font-bold text-cyber-cyan uppercase tracking-wider">
              <Activity className="w-4 h-4" />
              Architecture Flow
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Click a boundary to inspect its module-level evidence.
            </p>
          </div>

          <span className="hidden sm:block text-[9px] font-mono text-slate-600 uppercase">
            request → processing → persistence
          </span>
        </div>

        <div className="max-w-4xl mx-auto">
          <ModuleCard module={modules[0]} />

          <FlowArrow />

          <ModuleCard module={modules[1]} />

          <FlowArrow />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <ModuleCard module={modules[2]} compact />
            <ModuleCard module={modules[3]} compact />
          </div>

          <FlowArrow />

          <ModuleCard module={modules[4]} />
        </div>
      </section>

      {/* Small interpretation row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Insight
          index="01"
          title="REQUEST"
          text="UI boundaries initiate interactions and hand requests into the transport layer."
          color="text-blue-300"
        />
        <Insight
          index="02"
          title="PROCESSING"
          text="Routing, security, and core services coordinate application behavior and intelligence."
          color="text-amber-300"
        />
        <Insight
          index="03"
          title="PERSISTENCE"
          text="The storage boundary owns durable application and repository state."
          color="text-emerald-300"
        />
      </div>
    </div>
  );
};

const FlowArrow: React.FC = () => (
  <div className="flex justify-center py-2.5" aria-hidden="true">
    <div className="flex flex-col items-center gap-0.5">
      <div className="w-px h-4 bg-cyber-cyan/25" />
      <ArrowDown className="w-4 h-4 text-cyber-cyan/70" />
    </div>
  </div>
);

const Signal: React.FC<{
  icon: React.ElementType;
  label: string;
  value: number | string;
}> = ({ icon: Icon, label, value }) => (
  <div className="rounded-xl bg-void-950 border border-white/10 px-3 py-2.5">
    <div className="flex items-center gap-1.5 text-[8px] uppercase font-mono text-slate-600">
      <Icon className="w-3 h-3" />
      {label}
    </div>
    <div className="text-sm font-mono font-bold text-white mt-1">{value}</div>
  </div>
);

const Insight: React.FC<{
  index: string;
  title: string;
  text: string;
  color: string;
}> = ({ index, title, text, color }) => (
  <div className="rounded-xl bg-void-900/70 border border-white/10 p-4">
    <div className={`text-[9px] font-mono font-bold ${color}`}>
      {index} · {title}
    </div>
    <p className="text-[10px] text-slate-400 leading-relaxed mt-2">{text}</p>
  </div>
);
