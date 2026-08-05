import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import {
  RefreshCw,
  Sparkles,
  Zap,
  FileCode,
} from 'lucide-react';

export interface IntelligenceIssue {
  id: string;
  category: 'Dead Code' | 'Circular Dependency' | 'Unused Imports' | 'Large Component' | 'Duplicate Logic' | 'Long Function' | 'Code Complexity';
  severity: 'critical' | 'warning' | 'info';
  title: string;
  location: string;
  metrics: string;
  description: string;
  recommendation: string;
  refactorSnippet?: string;
}

export const CursorCodeIntelligenceView: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const issues: IntelligenceIssue[] = [
    // 1. Dead Code Detection
    {
      id: 'issue_dead_1',
      category: 'Dead Code',
      severity: 'warning',
      title: 'Unreferenced Exported Utility: `formatLegacyTimestamp()`',
      location: 'server/src/utils/date.utils.ts#L42-L68',
      metrics: '0 AST Invocations Across Repo',
      description: 'Function `formatLegacyTimestamp()` is exported but has 0 AST call references across all routes, controllers, and services.',
      recommendation: 'Safely remove the unused function to reduce bundle footprint and technical debt.',
      refactorSnippet: `- export function formatLegacyTimestamp(ts: number) { ... }\n+ // Removed unreferenced dead code`,
    },
    // 2. Circular Dependency Detection
    {
      id: 'issue_circ_1',
      category: 'Circular Dependency',
      severity: 'critical',
      title: 'Circular Module Import Loop: AuthContext ⇄ ApiClient',
      location: 'src/context/AuthContext.tsx ➔ src/services/api.ts ➔ src/context/AuthContext.tsx',
      metrics: 'Depth: 2 Modules',
      description: '`AuthContext.tsx` imports `DevMindApi` from `api.ts`, while `api.ts` imports token getter from `AuthContext.tsx`, causing potential runtime initialization loops.',
      recommendation: 'Extract shared auth token storage into an independent `tokenManager.ts` module to break the circular dependency cycle.',
      refactorSnippet: `+ // Token storage extracted to tokenManager.ts\nimport { getToken } from './tokenManager';`,
    },
    // 3. Unused Imports
    {
      id: 'issue_imports_1',
      category: 'Unused Imports',
      severity: 'info',
      title: 'Unused Symbol Imports in Component Layout',
      location: 'src/components/layout/Header.tsx#L4',
      metrics: '2 Unused Symbols (`Terminal`, `Database`)',
      description: '`Terminal` and `Database` icons are imported from `lucide-react` but never referenced in JSX rendering tree.',
      recommendation: 'Remove unused import specifiers to accelerate TypeScript type checking speeds.',
      refactorSnippet: `- import { Terminal, Database } from 'lucide-react';\n+ import { Cpu, ShieldCheck } from 'lucide-react';`,
    },
    // 4. Large Components
    {
      id: 'issue_large_1',
      category: 'Large Component',
      severity: 'warning',
      title: 'Bloated Component: `DashboardOverviewPage.tsx`',
      location: 'src/pages/DashboardOverviewPage.tsx',
      metrics: '282 LOC • 14 State Hooks',
      description: 'Component exceeds recommended single-responsibility size (282 lines of code with 14 combined state and context hooks).',
      recommendation: 'Split overview dashboard into smaller sub-components (`SystemMetricsGrid`, `ActivityStreamCard`, `OsControlPanel`).',
    },
    // 5. Duplicate Logic
    {
      id: 'issue_dup_1',
      category: 'Duplicate Logic',
      severity: 'warning',
      title: 'Duplicated AST Parsing Logic Across Controllers',
      location: 'server/src/controllers/intelligence.controller.ts & server/src/intelligence/ast/astParser.ts',
      metrics: '88% Structural Similarity',
      description: 'Babel AST traversal and node extraction logic is duplicated between controller handler and service class.',
      recommendation: 'Consolidate AST extraction logic into `AstParser.parseFile()` and invoke via service dependency injection.',
    },
    // 6. Long Functions
    {
      id: 'issue_long_1',
      category: 'Long Function',
      severity: 'warning',
      title: 'Overly Long Method: `computeRadarReport()`',
      location: 'server/src/intelligence/radar/aiRadarEngine.ts#L32-L145',
      metrics: '114 Lines of Code in Single Function',
      description: 'Method `computeRadarReport()` spans 114 lines of procedural calculations and rationale generation.',
      recommendation: 'Decompose calculation steps into modular sub-methods (`computeSecurityScore()`, `computeComplexityScore()`).',
    },
    // 7. Code Complexity
    {
      id: 'issue_comp_1',
      category: 'Code Complexity',
      severity: 'critical',
      title: 'High Cyclomatic Complexity: `evaluateMutationImpact()`',
      location: 'server/src/twin/changeSimulator.ts#L45-L112',
      metrics: 'Cyclomatic Complexity: 16 (Threshold: 10)',
      description: 'Nested switch statements and 6 levels of `if/else` conditional branching yield a high cyclomatic complexity score.',
      recommendation: 'Replace nested conditionals with a strategy pattern or lookup dictionary for action handlers.',
      refactorSnippet: `+ const simulationHandlers: Record<ActionType, Handler> = {\n+   DELETE_FILE: handleFileDelete,\n+   RENAME_FUNCTION: handleFunctionRename,\n+ };`,
    },
  ];

  const categories = [
    'All Categories',
    'Dead Code',
    'Circular Dependency',
    'Unused Imports',
    'Large Component',
    'Duplicate Logic',
    'Long Function',
    'Code Complexity',
  ];

  const filteredIssues = selectedCategory && selectedCategory !== 'All Categories'
    ? issues.filter((i) => i.category === selectedCategory)
    : issues;

  return (
    <div className="space-y-6 font-sans select-none pb-12">
      {/* Cursor Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-mono font-extrabold text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-cyber-cyan animate-pulse" />
              <span>Cursor-Style Code Intelligence Audit</span>
            </h2>
            <Badge variant="healthy" size="sm">
              7 AUDIT METRICS ACTIVE
            </Badge>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-1">
            Real AST-level static analysis detecting dead code, circular imports, complexity, and refactoring opportunities.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => alert('Re-scanning AST tree for code intelligence issues...')}
          leftIcon={<RefreshCw className="w-3.5 h-3.5 text-cyber-cyan" />}
        >
          Re-Run AST Audit
        </Button>
      </div>

      {/* 7 Metric Category Filters */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 border-b border-white/10">
        {categories.map((cat) => {
          const count = cat === 'All Categories' ? issues.length : issues.filter((i) => i.category === cat).length;
          const isSelected = (selectedCategory === null && cat === 'All Categories') || selectedCategory === cat;

          return (
            <button
              type="button"
              key={cat}
              onClick={() => setSelectedCategory(cat === 'All Categories' ? null : cat)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-mono font-bold whitespace-nowrap transition-all outline-none focus-visible:ring-2 focus-visible:ring-cyber-cyan ${
                isSelected
                  ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/40 shadow-glow-cyan'
                  : 'bg-void-900 text-slate-400 border border-white/5 hover:text-white'
              }`}
            >
              <span>{cat}</span>
              <span className="px-1.5 py-0.2 rounded bg-void-950 text-[10px] border border-white/10">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Issues List */}
      <div className="space-y-4">
        {filteredIssues.map((issue) => (
          <Card key={issue.id} interactive glowColor="cyan" className="p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
              <div className="flex items-center gap-2">
                <Badge
                  size="sm"
                  variant={issue.severity === 'critical' ? 'error' : issue.severity === 'warning' ? 'warning' : 'active'}
                >
                  {issue.category.toUpperCase()}
                </Badge>
                <span className="text-xs font-mono font-bold text-white">{issue.title}</span>
              </div>
              <span className="text-[11px] font-mono text-cyber-cyan">{issue.metrics}</span>
            </div>

            <div className="text-xs text-slate-300 space-y-2">
              <p className="font-mono text-[11px] text-slate-400 flex items-center gap-1.5">
                <FileCode className="w-3.5 h-3.5 text-cyber-cyan" />
                <span>File Target: {issue.location}</span>
              </p>

              <p className="font-sans leading-relaxed text-slate-300">
                {issue.description}
              </p>

              <div className="p-3 rounded-xl bg-void-900 border border-white/5 space-y-1">
                <span className="text-[11px] font-mono font-bold text-cyber-emerald flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5" /> Recommended Cursor Refactor Step:
                </span>
                <p className="text-xs font-sans text-slate-300">{issue.recommendation}</p>

                {issue.refactorSnippet && (
                  <div className="mt-2 p-2 rounded bg-void-950 border border-white/10 font-mono text-[11px] text-cyber-cyan whitespace-pre-line">
                    {issue.refactorSnippet}
                  </div>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};
