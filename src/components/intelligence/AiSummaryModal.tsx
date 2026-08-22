import React from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import type { RepositoryAnalysisPayload } from '../../context/RepositoryContext';
import {
  Sparkles,
  X,
  Layers,
  Cpu,
  ShieldAlert,
  CheckCircle2,
  Zap,
} from 'lucide-react';

export interface AiSummaryModalProps {
  isOpen: boolean;
  onClose: () => void;
  repo: RepositoryAnalysisPayload | null;
}

export const AiSummaryModal: React.FC<AiSummaryModalProps> = ({ isOpen, onClose, repo }) => {
  if (!isOpen || !repo) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-void-950/85 backdrop-blur-md select-none font-sans overflow-y-auto">
      <Card interactive={false} className="w-full max-w-4xl max-h-[90vh] overflow-y-auto p-6 space-y-6 border-cyber-cyan/40 shadow-glow-cyan bg-void-900 relative my-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="border-b border-white/10 pb-4 pr-10 space-y-1">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-tr from-cyber-cyan/20 to-cyber-indigo/20 text-cyber-cyan border border-cyber-cyan/40 shadow-glow-cyan">
              <Sparkles className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <h2 className="text-xl font-mono font-extrabold text-white flex items-center gap-2">
                <span>AI Architectural Intelligence Audit</span>
              </h2>
              <p className="text-xs text-slate-400 font-mono">
                Automated codebase telemetry for <span className="text-cyber-cyan font-bold">{repo.fullName}</span>
              </p>
            </div>
          </div>
        </div>

        {/* Metric Badges Ribbon */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-void-950 border border-white/10 text-xs font-mono">
          <div>
            <span className="text-slate-500 text-[10px] uppercase block">REPOSITORY</span>
            <span className="text-white font-bold">{repo.name}</span>
          </div>
          <div>
            <span className="text-slate-500 text-[10px] uppercase block">MAINTAINABILITY INDEX</span>
            <span className="text-cyber-cyan font-bold">{repo.maintainabilityScore} / 100</span>
          </div>
          <div>
            <span className="text-slate-500 text-[10px] uppercase block">HEALTH GRADE</span>
            <Badge variant={repo.healthGrade === 'A+' || repo.healthGrade === 'A' ? 'healthy' : 'warning'}>
              Grade {repo.healthGrade}
            </Badge>
          </div>
          <div>
            <span className="text-slate-500 text-[10px] uppercase block">TOTAL LOC</span>
            <span className="text-purple-400 font-bold">{repo.totalLoc.toLocaleString()}</span>
          </div>
        </div>

        {/* 1. EXECUTIVE SUMMARY (FACTS FROM REPOSITORY SCAN) */}
        <div className="p-5 rounded-2xl bg-void-950 border border-cyber-cyan/30 space-y-3 shadow-md">
          <div className="flex items-center justify-between text-xs font-mono border-b border-white/5 pb-2">
            <span className="text-cyber-cyan font-bold flex items-center gap-2">
              <Zap className="w-4 h-4 text-cyber-cyan" />
              <span>EXECUTIVE SUMMARY</span>
            </span>
            <span className="text-[9px] px-2 py-0.5 rounded bg-cyber-cyan/10 text-cyber-cyan border border-cyber-cyan/20">
              FACTS FROM REPOSITORY SCAN
            </span>
          </div>
          <p className="text-xs text-slate-200 font-sans leading-relaxed">
            {repo.aiSummaryText}
          </p>
        </div>

        {/* 2. ARCHITECTURE & STRUCTURE */}
        <div className="p-5 rounded-2xl bg-void-950 border border-white/10 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono border-b border-white/5 pb-2">
            <span className="text-purple-400 font-bold flex items-center gap-2">
              <Layers className="w-4 h-4 text-purple-400" />
              <span>ARCHITECTURE & LAYERING</span>
            </span>
            <span className="text-[9px] px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">
              STRUCTURAL TELEMETRY
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
            <div className="p-3 rounded-xl bg-void-900 border border-white/5">
              <span className="text-slate-500 text-[10px] block">PATTERN</span>
              <span className="text-white font-bold">{repo.architectureType}</span>
            </div>
            <div className="p-3 rounded-xl bg-void-900 border border-white/5">
              <span className="text-slate-500 text-[10px] block">AUTHENTICATION</span>
              <span className="text-white font-bold">{repo.authenticationMethod}</span>
            </div>
            <div className="p-3 rounded-xl bg-void-900 border border-white/5">
              <span className="text-slate-500 text-[10px] block">DATABASE</span>
              <span className="text-white font-bold">{repo.databaseType}</span>
            </div>
          </div>
        </div>

        {/* 3. VERIFIED TECH STACK */}
        <div className="p-5 rounded-2xl bg-void-950 border border-white/10 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono border-b border-white/5 pb-2">
            <span className="text-amber-400 font-bold flex items-center gap-2">
              <Cpu className="w-4 h-4 text-amber-400" />
              <span>VERIFIED TECHNOLOGY STACK</span>
            </span>
            <span className="text-[9px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
              EVIDENCE VERIFIED
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {repo.detectedStack.map((tech, idx) => (
              <span
                key={idx}
                className="px-3 py-1.5 rounded-xl bg-white/5 text-slate-200 border border-white/10 text-xs font-mono flex items-center gap-1.5"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-cyber-cyan" />
                <span>{tech.name}</span>
                <span className="text-[9px] text-slate-500">({tech.category})</span>
              </span>
            ))}
          </div>
        </div>

        {/* 4. POTENTIAL ISSUES & AI RECOMMENDATIONS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Potential Issues */}
          <div className="p-5 rounded-2xl bg-void-950 border border-amber-500/30 space-y-3">
            <div className="flex items-center justify-between text-xs font-mono border-b border-white/5 pb-2">
              <span className="text-amber-400 font-bold flex items-center gap-2">
                <ShieldAlert className="w-4 h-4" />
                <span>POTENTIAL ISSUES</span>
              </span>
              <span className="text-[9px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-400">
                {repo.potentialIssues.length} FINDING(S)
              </span>
            </div>
            <ul className="space-y-2 text-xs text-slate-300 font-sans">
              {repo.potentialIssues.map((issue, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-amber-400 font-bold">•</span>
                  <span>{issue}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* AI-Generated Recommendations */}
          <div className="p-5 rounded-2xl bg-void-950 border border-cyber-cyan/30 space-y-3">
            <div className="flex items-center justify-between text-xs font-mono border-b border-white/5 pb-2">
              <span className="text-cyber-cyan font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>AI RECOMMENDATIONS</span>
              </span>
              <span className="text-[9px] px-2 py-0.5 rounded bg-cyber-cyan/10 text-cyber-cyan">
                ACTIONABLE INSIGHTS
              </span>
            </div>
            <ul className="space-y-2 text-xs text-slate-300 font-sans">
              {repo.aiRecommendations.map((rec, i) => (
                <li key={i} className="flex items-start gap-2">
                  <span className="text-cyber-cyan font-bold">•</span>
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Footer Button */}
        <Button variant="primary" size="md" className="w-full justify-center font-mono text-xs py-3" onClick={onClose}>
          Close AI Intelligence Audit
        </Button>
      </Card>
    </div>
  );
};
