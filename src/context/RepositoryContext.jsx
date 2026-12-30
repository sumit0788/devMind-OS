import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { BACKEND_URL, API_BASE_URL, checkBackendHealth } from '../config/apiConfig';
import { useAuth } from './AuthContext';

const RepositoryContext = createContext(undefined);

/** Shown while the server works through its stages, in the words of the person waiting. */
const STAGE_TEXT = {
  1: 'Contacting GitHub',
  2: 'Contacting GitHub',
  3: 'Looking up the repository',
  4: 'Downloading the code',
  5: 'Finding the files',
  6: 'Reading the code',
  7: 'Building your overview',
  8: 'Saving',
  9: 'Ready',
};

export const RepositoryProvider = ({ children }) => {
  const { user, isLoading: isAuthLoading } = useAuth();
  const userId = user?.id;

  const [currentRepo, setCurrentRepo] = useState(null);
  const [isUnreachable, setIsUnreachable] = useState(false);
  const [history, setHistory] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [currentStageText, setCurrentStageText] = useState('');
  const [scanError, setScanError] = useState(null);

  /** Answers that arrive after somebody else signed in, or signed out, are dropped. */
  const accountRef = useRef(userId);
  useEffect(() => {
    accountRef.current = userId;
  }, [userId]);

  const refreshActiveRepo = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/github/active-repo`, { credentials: 'include' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message);
      if (accountRef.current !== userId) return;
      setCurrentRepo(json.data);
      setIsUnreachable(false);
    } catch (err) {
      setIsUnreachable(true);
      console.error('Could not load the open project:', err);
    }
  }, [userId]);

  const loadHistory = useCallback(async () => {
    setIsLoadingHistory(true);
    try {
      const res = await fetch(`${API_BASE_URL}/history`, { credentials: 'include' });
      const json = await res.json();
      if (res.ok && Array.isArray(json.data) && accountRef.current === userId) setHistory(json.data);
    } catch (err) {
      console.error('Could not load your projects:', err);
    } finally {
      setIsLoadingHistory(false);
    }
  }, [userId]);

  const selectRepoFromHistory = useCallback(async (id) => {
    const res = await fetch(`${API_BASE_URL}/history/select/${id}`, { method: 'POST', credentials: 'include' }).catch(() => null);
    const json = await res?.json().catch(() => null);
    if (res?.ok && json?.data) {
      setCurrentRepo(json.data);
      setScanError(null);
    } else {
      setScanError('That project could not be opened. Check that the backend is running and try again.');
    }
  }, []);

  /** Follows the scan of this account until it ends. */
  const checkScan = useCallback(async () => {
    const res = await fetch(`${API_BASE_URL}/github/debug-state`, { credentials: 'include' }).catch(() => null);
    const state = (await res?.json().catch(() => null))?.data;
    if (!state || accountRef.current !== userId) return;
    if (state.failed) {
      setIsScanning(false);
      setScanError(state.lastError || 'The scan did not finish.');
    } else if (state.finished) {
      await Promise.all([refreshActiveRepo(), loadHistory()]);
      setIsScanning(false);
    } else if (state.currentStageNumber > 0) {
      setIsScanning(true);
      setScanProgress(Math.min(95, Math.floor((state.currentStageNumber / 9) * 100)));
      setCurrentStageText(STAGE_TEXT[state.currentStageNumber] || 'Working');
    }
  }, [userId, refreshActiveRepo, loadHistory]);

  useEffect(() => {
    if (!isScanning) return;
    let stopped = false;
    let timer;
    // The next question waits for the answer: while it reads code the server can take seconds to reply.
    const ask = async () => {
      await checkScan();
      if (!stopped) timer = setTimeout(ask, 1000);
    };
    timer = setTimeout(ask, 1000);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [isScanning, checkScan]);

  const selectRepository = useCallback(async (owner, repo) => {
    setScanError(null);
    setScanProgress(3);
    setCurrentStageText('Contacting the server');
    try {
      if (!(await checkBackendHealth(6, 400))) {
        throw new Error(`The DevMind OS server at ${BACKEND_URL} is not answering. Start it and try again.`);
      }
      const res = await fetch(`${API_BASE_URL}/github/select-repo`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ owner, repo }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.message || `The server answered with error ${res.status}.`);
      }
      setIsScanning(true);
    } catch (error) {
      setScanError(error.message);
    }
  }, []);

  // The open project belongs to the account, so everything is read again when that changes.
  useEffect(() => {
    // Earlier versions kept a copy here, which could belong to somebody else.
    localStorage.removeItem('devmind_active_repo');
    if (isAuthLoading) return;
    setCurrentRepo(null);
    setHistory([]);
    setScanError(null);
    setIsScanning(false);
    refreshActiveRepo();
    if (userId) {
      loadHistory();
      // A scan that was running when the page was reloaded.
      fetch(`${API_BASE_URL}/github/debug-state`, { credentials: 'include' })
        .then((res) => res.json())
        .then(({ data }) => {
          if (data.currentStageNumber > 0 && !data.finished && !data.failed && accountRef.current === userId) setIsScanning(true);
        })
        .catch(() => {});
    } else {
      setIsLoadingHistory(false);
    }
  }, [userId, isAuthLoading, refreshActiveRepo, loadHistory]);

  return (
    <RepositoryContext.Provider
      value={{
        currentRepo,
        isUnreachable,
        history,
        isLoadingHistory,
        isScanning,
        scanProgress,
        currentStageText,
        scanError,
        loadHistory,
        selectRepoFromHistory,
        selectRepository,
        dismissScanError: () => setScanError(null),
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
