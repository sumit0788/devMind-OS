import React, { useState, useEffect } from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { socketService } from '../../services/socket';
import {
  Terminal,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  GitBranch,
  FileCode,
  Code2,
  Layers,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';

export interface PipelineDebugLog {
  stageNumber: number;
  stageName: string;
  status: 'pending' | 'in_progress' | 'success' | 'failed';
  timestamp: string;
  details?: string;
  error?: string;
}

export interface DeveloperDebugState {
  repositoryId?: string;
  selectedRepo?: string;
  githubApiStatus?: number;
  githubApiMessage?: string;
  cloneStatus?: string;
  cloneTimeMs?: number;
  downloadedFiles?: number;
  scannedFiles?: number;
  scannedFolders?: number;
  totalLoc?: number;
  functionsCount?: number;
  classesCount?: number;
  commitCount?: number;
  currentStage: string;
  currentStageNumber: number;
  logs: PipelineDebugLog[];
  failed: boolean;
  lastError?: string;
}

export const DeveloperDebugPanel: React.FC = () => {
  const [debugState, setDebugState] = useState<DeveloperDebugState | null>(null);
  const [isOpen, setIsOpen] = useState<boolean>(true);

  const fetchDebugState = async () => {
    try {
      const res = await fetch('http://localhost:4000/api/v1/github/debug-state');
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setDebugState(json.data);
        }
      }
    } catch (err) {
      console.error('Debug state fetch error:', err);
    }
  };

  useEffect(() => {
    fetchDebugState();

    const socket = socketService.connect();

    const handleProgress = (data: any) => {
      if (data.debugState) {
        setDebugState(data.debugState);
      } else {
        fetchDebugState();
      }
    };

    const handleComplete = (data: any) => {
      if (data.debugState) {
        setDebugState(data.debugState);
      } else {
        fetchDebugState();
      }
    };

    const handleFailed = (data: any) => {
      if (data.debugState) {
        setDebugState(data.debugState);
      } else {
        fetchDebugState();
      }
    };

    socket.on('repo_scan_progress', handleProgress);
    socket.on('repo_scan_complete', handleComplete);
    socket.on('repo_scan_failed', handleFailed);

    return () => {
      socket.off('repo_scan_progress', handleProgress);
      socket.off('repo_scan_complete', handleComplete);
      socket.off('repo_scan_failed', handleFailed);
    };
  }, []);

  if (!debugState || !debugState.selectedRepo) {
    return (
      <Card interactive={false} className="p-4 border-white/10 bg-void-950/90 font-mono text-xs text-slate-400 select-none">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 font-bold text-white">
            <Terminal className="w-4 h-4 text-cyber-cyan" />
            <span>Developer Ingestion Debug Panel</span>
          </span>
          <span className="text-[10px] text-slate-500">IDLE (No active ingestion)</span>
        </div>
      </Card>
    );
  }

  return (
    <Card interactive={false} className="border-cyber-cyan/30 bg-void-950/95 font-mono text-xs select-none shadow-2xl space-y-4 p-5">
      {/* Header Bar */}
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div className="flex items-center gap-3">
          <div className="p-1.5 rounded-lg bg-cyber-cyan/10 text-cyber-cyan border border-cyber-cyan/30">
            <Terminal className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <span>Developer Debug Telemetry</span>
              <span className="text-slate-400">• {debugState.selectedRepo}</span>
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              Pipeline Stage #{debugState.currentStageNumber || 0}/9 — {debugState.currentStage}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant={debugState.failed ? 'error' : debugState.currentStageNumber === 9 ? 'healthy' : 'active'}
            size="sm"
          >
            {debugState.failed ? 'PIPELINE FAILED' : debugState.currentStageNumber === 9 ? 'SUCCESS (100%)' : `RUNNING (${Math.floor((debugState.currentStageNumber / 9) * 100)}%)`}
          </Badge>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsOpen(!isOpen)}
            className="p-1 text-slate-400 hover:text-white"
          >
            {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      {isOpen && (
        <>
          {/* Critical Error Banner if Failed */}
          {debugState.failed && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/40 text-red-300 space-y-1">
              <div className="flex items-center gap-2 text-red-400 font-bold text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Critical Pipeline Stage Error:</span>
              </div>
              <p className="text-xs text-red-200 font-mono break-all">{debugState.lastError}</p>
            </div>
          )}

          {/* Telemetry Matrix Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div className="p-2.5 rounded-xl bg-void-900 border border-white/5 space-y-1">
              <span className="text-slate-500 block text-[10px]">GitHub API Status</span>
              <div className="font-bold text-white flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5 text-cyber-cyan" />
                <span>{debugState.githubApiStatus ? `HTTP ${debugState.githubApiStatus}` : 'Direct Git'}</span>
              </div>
              <span className="text-[9px] text-slate-400 truncate block">{debugState.githubApiMessage || 'Public Git Clone'}</span>
            </div>

            <div className="p-2.5 rounded-xl bg-void-900 border border-white/5 space-y-1">
              <span className="text-slate-500 block text-[10px]">Git Clone Status</span>
              <div className="font-bold text-white flex items-center gap-1.5">
                <FileCode className="w-3.5 h-3.5 text-cyber-emerald" />
                <span>{debugState.cloneStatus || 'PENDING'}</span>
              </div>
              <span className="text-[9px] text-slate-400 block">{debugState.cloneTimeMs ? `${debugState.cloneTimeMs}ms` : 'Waiting'}</span>
            </div>

            <div className="p-2.5 rounded-xl bg-void-900 border border-white/5 space-y-1">
              <span className="text-slate-500 block text-[10px]">Scanned Files / LOC</span>
              <div className="font-bold text-white flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-cyber-indigo" />
                <span>{debugState.scannedFiles || 0} Files</span>
              </div>
              <span className="text-[9px] text-slate-400 block">{debugState.totalLoc ? `${debugState.totalLoc.toLocaleString()} LOC` : '0 LOC'}</span>
            </div>

            <div className="p-2.5 rounded-xl bg-void-900 border border-white/5 space-y-1">
              <span className="text-slate-500 block text-[10px]">AST Functions / Classes</span>
              <div className="font-bold text-white flex items-center gap-1.5">
                <Code2 className="w-3.5 h-3.5 text-amber-400" />
                <span>{debugState.functionsCount || 0} Fn</span>
              </div>
              <span className="text-[9px] text-slate-400 block">{debugState.classesCount || 0} Classes</span>
            </div>
          </div>

          {/* Execution Log Console */}
          <div className="space-y-1.5 pt-1">
            <span className="text-[10px] text-slate-500 uppercase tracking-widest block font-bold">
              9-Stage Pipeline Logs
            </span>
            <div className="max-h-48 overflow-y-auto space-y-1 border border-white/10 p-2.5 rounded-xl bg-void-900 text-[11px]">
              {debugState.logs.map((log) => (
                <div key={log.stageNumber} className="flex items-start justify-between gap-2 border-b border-white/5 pb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-slate-500 text-[10px] shrink-0">[{log.timestamp}]</span>
                    {log.status === 'success' && <CheckCircle2 className="w-3.5 h-3.5 text-cyber-emerald shrink-0" />}
                    {log.status === 'in_progress' && <RefreshCw className="w-3.5 h-3.5 text-cyber-cyan animate-spin shrink-0" />}
                    {log.status === 'failed' && <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                    <span className={`font-bold shrink-0 ${log.status === 'failed' ? 'text-red-400' : 'text-slate-200'}`}>
                      Stage #{log.stageNumber} ({log.stageName}):
                    </span>
                    <span className="text-slate-400 truncate">{log.details || log.error}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </Card>
  );
};
