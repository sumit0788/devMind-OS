import React, { useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Code, Download, HelpCircle, Zap } from 'lucide-react';
import { useRepositoryContext } from '../context/RepositoryContext';
import { API_BASE_URL } from '../config/apiConfig';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { WhyScoreModal } from '../components/intelligence/WhyScoreModal';
import { FileInspectionModal } from '../components/intelligence/FileInspectionModal';
import { ChangeInputPanel } from '../components/twin/ChangeInputPanel';
import { CodeText } from '../components/twin/CodeText';
import { ImpactGraph } from '../components/twin/ImpactGraph';
import { AnalysisStatus, ChangedCode, CompilerFindings, ImpactLists, LoadFailures, Notes, RiskAnalysis, TheChange } from '../components/twin/ImpactResults';
import { downloadText, impactReport } from '../utils/impactReport';
import type { ChangeRequest, SimulationDetails } from '../types/changeImpact';

const RISK_TONE = {
  LOW: 'text-emerald-400 border-emerald-500/40',
  MEDIUM: 'text-amber-400 border-amber-500/40',
  HIGH: 'text-rose-400 border-rose-500/40',
  CRITICAL: 'text-rose-400 border-rose-500/60',
};

const Metric: React.FC<{ label: string; value: string; tone: string }> = ({ label, value, tone }) => (
  <div className="p-3 rounded-xl bg-void-950 border border-white/10 space-y-1">
    <span className="text-slate-400 text-[10px] uppercase font-bold block">{label}</span>
    <span className={`text-lg font-bold ${tone}`}>{value}</span>
  </div>
);

export const ChangeSimulatorPage: React.FC = () => {
  const { currentRepo } = useRepositoryContext();
  const [searchParams] = useSearchParams();

  const [request, setRequest] = useState<{ body: ChangeRequest; label: string; before: string } | null>(null);
  const [result, setResult] = useState<SimulationDetails | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isWhyScoreOpen, setIsWhyScoreOpen] = useState(false);
  const [inspectedFilePath, setInspectedFilePath] = useState<string | null>(null);

  const graphRef = useRef<HTMLDivElement>(null);
  const latestRun = useRef(0);

  const reset = () => {
    latestRun.current++;
    setRequest(null);
    setResult(null);
    setFailure(null);
    setSelectedId(null);
    setIsSimulating(false);
  };

  const simulate = async (body: ChangeRequest, label: string, before: string) => {
    const run = ++latestRun.current;
    setRequest({ body, label, before });
    setResult(null);
    setFailure(null);
    setSelectedId(null);
    setIsSimulating(true);
    try {
      const response = await fetch(`${API_BASE_URL}/twin/simulate`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await response.json();
      if (run !== latestRun.current) return;
      if (response.ok && json.success) {
        const details: SimulationDetails = json.data;
        setResult(details);
        setSelectedId(details.impact.analysis.changedEntities[0]?.entityId || null);
      } else {
        setFailure(json.message || `The server answered with status ${response.status}.`);
      }
    } catch (error) {
      if (run !== latestRun.current) return;
      setFailure(`The analysis did not finish: ${(error as Error).message}`);
    } finally {
      if (run === latestRun.current) setIsSimulating(false);
    }
  };

  const showInGraph = (entityId: string) => {
    setSelectedId(entityId);
    graphRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const downloadReport = () => {
    if (!request || !result) return;
    const name = result.impact.target.path.split('/').pop()!.replace(/[^\w.-]/g, '_');
    downloadText(`impact-report-${name}.md`, impactReport(request.label, currentRepo?.name || 'Active repository', result, { before: request.before, after: 'modifiedSource' in request.body ? request.body.modifiedSource : null }));
  };

  const analysis = result?.impact.analysis;
  const risk = result?.risk;
  const editedSource = request && 'modifiedSource' in request.body ? { filePath: request.body.filePath, text: request.body.modifiedSource } : undefined;

  return (
    <div className="space-y-8 font-sans select-none max-w-7xl mx-auto px-4 py-6">
      <div className="border-b border-white/10 pb-5 space-y-1 font-mono">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">DevMind OS - Change Simulator</h1>
        <p className="text-xs text-slate-400 font-sans leading-relaxed max-w-3xl">
          Pick any file, change its lines or take the whole file away. DevMind finds the exact code you changed and reports everything that depends on it.
        </p>
        <div className="pt-2 flex items-center gap-2 text-[11px] text-slate-400">
          <span className="text-cyber-cyan font-bold">{currentRepo?.name || 'Active repository'}</span>
          {analysis && (
            <span>
              - {analysis.stats.filesAnalyzed} files, {analysis.stats.entities} code entities, {analysis.stats.edges} dependencies read
            </span>
          )}
        </div>
      </div>

      <ChangeInputPanel isSimulating={isSimulating} initialFile={searchParams.get('target') || undefined} onSimulate={simulate} onReset={reset} />

      {isSimulating && (
        <Card interactive={false} className="p-8 bg-void-900 border-cyber-cyan/30 text-center font-mono space-y-3">
          <div className="inline-flex p-3 rounded-full bg-cyber-cyan/10 text-cyber-cyan animate-spin">
            <Zap className="w-6 h-6" />
          </div>
          <div className="text-sm font-bold text-white uppercase" role="status">
            ANALYSING THE CHANGE...
          </div>
          <div className="text-xs text-slate-400 font-sans">The first analysis of a repository reads every source file and can take longer.</div>
        </Card>
      )}

      {failure && (
        <Card interactive={false} className="p-5 bg-void-900 border border-amber-500/40 font-mono text-xs">
          <div className="space-y-3" role="alert">
            <div className="text-amber-300 font-bold uppercase">CHANGE NOT ANALYSED</div>
            <p className="text-slate-300 font-sans"><CodeText text={failure} /></p>
          </div>
        </Card>
      )}

      {request && result && analysis && risk && (
        <div className="space-y-6 font-mono text-xs">
          <AnalysisStatus analysis={analysis} />

          <Card interactive={false} className="p-6 bg-void-900 border-2 border-cyber-cyan/40 shadow-2xl">
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row items-start justify-between gap-4 border-b border-white/10 pb-4">
                <div className="space-y-2 min-w-0 w-full sm:w-auto sm:flex-1">
                  <h2 className="text-xl font-extrabold text-white break-words [overflow-wrap:anywhere]">{request.label}</h2>
                  <p className="text-sm text-slate-300 font-sans leading-relaxed break-words"><CodeText text={analysis.summary} /></p>
                </div>
                <div className={`p-3 rounded-2xl bg-void-950 border text-right shrink-0 ${RISK_TONE[risk.category]}`}>
                  <div className="text-[10px] text-slate-400 font-bold uppercase">RISK</div>
                  <div className="text-2xl font-extrabold">{risk.score} / 100</div>
                  <div className="text-[10px] font-bold uppercase">
                    {risk.category} - {risk.finalVerdict}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <Metric label="Stop loading" value={String(analysis.loadFailures.length)} tone={analysis.loadFailures.length > 0 ? 'text-rose-400' : 'text-white'} />
                <Metric label="Direct impact" value={String(analysis.direct.length)} tone="text-rose-400" />
                <Metric label="Indirect impact" value={String(analysis.indirect.length)} tone="text-indigo-300" />
                <Metric label="Files" value={String(analysis.affectedFiles.length)} tone="text-white" />
                <Metric label="API routes" value={String(analysis.affectedApis.length)} tone="text-white" />
                <Metric label="Tests" value={String(analysis.affectedTests.length)} tone="text-white" />
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <Button size="sm" onClick={downloadReport} leftIcon={<Download className="w-3.5 h-3.5" />} className="font-mono text-xs">
                  DOWNLOAD REPORT
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setIsWhyScoreOpen(true)} leftIcon={<HelpCircle className="w-3.5 h-3.5 text-cyber-cyan" />} className="font-mono text-xs border-cyber-cyan/30 text-cyber-cyan">
                  WHY THIS SCORE?
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setInspectedFilePath(result.impact.target.path)} leftIcon={<Code className="w-3.5 h-3.5 text-cyber-cyan" />} className="font-mono text-xs border-cyber-cyan/30 text-cyber-cyan">
                  INSPECT FILE
                </Button>
              </div>
            </div>
          </Card>

          <TheChange analysis={analysis} before={request.before} after={'modifiedSource' in request.body ? request.body.modifiedSource : null} />
          <LoadFailures failures={analysis.loadFailures} />
          <CompilerFindings findings={analysis.compilerFindings} />
          <ChangedCode analysis={analysis} onSelect={showInGraph} />
          {analysis.semanticChange && (
            <>
              <div ref={graphRef} className="scroll-mt-4">
                <ImpactGraph analysis={analysis} selectedId={selectedId} onSelect={setSelectedId} editedSource={editedSource} />
              </div>
              <ImpactLists analysis={analysis} onSelect={showInGraph} />
              <RiskAnalysis risk={risk} />
            </>
          )}
          <Notes limitations={analysis.limitations} />
        </div>
      )}

      {risk && result && (
        <WhyScoreModal
          isOpen={isWhyScoreOpen}
          onClose={() => setIsWhyScoreOpen(false)}
          targetName={result.impact.target.path}
          score={risk.score}
          category={risk.category}
          impactSummary={risk.impactSummary}
          factors={risk.factors}
        />
      )}

      <FileInspectionModal isOpen={Boolean(inspectedFilePath)} onClose={() => setInspectedFilePath(null)} filePath={inspectedFilePath} />
    </div>
  );
};
