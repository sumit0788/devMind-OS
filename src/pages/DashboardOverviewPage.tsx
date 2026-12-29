import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, GitCompare, RefreshCw, Zap } from 'lucide-react';
import { useRepositoryContext } from '../context/RepositoryContext';
import type { ProjectOverview } from '../types/overview';
import { RepoComparisonModal } from '../components/intelligence/RepoComparisonModal';
import { CodeMap } from '../components/overview/CodeMap';
import { HealthReport } from '../components/overview/HealthReport';
import { MetroMap } from '../components/overview/MetroMap';
import { ProjectReport } from '../components/overview/ProjectReport';
import { Quiz } from '../components/overview/Quiz';
import { ReadinessBoard } from '../components/overview/ReadinessBoard';
import { RiskyFiles } from '../components/overview/RiskyFiles';
import { PRIMARY, SECONDARY } from '../components/overview/shared';
import { timeAgo } from '../utils/format';

export const DashboardOverviewPage: React.FC = () => {
  const { history } = useRepositoryContext();
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  return (
    <>
      <ProjectReport name="overview">
        {(overview, rescan) => <Report overview={overview} onRescan={rescan} onCompare={history.length > 1 ? () => setIsCompareOpen(true) : undefined} />}
      </ProjectReport>
      <RepoComparisonModal isOpen={isCompareOpen} onClose={() => setIsCompareOpen(false)} />
    </>
  );
};

/** "API endpoints" stays, "Test files" becomes "test files", and one of them is a "test file". */
const labelOf = ({ label, value }: { label: string; value: number }) =>
  (/^[A-Z]{2}/.test(label) ? label : label.charAt(0).toLowerCase() + label.slice(1)).replace(/s$/, value === 1 ? '' : 's');

interface ReportProps {
  overview: ProjectOverview;
  onRescan: () => void;
  onCompare?: () => void;
}

/** The sample and real projects are shown by exactly this, from the same kind of report. */
const Report: React.FC<ReportProps> = ({ overview, onRescan, onCompare }) => {
  const [showFiles, setShowFiles] = useState(false);
  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-x-8 gap-y-5">
        <div className="min-w-0 max-w-3xl">
          <h1 className="text-3xl font-semibold tracking-tight text-white [overflow-wrap:anywhere]">{overview.name}</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">{overview.summary}</p>
          {overview.stack.length > 0 && <p className="mt-1 text-sm text-slate-400">Built with {overview.stack.join(', ')}.</p>}
          {!overview.isSample && (
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400">
              {overview.url && (
                <a href={overview.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded text-slate-300 underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-cyber-cyan">
                  {overview.fullName}
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
              <span>Branch {overview.branch}</span>
              <span>Scanned {timeAgo(overview.scannedAt)}</span>
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link to="/app/simulator" className={PRIMARY}>
            <Zap className="h-4 w-4" aria-hidden="true" />
            Simulate a change
          </Link>
          {!overview.isSample && (
            <button type="button" onClick={onRescan} className={SECONDARY}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Scan again
            </button>
          )}
          {onCompare && (
            <button type="button" onClick={onCompare} className={SECONDARY}>
              <GitCompare className="h-4 w-4" aria-hidden="true" />
              Compare
            </button>
          )}
        </div>
      </header>

      <dl aria-label="Size of the project" className="flex flex-wrap gap-x-8 gap-y-2">
        {overview.facts.map((fact) => (
          <div key={fact.label} className="flex items-baseline gap-1.5">
            <dt className="order-2 text-xs text-slate-400">{labelOf(fact)}</dt>
            <dd className="text-sm font-semibold text-white">{fact.value.toLocaleString('en-US')}</dd>
          </div>
        ))}
      </dl>

      {overview.health.verdict ? (
        <HealthReport health={overview.health} />
      ) : (
        <p className="max-w-xl text-sm text-slate-300">There is no JavaScript, TypeScript or Python logic in this project yet, so there is nothing to score.</p>
      )}

      {overview.readiness.length > 0 && <ReadinessBoard rows={overview.readiness} source={overview.featureMap.source} isBlocked={overview.health.verdict?.decision === 'stop'} />}

      {overview.featureMap.features.length > 0 && <MetroMap map={overview.featureMap} />}

      {overview.health.verdict && (
        <div className={`grid gap-6 ${overview.quiz.length > 0 ? 'lg:grid-cols-2' : ''}`}>
          <RiskyFiles files={overview.riskyFiles} />
          {overview.quiz.length > 0 && <Quiz questions={overview.quiz} />}
        </div>
      )}

      {overview.map.files.length > 0 &&
        (showFiles ? (
          <CodeMap map={overview.map} />
        ) : (
          <button type="button" onClick={() => setShowFiles(true)} className={`${SECONDARY} w-full justify-center`}>
            See all files as a map
          </button>
        ))}

      <footer className="space-y-1 text-xs leading-relaxed text-slate-500">
        {overview.limits.map((limit) => (
          <p key={limit}>{limit}</p>
        ))}
      </footer>
    </>
  );
};
