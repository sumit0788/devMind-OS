import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../../config/apiConfig';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { X, GitCompare } from 'lucide-react';

interface HistoryRecord {
  id: string;
  fullName: string;
  repoName: string;
  healthGrade: string;
  maintainabilityScore: number;
  totalFiles: number;
  totalLoc: number;
  primaryLanguage: string;
  scannedAt: string;
}

interface RepoComparisonModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RepoComparisonModal: React.FC<RepoComparisonModalProps> = ({ isOpen, onClose }) => {
  const [historyList, setHistoryList] = useState<HistoryRecord[]>([]);
  const [selectedRepoA, setSelectedRepoA] = useState<string>('');
  const [selectedRepoB, setSelectedRepoB] = useState<string>('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState<boolean>(false);
  const [comparisonResult, setComparisonResult] = useState<any>(null);

  useEffect(() => {
    if (!isOpen) return;
    fetch(`${API_BASE_URL}/history`, { credentials: 'include' })
      .then((res) => res.json())
      .then((json) => {
        if (json.success && Array.isArray(json.data)) {
          setHistoryList(json.data);
          if (json.data.length >= 2) {
            setSelectedRepoA(json.data[0].id);
            setSelectedRepoB(json.data[1].id);
          } else if (json.data.length === 1) {
            setSelectedRepoA(json.data[0].id);
          }
        }
      })
      .catch(() => {});
  }, [isOpen]);

  const handleCompare = () => {
    if (!selectedRepoA || !selectedRepoB) return;
    setLoading(true);
    setError('');
    setComparisonResult(null);

    fetch(`${API_BASE_URL}/history/compare`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ repoIdA: selectedRepoA, repoIdB: selectedRepoB }),
    })
      .then((res) => res.json())
      .then((json) => {
        if (json.success) setComparisonResult(json.data);
        else setError(json.error);
      })
      .catch(() => setError('The server is not answering. Try again.'))
      .finally(() => setLoading(false));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto font-sans">
      <div className="relative w-full max-w-4xl bg-void-950 border border-cyber-cyan/30 rounded-2xl shadow-2xl overflow-hidden my-8 space-y-0">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-void-900/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-cyber-cyan/10 text-cyber-cyan">
              <GitCompare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold font-mono text-white tracking-wide">Compare two projects</h2>
              <p className="text-xs text-slate-400 font-mono">Health score and size, side by side</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Selection Bar */}
        <div className="p-6 border-b border-white/10 bg-void-900/30 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div className="space-y-1.5">
            <label className="text-xs font-mono text-slate-300 font-semibold uppercase">First project</label>
            <select
              value={selectedRepoA}
              onChange={(e) => setSelectedRepoA(e.target.value)}
              className="w-full bg-void-900 border border-white/15 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-cyber-cyan"
            >
              <option value="">Choose a project</option>
              {historyList.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.fullName} ({new Date(h.scannedAt).toLocaleDateString()})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono text-slate-300 font-semibold uppercase">Second project</label>
            <select
              value={selectedRepoB}
              onChange={(e) => setSelectedRepoB(e.target.value)}
              className="w-full bg-void-900 border border-white/15 rounded-lg px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-cyber-cyan"
            >
              <option value="">Choose a project</option>
              {historyList.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.fullName} ({new Date(h.scannedAt).toLocaleDateString()})
                </option>
              ))}
            </select>
          </div>

          <Button
            variant="primary"
            onClick={handleCompare}
            disabled={!selectedRepoA || !selectedRepoB || loading}
            className="w-full bg-cyber-cyan text-void-950 font-mono font-bold text-xs"
          >
            {loading ? 'Comparing' : 'Compare'}
          </Button>
        </div>

        {/* Comparison Result Body */}
        <div className="p-6 space-y-6 max-h-[60vh] overflow-y-auto">
          {comparisonResult ? (
            <>
              {/* Verdict Banner */}
              <div className="p-4 rounded-xl bg-cyber-cyan/10 border border-cyber-cyan/30 space-y-1">
                <div className="text-xs font-mono font-bold text-cyber-cyan uppercase">Result</div>
                <p className="text-xs text-slate-200">{comparisonResult.comparison.verdict}</p>
              </div>

              {/* Side-by-side Metric Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Repo A */}
                <Card interactive={false} className="p-5 bg-void-900/60 border-white/10 space-y-4">
                  <div className="border-b border-white/10 pb-3">
                    <h3 className="text-sm font-bold font-mono text-white">{comparisonResult.repoA.fullName}</h3>
                    <p className="text-[11px] font-mono text-slate-400">Scanned: {new Date(comparisonResult.repoA.scannedAt).toLocaleString()}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                    <div className="p-2.5 rounded-lg bg-void-950 border border-white/5">
                      <div className="text-slate-400">HEALTH SCORE</div>
                      <div className="text-lg font-bold text-cyber-cyan">{comparisonResult.repoA.maintainabilityScore ?? '–'} / 100</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-void-950 border border-white/5">
                      <div className="text-slate-400">HEALTH GRADE</div>
                      <div className="text-lg font-bold text-white">{comparisonResult.repoA.healthGrade ?? '–'}</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-void-950 border border-white/5">
                      <div className="text-slate-400">TOTAL FILES</div>
                      <div className="text-base font-bold text-slate-200">{comparisonResult.repoA.totalFiles}</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-void-950 border border-white/5">
                      <div className="text-slate-400">TOTAL LOC</div>
                      <div className="text-base font-bold text-slate-200">{comparisonResult.repoA.totalLoc.toLocaleString()}</div>
                    </div>
                  </div>
                </Card>

                {/* Repo B */}
                <Card interactive={false} className="p-5 bg-void-900/60 border-cyber-cyan/30 space-y-4">
                  <div className="border-b border-white/10 pb-3">
                    <h3 className="text-sm font-bold font-mono text-white">{comparisonResult.repoB.fullName}</h3>
                    <p className="text-[11px] font-mono text-slate-400">Scanned: {new Date(comparisonResult.repoB.scannedAt).toLocaleString()}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                    <div className="p-2.5 rounded-lg bg-void-950 border border-white/5">
                      <div className="text-slate-400">HEALTH SCORE</div>
                      <div className="text-lg font-bold text-cyber-cyan">{comparisonResult.repoB.maintainabilityScore ?? '–'} / 100</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-void-950 border border-white/5">
                      <div className="text-slate-400">HEALTH GRADE</div>
                      <div className="text-lg font-bold text-white">{comparisonResult.repoB.healthGrade ?? '–'}</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-void-950 border border-white/5">
                      <div className="text-slate-400">TOTAL FILES</div>
                      <div className="text-base font-bold text-slate-200">{comparisonResult.repoB.totalFiles}</div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-void-950 border border-white/5">
                      <div className="text-slate-400">TOTAL LOC</div>
                      <div className="text-base font-bold text-slate-200">{comparisonResult.repoB.totalLoc.toLocaleString()}</div>
                    </div>
                  </div>
                </Card>
              </div>
            </>
          ) : (
            <div className="py-16 text-center space-y-2 text-slate-400 text-xs font-mono">
              <GitCompare className="w-8 h-8 mx-auto text-slate-500 mb-2" />
              <p>{error || 'Choose two projects above.'}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-white/10 bg-void-900/60">
          <Button variant="secondary" size="sm" onClick={onClose} className="font-mono text-xs">
            Close
          </Button>
        </div>
      </div>
    </div>
  );
};
