import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Plus, X } from 'lucide-react';
import { API_BASE_URL } from '../../config/apiConfig';
import { useRepositoryContext } from '../../context/RepositoryContext';
import type { ProjectOverview } from '../../types/overview';
import { RepoUploadModal } from '../repository/RepoUploadModal';
import { ScanStatus } from './ScanStatus';
import { PRIMARY, Panel, PanelTitle } from './shared';

const NOT_ANSWERING = 'The DevMind OS server is not answering. Check that the backend is running, then try again.';

interface Props {
  /** What the page is about, e.g. "overview". */
  name: string;
  children: (overview: ProjectOverview, rescan: () => void) => React.ReactNode;
}

/** Loads the report of the open project and shows scans, problems and the note about the sample for every page that uses it. */
export const ProjectReport: React.FC<Props> = ({ name, children }) => {
  const { currentRepo, isUnreachable, refreshActiveRepo, isScanning, scanProgress, currentStageText, scanError, dismissScanError, selectRepository } = useRepositoryContext();
  const [overview, setOverview] = useState<ProjectOverview | null>(null);
  const [failure, setFailure] = useState<{ message: string; needsScan: boolean } | null>(null);
  const [isConnectOpen, setIsConnectOpen] = useState(false);

  const load = useCallback(async (signal: AbortSignal) => {
    setFailure(null);
    setOverview(null);
    try {
      const response = await fetch(`${API_BASE_URL}/overview`, { credentials: 'include', signal });
      const json = await response.json();
      if (response.ok) setOverview(json.data);
      else setFailure({ message: json.message, needsScan: response.status === 409 });
    } catch {
      if (!signal.aborted) setFailure({ message: NOT_ANSWERING, needsScan: false });
    }
  }, []);

  // Another project, or a new scan of the same one.
  const [attempt, setAttempt] = useState(0);
  const project = currentRepo && `${currentRepo.historyId}:${currentRepo.scannedAt}`;
  useEffect(() => {
    if (isScanning || !project) return;
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [project, isScanning, attempt, load]);

  const rescan = () => currentRepo && selectRepository(currentRepo.owner, currentRepo.name);
  const retry = () => {
    if (!project) refreshActiveRepo();
    setAttempt((count) => count + 1);
  };
  const problem = failure ?? (isUnreachable && !project ? { message: NOT_ANSWERING, needsScan: false } : null);

  return (
    <div className="mx-auto max-w-7xl select-text space-y-6 pb-10 font-sans">
      {scanError && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-400/40 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
          <p className="min-w-0 flex-1 whitespace-pre-line [overflow-wrap:anywhere]">{scanError}</p>
          <button type="button" onClick={dismissScanError} aria-label="Dismiss" className="rounded p-0.5 outline-none hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {isScanning ? (
        <ScanStatus progress={scanProgress} stage={currentStageText} />
      ) : problem ? (
        <Panel>
          <PanelTitle title={problem.needsScan ? 'This project has to be scanned again' : `The ${name} could not be loaded`} note={problem.message} />
          <button type="button" onClick={problem.needsScan ? rescan : retry} className={`${PRIMARY} mt-4`}>
            {problem.needsScan ? 'Scan again' : 'Try again'}
          </button>
        </Panel>
      ) : !overview ? (
        <div role="status" aria-label={`Loading the ${name}`} className="space-y-6">
          {[88, 560, 320].map((height) => (
            <div key={height} className="skeleton-shimmer rounded-2xl" style={{ height }} />
          ))}
        </div>
      ) : (
        <React.Fragment key={`${overview.fullName}:${overview.scannedAt}`}>
          {overview.isSample && (
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl border border-amber-400/30 bg-amber-400/[0.07] px-4 py-3">
              <p className="max-w-2xl text-sm text-amber-50">
                <strong className="font-semibold">This is a sample project.</strong> Connect your own GitHub repository and this page shows the same things about your code.
              </p>
              <button type="button" onClick={() => setIsConnectOpen(true)} className="inline-flex items-center gap-2 rounded-lg bg-amber-300 px-3.5 py-2 text-sm font-semibold text-void-950 outline-none transition hover:bg-amber-200 focus-visible:ring-2 focus-visible:ring-white">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Connect your project
              </button>
            </div>
          )}
          {children(overview, rescan)}
        </React.Fragment>
      )}

      <RepoUploadModal isOpen={isConnectOpen} onClose={() => setIsConnectOpen(false)} />
    </div>
  );
};
