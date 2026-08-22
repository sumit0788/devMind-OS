import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { BACKEND_URL, API_BASE_URL, checkBackendHealth } from '../config/apiConfig';

export interface RepositoryAnalysisPayload {
  repositoryId: string;
  name: string;
  fullName: string;
  owner: string;
  cloneUrl: string;
  totalFiles: number;
  totalFolders: number;
  totalLoc: number;
  codeLoc: number;
  commentLoc: number;
  blankLoc: number;
  functionsCount: number;
  classesCount: number;
  interfacesCount: number;
  componentsCount: number;
  routesCount: number;
  modelsCount: number;
  controllersCount: number;
  servicesCount: number;
  middlewareCount: number;
  hooksCount: number;
  socketEventsCount: number;
  importsCount: number;
  exportsCount: number;
  astSymbolsCount: number;
  maintainabilityScore: number;
  primaryLanguage: string;
  framework: string;
  stars: number;
  forks: number;
  watchers: number;
  openIssues: number;
  openPRs: number;
  licenseName: string;
  createdAt: string;
  updatedAt: string;
  repoSizeMb: number;
  defaultBranch: string;
  branches: string[];
  commits: {
    hash: string;
    message: string;
    author: string;
    branch: string;
    time: string;
  }[];
  contributors: { username: string; contributions: number }[];
  languages: Record<string, number>;
  dependencies: Record<string, string>;
  detectedStack: { name: string; category: string }[];
  vulnerabilities: any[];
  healthGrade: 'A+' | 'A' | 'B' | 'C';
  aiSummaryText: string;
  authenticationMethod: string;
  databaseType: string;
  purposeText: string;
  architectureType: string;
  deploymentType: string;
  estimatedComplexity: 'Low' | 'Medium' | 'High' | 'Enterprise';
  potentialIssues: string[];
  aiRecommendations: string[];
  maintainabilityBreakdown: {
    cyclomaticComplexity: string;
    namingConventions: string;
    duplicationIndex: string;
    documentation: string;
    avgFunctionLength: string;
  };
  folderExplanations: {
    folderName: string;
    folderPath: string;
    category: string;
    explanation: string;
    fileCount: number;
  }[];
  codeStats: {
    codeLines: number;
    commentLines: number;
    blankLines: number;
    largestFolder: string;
    largestFile: string;
    avgFileSizeLoc: number;
    avgFunctionSizeLoc: number;
    avgClassSizeLoc: number;
  };
  projectStructure: {
    hasFrontend: boolean;
    hasBackend: boolean;
    hasShared: boolean;
    hasPrisma: boolean;
    hasDocker: boolean;
    hasTests: boolean;
    hasDocs: boolean;
    detectedFolders: string[];
  };
  scannedAt: string;
}

export interface RepositoryHistoryItem {
  id: string;
  userId: string;
  repoName: string;
  owner: string;
  fullName: string;
  repoUrl: string;
  defaultBranch: string;
  provider: string;
  healthGrade: string;
  maintainabilityScore: number;
  totalFiles: number;
  totalLoc: number;
  primaryLanguage: string;
  framework: string;
  techStack: string[];
  scannedAt: string;
}

interface RepositoryContextType {
  currentRepo: RepositoryAnalysisPayload | null;
  history: RepositoryHistoryItem[];
  isLoadingHistory: boolean;
  isScanning: boolean;
  scanProgress: number;
  currentStageText: string;
  scanError: string | null;
  loadHistory: () => Promise<void>;
  selectRepoFromHistory: (id: string) => Promise<void>;
  deleteHistoryItem: (id: string) => Promise<void>;
  connectRepo: (repoUrl: string) => Promise<void>;
  selectRepository: (owner: string, repo: string, cloneUrl?: string) => Promise<void>;
  refreshActiveRepo: () => Promise<void>;
}

const RepositoryContext = createContext<RepositoryContextType | undefined>(undefined);
const LOCAL_STORAGE_KEY = 'devmind_active_repo';

export const RepositoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentRepo, setCurrentRepoState] = useState<RepositoryAnalysisPayload | null>(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const setCurrentRepo = useCallback((repo: RepositoryAnalysisPayload | null) => {
    setCurrentRepoState(repo);
    if (repo && repo.name) {
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(repo));
      } catch {}
    } else if (!repo) {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    }
  }, []);

  const [history, setHistory] = useState<RepositoryHistoryItem[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(true);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanProgress, setScanProgress] = useState<number>(0);
  const [currentStageText, setCurrentStageText] = useState<string>('Idle');
  const [scanError, setScanError] = useState<string | null>(null);

  const pollRef = useRef<any>(null);

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const refreshActiveRepo = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/github/active-repo`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data && json.data.name) {
          setCurrentRepo(json.data);
        }
      }
    } catch (err) {
      console.error('Refresh active repo error:', err);
    }
  }, [setCurrentRepo]);

  const loadHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    try {
      const res = await fetch(`${API_BASE_URL}/history`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) {
          setHistory(json.data);
        }
      }
    } catch (err) {
      console.error('Load history error:', err);
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  const selectRepoFromHistory = useCallback(async (id: string) => {
    try {
      const res = await fetch(`${API_BASE_URL}/history/select/${id}`, {
        method: 'POST',
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setCurrentRepo(json.data);
        }
      }
    } catch (e) {
      console.error('Select history error:', e);
    }
  }, [setCurrentRepo]);

  const deleteHistoryItem = useCallback(async (id: string) => {
    try {
      const res = await fetch(`${API_BASE_URL}/history/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setHistory((prev) => prev.filter((item) => item.id !== id));
      }
    } catch (e) {
      console.error('Delete history error:', e);
    }
  }, []);

  const pollDebugState = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/github/debug-state`);
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const ds = json.data;
          if (ds.failed) {
            stopPolling();
            setIsScanning(false);
            setScanError(ds.lastError || 'Repository analysis failed');
          } else if (ds.currentStageNumber > 0) {
            const pct = Math.min(100, Math.floor((ds.currentStageNumber / 9) * 100));
            setScanProgress(pct);
            setCurrentStageText(ds.currentStage || 'Processing...');

            if (pct >= 100 || ds.currentStageNumber >= 9) {
              stopPolling();
              setIsScanning(false);
              await refreshActiveRepo();
              await loadHistory();
            }
          }
        }
      }
    } catch (err) {
      console.error('Debug state poll error:', err);
    }
  }, [refreshActiveRepo, loadHistory, stopPolling]);

  const selectRepository = useCallback(
    async (owner: string, repo: string, cloneUrl?: string) => {
      setIsScanning(true);
      setScanProgress(5);
      setCurrentStageText('Checking DevMind OS backend readiness...');
      setScanError(null);
      stopPolling();

      // Phase 6: Perform automatic backend readiness check with retries before initiating intake pipeline
      const health = await checkBackendHealth(6, 400);
      if (!health) {
        setScanError(`[BACKEND_UNAVAILABLE]: DevMind OS backend server at ${BACKEND_URL} is not responding. Please ensure the backend server process is running.`);
        setIsScanning(false);
        return;
      }

      setScanProgress(10);
      setCurrentStageText('Initiating repository intake...');
      pollRef.current = setInterval(pollDebugState, 1000);

      try {
        const res = await fetch(`${API_BASE_URL}/github/select-repo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ owner, repo, cloneUrl }),
        });

        if (!res.ok) {
          const errJson = await res.json().catch(() => ({ message: 'Failed to initiate intake' }));
          let prefix = '[PIPELINE_ERROR]';
          if (res.status === 401 || res.status === 403) prefix = '[GITHUB_AUTH_ERROR]';
          else if (res.status === 404) prefix = '[GITHUB_REPOSITORY_NOT_FOUND]';
          else if (res.status >= 500) prefix = '[GIT_CLONE_ERROR]';

          setScanError(`${prefix}: ${errJson.message || 'Server error initiating repository intake'}`);
          setIsScanning(false);
          stopPolling();
        }
      } catch (e: any) {
        const errorMsg =
          e.message === 'Failed to fetch' || e.name === 'TypeError'
            ? `[BACKEND_UNAVAILABLE]: Unable to connect to DevMind OS backend server at ${BACKEND_URL}. Please ensure the backend server process is running.`
            : `[NETWORK_ERROR]: ${e.message || 'Network error connecting to backend server'}`;
        setScanError(errorMsg);
        setIsScanning(false);
        stopPolling();
      }
    },
    [pollDebugState, stopPolling]
  );

  const connectRepo = useCallback(
    async (repoUrl: string) => {
      const cleaned = repoUrl.trim().replace(/\/$/, '').replace(/\.git$/, '');
      let owner = 'owner';
      let repo = 'repo';

      if (cleaned.includes('github.com/')) {
        const parts = cleaned.replace(/^https?:\/\/github\.com\//, '').split('/');
        if (parts.length >= 2) {
          owner = parts[0];
          repo = parts[1];
        }
      } else if (cleaned.includes('/')) {
        const parts = cleaned.split('/');
        owner = parts[0];
        repo = parts[1];
      }

      await selectRepository(owner, repo, repoUrl);
    },
    [selectRepository]
  );

  useEffect(() => {
    refreshActiveRepo();
    loadHistory();

    const socket: Socket = io(BACKEND_URL);

    socket.on('repo_scan_progress', (data: any) => {
      setIsScanning(true);
      if (data.stageNumber) {
        setScanProgress(Math.min(99, Math.floor((data.stageNumber / 9) * 100)));
      }
      if (data.stageName) {
        setCurrentStageText(data.stageName);
      }
    });

    socket.on('repo_scan_complete', (data: any) => {
      stopPolling();
      setIsScanning(false);
      setScanProgress(100);
      setCurrentStageText('Ready');
      if (data.result && data.result.name) {
        setCurrentRepo(data.result);
        loadHistory();
      } else {
        refreshActiveRepo();
        loadHistory();
      }
    });

    socket.on('repo_scan_failed', (data: any) => {
      stopPolling();
      setIsScanning(false);
      setScanError(data.error || 'Scan failed');
    });

    return () => {
      stopPolling();
      socket.disconnect();
    };
  }, [refreshActiveRepo, loadHistory, setCurrentRepo, stopPolling]);

  return (
    <RepositoryContext.Provider
      value={{
        currentRepo,
        history,
        isLoadingHistory,
        isScanning,
        scanProgress,
        currentStageText,
        scanError,
        loadHistory,
        selectRepoFromHistory,
        deleteHistoryItem,
        connectRepo,
        selectRepository,
        refreshActiveRepo,
      }}
    >
      {children}
    </RepositoryContext.Provider>
  );
};

export const useRepositoryContext = () => {
  const ctx = useContext(RepositoryContext);
  if (!ctx) {
    throw new Error('useRepositoryContext must be used within a RepositoryProvider');
  }
  return ctx;
};
