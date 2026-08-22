import { useCallback } from 'react';
import { useRepositoryContext, type RepositoryAnalysisPayload } from '../context/RepositoryContext';
import { API_BASE_URL } from '../config/apiConfig';

export interface TechStackItem {
  name: string;
  category: 'Frontend' | 'Backend' | 'Database' | 'DevOps' | 'Language' | 'Tooling' | 'Security' | 'AI / ML';
}

export interface SecurityVulnerability {
  id: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  file: string;
  line: number;
  rule: string;
  description: string;
  snippet: string;
}

export interface FolderAiExplanation {
  folderName: string;
  folderPath: string;
  category: 'Frontend' | 'Backend' | 'Database' | 'Shared' | 'Config' | 'Tests' | 'Docs' | 'Module' | 'ML';
  explanation: string;
  fileCount: number;
}

export interface CodeStats {
  codeLines: number;
  commentLines: number;
  blankLines: number;
  largestFolder: string;
  largestFile: string;
  avgFileSizeLoc: number;
  avgFunctionSizeLoc: number;
  avgClassSizeLoc: number;
}

export interface ProjectStructureSummary {
  hasFrontend: boolean;
  hasBackend: boolean;
  hasShared: boolean;
  hasPrisma: boolean;
  hasDocker: boolean;
  hasTests: boolean;
  hasDocs: boolean;
  detectedFolders: string[];
}

export type RepositoryAnalysis = RepositoryAnalysisPayload;

export interface IngestionProgress {
  percentage: number;
  stageNumber: number;
  stageName: string;
  isIngesting: boolean;
  error?: string | null;
}

export const useRealIntelligence = () => {
  const {
    currentRepo,
    isScanning,
    scanProgress,
    currentStageText,
    scanError,
    refreshActiveRepo,
    selectRepository: contextSelectRepository,
  } = useRepositoryContext();

  const chatWithRepo = useCallback(async (question: string): Promise<string> => {
    try {
      const res = await fetch(`${API_BASE_URL}/intelligence/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data?.answer) {
          return json.data.answer;
        }
      }
      return 'Unable to answer question from repository context.';
    } catch (err: any) {
      return `AI Chat Error: ${err.message || 'Failed to query repository intelligence engine'}`;
    }
  }, []);

  const stageNumber = Math.max(1, Math.min(9, Math.ceil((scanProgress / 100) * 9)));

  return {
    activeRepo: currentRepo,
    isLoading: isScanning,
    error: scanError,
    progress: {
      percentage: scanProgress,
      stageNumber,
      stageName: currentStageText,
      isIngesting: isScanning,
      error: scanError,
    },
    fetchActiveRepo: refreshActiveRepo,
    selectRepository: contextSelectRepository,
    chatWithRepo,
  };
};
