import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronRight,
  Box,
  Layers,
  ArrowRight,
  Flame,
  FileCode2,
  GitBranch,
  Activity,
} from 'lucide-react';

import { Button } from '../ui/Button';
import type { SystemArchModule } from './SystemArchitectureLevel1';
import type { TwinNode } from '../twin/DigitalTwinGraph';
import type { RepositoryAnalysisPayload } from '../../context/RepositoryContext';

interface ModuleArchitectureLevel2Props {
  module: SystemArchModule;
  repo: RepositoryAnalysisPayload;
  nodes: TwinNode[];
  onBackToSystem: () => void;
  onSimulateChange: (node: TwinNode) => void;
}

interface InternalFlowNode {
  stepName: string;
  fileName: string;
  filePath: string;
  role: string;
  functions?: string[];
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  rawNode?: TwinNode;
}

const riskRank = (risk?: string) => {
  if (risk === 'CRITICAL') return 4;
  if (risk === 'HIGH') return 3;
  if (risk === 'MEDIUM') return 2;
  return 1;
};

export const ModuleArchitectureLevel2: React.FC<
  ModuleArchitectureLevel2Props
> = ({
  module,
  // repo,
  nodes,
  onBackToSystem,
  onSimulateChange,
}) => {
  const internalFlow = useMemo<InternalFlowNode[]>(() => {
    const moduleName = module.name.toLowerCase();

    const filtered = nodes.filter((node) => {
      const path = node.path.toLowerCase();

      if (moduleName.includes('auth')) {
        return (
          path.includes('auth') ||
          path.includes('passport') ||
          path.includes('jwt') ||
          path.includes('middleware')
        );
      }

      if (moduleName.includes('frontend')) {
  return (
    path.includes('/components/') ||
    path.includes('/pages/') ||
    path.includes('/views/')
  );
}

      if (moduleName.includes('api')) {
        return (
          node.category === 'api' ||
          path.includes('/routes/') ||
          path.includes('/controllers/') ||
          path.includes('/router')
        );
      }

      if (moduleName.includes('data')) {
        return (
          node.category === 'db_table' ||
          path.includes('/prisma/') ||
          path.includes('/models/') ||
          path.includes('/database/') ||
          path.includes('/repositories/')
        );
      }

      return (
        node.category === 'service' ||
        path.includes('/services/') ||
        path.includes('/engine/') ||
        path.includes('/twin/') ||
        path.includes('/intelligence/')
      );
    });

    return [...filtered]
      .sort((a, b) => {
        const scoreA =
          (a.dependentsCount || 0) * 4 +
          (a.dependenciesCount || 0) * 2 +
          (a.complexity || 0) * 2;

        const scoreB =
          (b.dependentsCount || 0) * 4 +
          (b.dependenciesCount || 0) * 2 +
          (b.complexity || 0) * 2;

        return scoreB - scoreA;
      })
      .slice(0, 8)
      .map((node, index) => ({
        stepName: `STEP ${String(index + 1).padStart(2, '0')}`,
        fileName: node.label,
        filePath: node.path,
        role: `${node.linesOfCode || 0} LOC • ${
          node.functionsCount || 0
        } Functions • ${node.dependentsCount || 0} Dependents`,
        functions: node.functions,
        riskLevel:
          riskRank(node.riskLevel) >= 3 ? 'HIGH' : 'LOW',
        rawNode: node,
      }));
  }, [module, nodes]);

  const totalLoc = internalFlow.reduce((sum, item) => {
    return (
      sum +
      (item.rawNode?.linesOfCode || 0)
    );
  }, 0);

  const totalDependents = internalFlow.reduce((sum, item) => {
    return (
      sum +
      (item.rawNode?.dependentsCount || 0)
    );
  }, 0);

  return (
    <div className="space-y-5 font-sans select-none">
      {/* Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-void-900/80 border border-white/10 shadow-xl">
        <div className="flex items-center gap-2 text-xs font-mono">
          <button
            type="button"
            onClick={onBackToSystem}
            className="text-slate-400 hover:text-cyber-cyan transition-colors flex items-center gap-1.5"
          >
            <Layers className="w-3.5 h-3.5" />
            Architecture
          </button>

          <ChevronRight className="w-3.5 h-3.5 text-slate-700" />

          <span className="text-cyber-cyan font-bold truncate">
            {module.name}
          </span>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={onBackToSystem}
          className="font-mono text-[10px] border-white/10 hover:border-cyber-cyan/30"
          leftIcon={<ArrowLeft className="w-3.5 h-3.5 text-cyber-cyan" />}
        >
          Back to Architecture
        </Button>
      </div>

      {/* Module Overview */}
      <section className="rounded-2xl bg-void-900/80 border border-white/10 p-5 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[10px] font-mono text-cyber-cyan uppercase tracking-wider">
              <Box className="w-3.5 h-3.5" />
              MODULE ARCHITECTURE
            </div>

            <h2 className="text-xl font-mono font-bold text-white mt-2">
              {module.name}
            </h2>

            <p className="text-xs text-slate-400 mt-1 max-w-3xl leading-relaxed">
              {module.description}
            </p>
          </div>

          <span className="shrink-0 px-2.5 py-1 rounded-lg bg-cyber-cyan/10 border border-cyber-cyan/20 text-cyber-cyan text-[9px] font-mono">
            {module.type}
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2 mt-5">
          <div className="rounded-xl bg-void-950 border border-white/10 p-3">
            <div className="text-[9px] uppercase text-slate-600 font-mono">
              Files
            </div>
            <div className="text-sm font-bold text-white font-mono mt-1">
              {module.filesCount}
            </div>
          </div>

          <div className="rounded-xl bg-void-950 border border-white/10 p-3">
            <div className="text-[9px] uppercase text-slate-600 font-mono">
              Dependencies
            </div>
            <div className="text-sm font-bold text-white font-mono mt-1">
              {module.dependenciesCount}
            </div>
          </div>

          <div className="rounded-xl bg-void-950 border border-white/10 p-3">
            <div className="text-[9px] uppercase text-slate-600 font-mono">
              Verified Nodes
            </div>
            <div className="text-sm font-bold text-cyber-cyan font-mono mt-1">
              {internalFlow.length}
            </div>
          </div>

          <div className="rounded-xl bg-void-950 border border-white/10 p-3">
            <div className="text-[9px] uppercase text-slate-600 font-mono">
              LOC Shown
            </div>
            <div className="text-sm font-bold text-white font-mono mt-1">
              {totalLoc}
            </div>
          </div>

          <div className="rounded-xl bg-void-950 border border-white/10 p-3">
            <div className="text-[9px] uppercase text-slate-600 font-mono">
              Dependents
            </div>
            <div className="text-sm font-bold text-white font-mono mt-1">
              {totalDependents}
            </div>
          </div>
        </div>
      </section>

      {/* Internal Architecture */}
      <section className="rounded-2xl bg-void-900/80 border border-white/10 p-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono font-bold text-white uppercase tracking-wider">
              <GitBranch className="w-4 h-4 text-cyber-cyan" />
              INTERNAL COMPONENT FLOW
            </div>

            <p className="text-[10px] text-slate-500 mt-1">
              Highest-impact verified files discovered inside this
              architectural boundary.
            </p>
          </div>

          <span className="hidden sm:flex items-center gap-1.5 text-[9px] font-mono text-slate-500">
            <Activity className="w-3 h-3 text-cyber-cyan" />
            AST GROUNDED
          </span>
        </div>

        {internalFlow.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-white/10 bg-void-950 p-8 text-center">
            <FileCode2 className="w-7 h-7 text-slate-700 mx-auto mb-3" />

            <div className="text-xs font-mono text-slate-400">
              No verified internal components found
            </div>

            <p className="text-[10px] text-slate-600 max-w-md mx-auto mt-2 leading-relaxed">
              The architecture scanner did not find repository nodes matching
              this module. No synthetic files are being displayed.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {internalFlow.map((flowNode, index) => (
              <React.Fragment key={flowNode.filePath}>
                <motion.div
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.15,
                    delay: Math.min(index * 0.02, 0.12),
                  }}
                  className="rounded-xl border border-white/10 bg-void-950 hover:border-cyber-cyan/30 transition-colors"
                >
                  <div className="p-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-cyber-cyan/10 border border-cyber-cyan/20 flex items-center justify-center shrink-0">
                          <span className="text-[9px] font-mono font-bold text-cyber-cyan">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[9px] font-mono font-bold text-cyber-cyan uppercase">
                              {flowNode.stepName}
                            </span>

                            <span className="text-sm font-mono font-bold text-white truncate">
                              {flowNode.fileName}
                            </span>
                          </div>

                          <div className="text-[10px] text-slate-600 font-mono mt-1 truncate">
                            {flowNode.filePath}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`px-2 py-1 rounded-md border text-[8px] font-mono font-bold uppercase ${
                            flowNode.riskLevel === 'HIGH'
                              ? 'bg-rose-500/10 text-rose-300 border-rose-500/20'
                              : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                          }`}
                        >
                          {flowNode.riskLevel}
                        </span>

                        {flowNode.rawNode && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              onSimulateChange(flowNode.rawNode!)
                            }
                            className="text-[9px] py-1 px-2 border-white/10 hover:border-cyber-cyan/30"
                          >
                            <Flame className="w-3 h-3 text-cyber-cyan" />
                            Simulate
                          </Button>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className="px-2 py-1 rounded-md bg-white/[0.025] border border-white/5 text-[9px] font-mono text-slate-400">
                        {flowNode.role}
                      </span>

                      {flowNode.rawNode?.dependenciesCount !== undefined && (
                        <span className="px-2 py-1 rounded-md bg-white/[0.025] border border-white/5 text-[9px] font-mono text-slate-400">
                          {flowNode.rawNode.dependenciesCount} dependencies
                        </span>
                      )}

                      {flowNode.rawNode?.complexity !== undefined && (
                        <span className="px-2 py-1 rounded-md bg-white/[0.025] border border-white/5 text-[9px] font-mono text-slate-400">
                          Complexity {flowNode.rawNode.complexity}
                        </span>
                      )}
                    </div>

                    {flowNode.functions &&
                      flowNode.functions.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-3">
                          {flowNode.functions
                            .slice(0, 5)
                            .map((fn) => (
                              <span
                                key={fn}
                                className="px-2 py-1 rounded-md bg-cyber-cyan/5 border border-cyber-cyan/10 text-cyber-cyan text-[9px] font-mono"
                              >
                                {fn}()
                              </span>
                            ))}
                        </div>
                      )}
                  </div>
                </motion.div>

                {index < internalFlow.length - 1 && (
                  <div className="flex justify-center">
                    <ArrowRight className="w-4 h-4 rotate-90 text-cyber-cyan/30" />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};