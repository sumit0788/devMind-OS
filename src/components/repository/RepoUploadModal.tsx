import React, { useState, useEffect } from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { useRealIntelligence } from '../../hooks/useRealIntelligence';
import { API_BASE_URL } from '../../config/apiConfig';
import {
  Download,
  Code,
  Database,
  CheckCircle,
  RefreshCw,
  X,
  Sparkles,
  GitBranch,
  Search,
  Lock,
  Globe,
  Star,
  AlertTriangle,
  Zap,
  Link,
} from 'lucide-react';

export interface UserRepoItem {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  ownerAvatar?: string;
  isPrivate: boolean;
  htmlUrl: string;
  description?: string;
  stars: number;
  forks: number;
  language: string;
  defaultBranch: string;
}

export interface RepoUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanComplete?: (scanData: any) => void;
}

export const parseGithubUrl = (input: string): { owner: string; repo: string; cloneUrl: string } | null => {
  let cleaned = input.trim();
  if (!cleaned) return null;

  // Strip trailing slash or .git
  cleaned = cleaned.replace(/\/$/, '').replace(/\.git$/, '');

  // Handle https://github.com/owner/repo or http://github.com/owner/repo
  if (cleaned.startsWith('https://github.com/') || cleaned.startsWith('http://github.com/')) {
    const parts = cleaned.replace(/^https?:\/\/github\.com\//, '').split('/');
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return {
        owner: parts[0],
        repo: parts[1],
        cloneUrl: `https://github.com/${parts[0]}/${parts[1]}.git`,
      };
    }
  }

  // Handle owner/repo format
  if (cleaned.includes('/')) {
    const parts = cleaned.split('/');
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return {
        owner: parts[0],
        repo: parts[1],
        cloneUrl: `https://github.com/${parts[0]}/${parts[1]}.git`,
      };
    }
  }

  return null;
};

export const RepoUploadModal: React.FC<RepoUploadModalProps> = ({ isOpen, onClose, onScanComplete }) => {
  const [repoUrlInput, setRepoUrlInput] = useState('');
  const [viewState, setViewState] = useState<'form' | 'progress'>('form');
  const [userRepos, setUserRepos] = useState<UserRepoItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoadingRepos, setIsLoadingRepos] = useState(false);

  const { selectRepository, progress, activeRepo, error: scanError } = useRealIntelligence();

  // 1-Click Popular Open Source Presets
  const quickPresets = [
    { owner: 'sumit0788', repo: 'devMind-OS', url: 'https://github.com/sumit0788/devMind-OS.git', desc: 'DevMind OS Platform' },
    { owner: 'facebook', repo: 'react', url: 'https://github.com/facebook/react.git', desc: 'React 18 Framework' },
    { owner: 'expressjs', repo: 'express', url: 'https://github.com/expressjs/express.git', desc: 'Express.js Server' },
    { owner: 'vercel', repo: 'next.js', url: 'https://github.com/vercel/next.js.git', desc: 'Next.js App Router' },
    { owner: 'vuejs', repo: 'core', url: 'https://github.com/vuejs/core.git', desc: 'Vue 3 Framework' },
  ];

  const steps = [
    { num: 0, title: 'Backend Connectivity & Readiness Check', icon: Zap },
    { num: 1, title: 'GitHub OAuth Authentication Check', icon: Download },
    { num: 2, title: 'OAuth Token Validation', icon: GitBranch },
    { num: 3, title: 'GitHub API Repository Lookup', icon: Search },
    { num: 4, title: 'Repository Clone / Download', icon: Download },
    { num: 5, title: 'Recursive File Scan', icon: Code },
    { num: 6, title: 'AST Parsing', icon: Database },
    { num: 7, title: 'Metrics Generation & Embeddings', icon: Code },
    { num: 8, title: 'Database Persistence', icon: Database },
    { num: 9, title: 'Frontend API Response', icon: Sparkles },
  ];

  // Fetch real GitHub repos when modal opens
  useEffect(() => {
    if (!isOpen) return;

    const fetchRepos = async () => {
      try {
        setIsLoadingRepos(true);
        const res = await fetch(`${API_BASE_URL}/github/repos`, {
          headers: { Accept: 'application/json' },
        });
        if (res.ok) {
          const json = await res.json();
          if (json.success && Array.isArray(json.data) && json.data.length > 0) {
            setUserRepos(json.data);
          }
        }
      } catch (err) {
        console.error('Failed to fetch user repos', err);
      } finally {
        setIsLoadingRepos(false);
      }
    };

    fetchRepos();
  }, [isOpen]);

  // AUTO-REDIRECT DIRECTLY TO DASHBOARD when ingestion reaches 100% or activeRepo completes!
  useEffect(() => {
    if (progress.percentage === 100 && viewState === 'progress') {
      const timer = setTimeout(() => {
        setViewState('form');
        onClose();
        if (activeRepo && onScanComplete) {
          onScanComplete(activeRepo);
        }
      }, 400);
      return () => clearTimeout(timer);
    }
  }, [progress.percentage, viewState, activeRepo, onClose, onScanComplete]);

  if (!isOpen) return null;

  const handleStartScan = async (overrideUrl?: string) => {
    const rawTarget = (overrideUrl || repoUrlInput).trim();
    const parsed = parseGithubUrl(rawTarget);

    if (!parsed) return;

    setViewState('progress');
    await selectRepository(parsed.owner, parsed.repo, parsed.cloneUrl);
  };

  const handleClose = () => {
    setViewState('form');
    onClose();
  };

  const parsedCurrent = parseGithubUrl(repoUrlInput);
  const filteredRepos = userRepos.filter((r) =>
    r.fullName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-void-950/85 backdrop-blur-md select-none font-sans">
      <Card interactive={false} className="w-full max-w-2xl p-6 space-y-6 border-cyber-cyan/40 shadow-glow-cyan bg-void-900 relative">
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-mono font-extrabold text-white flex items-center gap-2">
              <Download className="w-5 h-5 text-cyber-cyan" />
              <span>Import Any GitHub Repository Link</span>
            </h2>
            <Badge variant="healthy" size="sm">
              Live AST Telemetry
            </Badge>
          </div>
          <p className="text-xs text-slate-400 font-mono">
            Paste any GitHub URL to execute full Babel AST ingestion & vector indexing.
          </p>
        </div>

        {/* View 1: Repositories List + Presets + Form */}
        {viewState === 'form' && (
          <div className="space-y-5 pt-2">
            {/* PRIMARY GITHUB REPOSITORY LINK INPUT */}
            <div className="space-y-2">
              <label className="text-xs font-mono text-white font-bold flex items-center gap-1.5">
                <Link className="w-4 h-4 text-cyber-cyan" />
                <span>GitHub Repository URL or owner/repo</span>
              </label>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={repoUrlInput}
                  onChange={(e) => setRepoUrlInput(e.target.value)}
                  placeholder="e.g. https://github.com/Amarjeet-Singh27/Devforge_Neuroguard.git"
                  className="w-full bg-void-950 border border-cyber-cyan/30 text-white rounded-xl text-xs pl-10 pr-4 py-2.5 font-mono outline-none focus:border-cyber-cyan focus:shadow-glow-cyan transition-all"
                />
              </div>

              {parsedCurrent ? (
                <div className="text-[11px] font-mono text-cyber-cyan flex items-center gap-1.5 pl-1">
                  <CheckCircle className="w-3.5 h-3.5 text-cyber-emerald" />
                  <span>Parsed Repository: <strong className="text-white">{parsedCurrent.owner}/{parsedCurrent.repo}</strong></span>
                </div>
              ) : (
                <p className="text-[10px] font-mono text-slate-400 pl-1">
                  Supports full URL, .git link, or owner/repository format.
                </p>
              )}
            </div>

            <Button
              variant="primary"
              size="md"
              className="w-full justify-center shadow-glow-cyan font-mono text-xs"
              onClick={() => handleStartScan()}
              disabled={!parsedCurrent}
              leftIcon={<Sparkles className="w-4 h-4" />}
            >
              {parsedCurrent
                ? `Analyze Repository (${parsedCurrent.owner}/${parsedCurrent.repo})`
                : 'Paste a valid GitHub Repository Link above'}
            </Button>

            {/* Quick 1-Click Presets */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              <span className="text-xs font-mono text-slate-300 font-bold uppercase tracking-wider flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-cyber-cyan" />
                <span>Or Select 1-Click Test Presets</span>
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {quickPresets.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => {
                      setRepoUrlInput(preset.url);
                      handleStartScan(preset.url);
                    }}
                    className="p-2.5 rounded-xl bg-void-950 border border-white/10 hover:border-cyber-cyan/40 hover:bg-cyber-cyan/10 text-left transition-all group focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none"
                  >
                    <div className="text-xs font-mono font-bold text-white group-hover:text-cyber-cyan flex items-center justify-between">
                      <span className="truncate">{preset.owner}/{preset.repo}</span>
                      <Sparkles className="w-3 h-3 text-cyber-cyan opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                    </div>
                    <div className="text-[10px] text-slate-400 font-sans mt-0.5 truncate">{preset.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Real Authenticated User Repositories List if available */}
            {userRepos.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-slate-300 font-bold uppercase tracking-wider">
                    Your Authenticated Repositories ({userRepos.length})
                  </span>
                  {isLoadingRepos && <RefreshCw className="w-3.5 h-3.5 text-cyber-cyan animate-spin" />}
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search your authenticated repositories..."
                    className="w-full bg-void-950 border border-white/10 text-white rounded-xl text-xs pl-9 pr-4 py-2 font-mono outline-none focus:border-cyber-cyan"
                  />
                </div>

                <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1 border border-white/5 p-2 rounded-xl bg-void-950">
                  {filteredRepos.map((repo) => (
                    <div
                      key={repo.id}
                      onClick={() => {
                        setRepoUrlInput(repo.htmlUrl);
                        handleStartScan(repo.htmlUrl);
                      }}
                      className="flex items-center justify-between p-2.5 rounded-lg border border-white/5 bg-void-900/60 hover:bg-cyber-cyan/10 hover:border-cyber-cyan/30 transition-all cursor-pointer group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {repo.isPrivate ? (
                          <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                        ) : (
                          <Globe className="w-4 h-4 text-cyber-cyan shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold font-mono text-white group-hover:text-cyber-cyan truncate">
                            {repo.fullName}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono flex items-center gap-2">
                            <span>{repo.language}</span>
                            <span>•</span>
                            <span className="flex items-center gap-1 text-amber-400">
                              <Star className="w-3 h-3 fill-current inline" /> {repo.stars}
                            </span>
                          </div>
                        </div>
                      </div>

                      <Button variant="secondary" size="sm" className="shrink-0 font-mono text-[11px]">
                        Import
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* View 2: Real Progress Screen */}
        {viewState === 'progress' && (
          <div className="space-y-5 py-4 font-mono">
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-center justify-between ${
                scanError
                  ? 'bg-red-500/10 border-red-500/40 text-red-400'
                  : 'bg-void-950 border-cyber-cyan/30 text-cyber-cyan'
              }`}
            >
              <span className="flex items-center gap-2">
                {!scanError && <RefreshCw className="w-4 h-4 animate-spin" />}
                {scanError && <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />}
                <span>{scanError ? 'Pipeline Execution Failed' : progress.stageName || `Analyzing repository...`}</span>
              </span>
              <span className="font-bold">{scanError ? 'FAILED' : `${progress.percentage}%`}</span>
            </div>

            {/* If Scan Error Occurs */}
            {scanError && (
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs space-y-3">
                <div className="flex items-center gap-2 text-red-400 font-bold">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Pipeline Execution Error</span>
                </div>
                <p className="text-slate-300 font-mono text-xs break-all">{scanError}</p>
                <Button variant="secondary" size="sm" onClick={() => setViewState('form')}>
                  Try Another Repository Link
                </Button>
              </div>
            )}

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {steps.map((s) => {
                const Icon = s.icon;
                const currentStageNum = progress.stageNumber || 1;

                const isDone = !scanError && progress.percentage >= Math.floor((s.num / 9) * 100);
                const isCurrent = !scanError && s.num === currentStageNum;
                const isFailedStage = Boolean(scanError && s.num === currentStageNum);
                const isNotReached = Boolean(scanError ? s.num > currentStageNum : s.num > currentStageNum);

                return (
                  <div
                    key={s.num}
                    className={`flex items-center justify-between p-2.5 rounded-xl border text-xs transition-all ${
                      isFailedStage
                        ? 'bg-red-500/10 border-red-500/50 text-red-400'
                        : isDone
                        ? 'bg-void-950 border-cyber-emerald/40 text-cyber-emerald'
                        : isCurrent
                        ? 'bg-cyber-cyan/10 border-cyber-cyan text-cyber-cyan shadow-glow-cyan'
                        : 'bg-void-950/40 border-white/5 text-slate-500'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="font-semibold">Stage #{s.num}: {s.title}</span>
                    </div>
                    {isFailedStage && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-500/20 text-red-400 border border-red-500/40 uppercase">
                        FAILED
                      </span>
                    )}
                    {isDone && <CheckCircle className="w-4 h-4 text-cyber-emerald shrink-0" />}
                    {isCurrent && <RefreshCw className="w-4 h-4 animate-spin text-cyber-cyan shrink-0" />}
                    {isNotReached && <span className="text-[10px] text-slate-600">NOT REACHED</span>}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};
