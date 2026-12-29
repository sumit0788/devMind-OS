import React, { useState } from 'react';
import { clsx } from 'clsx';
import { AlertTriangle, CheckCircle2, ChevronDown, FileCode, FileDiff, FlaskConical, Globe, HelpCircle, Info, ListChecks, OctagonX, PencilLine, ShieldAlert, SquareFunction } from 'lucide-react';
import { FUNCTION_KINDS, kindLabel } from '../../types/changeImpact';
import type { ChangeImpactAnalysis, ChangedEntity, ImpactItem, LoadFailure, RiskAssessment } from '../../types/changeImpact';
import { diffRows } from '../../utils/lineDiff';
import { Card } from '../ui/Card';
import { CodeText } from './CodeText';
import { DependencyPath } from './DependencyPath';
import { DiffView } from './DiffView';

const PAGE_SIZE = 25;

const EFFECT = {
  breaking: { label: 'BREAKS', className: 'text-rose-300 border-rose-500/40 bg-rose-500/10' },
  behavioral: { label: 'BEHAVIOUR', className: 'text-amber-300 border-amber-500/40 bg-amber-500/10' },
  type: { label: 'TYPE ONLY', className: 'text-slate-300 border-white/20 bg-white/5' },
} as const;

const CHANGE_LABEL: Record<ChangedEntity['change'], string> = {
  added: 'ADDED',
  deleted: 'DELETED',
  renamed: 'RENAMED',
  signature: 'SIGNATURE CHANGED',
  body: 'LOGIC CHANGED',
  value: 'VALUE CHANGED',
  type: 'TYPE CHANGED',
  unspecified: 'CHANGE NOT SPECIFIED',
};

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

const Section: React.FC<{ title: string; icon: typeof Info; count?: number; className?: string; children: React.ReactNode }> = ({ title, icon: Icon, count, className, children }) => (
  <Card interactive={false} className={clsx('p-5 bg-void-900 border border-white/10 shadow-xl font-mono text-xs', className)}>
    <h3 className="text-white font-bold uppercase tracking-wide flex items-center gap-2 border-b border-white/10 pb-3 mb-3">
      <Icon className="w-4 h-4 text-cyber-cyan" />
      {title}
      {count !== undefined && <span className="text-slate-400 font-normal">{count}</span>}
    </h3>
    {children}
  </Card>
);

/** Renders a long list in steps so that a large change does not freeze the page. */
function LongList<T>({ items, empty, children }: { items: T[]; empty: string; children: (item: T, index: number) => React.ReactNode }) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  if (items.length === 0) return <p className="text-slate-400 font-sans">{empty}</p>;
  return (
    <>
      <ul className="space-y-2">{items.slice(0, limit).map(children)}</ul>
      {items.length > limit && (
        <button onClick={() => setLimit(limit + PAGE_SIZE * 4)} className="mt-3 text-cyber-cyan hover:text-white">
          SHOW MORE ({items.length - limit} left)
        </button>
      )}
    </>
  );
}

const ImpactRow: React.FC<{ item: ImpactItem; onSelect: (entityId: string) => void }> = ({ item, onSelect }) => {
  const [open, setOpen] = useState(false);
  const effect = EFFECT[item.effect];
  return (
    <li className="rounded-xl bg-void-950 border border-white/10 p-3 space-y-2">
      <div className="flex items-start justify-between gap-3">
        <button onClick={() => onSelect(item.entityId)} className="text-left min-w-0 group">
          <span className="block font-bold text-white group-hover:text-cyber-cyan break-words">{item.qualifiedName}</span>
          <span className="block text-[11px] text-slate-400 break-all">
            {kindLabel(item.kind)} · {item.file}:{item.line}
          </span>
        </button>
        <span className={clsx('shrink-0 px-2 py-0.5 rounded border text-[10px] font-bold', effect.className)}>{effect.label}</span>
      </div>
      <p className="text-slate-300 font-sans break-words"><CodeText text={item.reason} /></p>
      {item.compilerErrors?.map((error) => (
        <p key={error} className="text-rose-300 break-words">
          {error}
        </p>
      ))}
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1">
        <ChevronDown className={clsx('w-3 h-3 transition-transform', open && 'rotate-180')} />
        DEPENDENCY PATH{item.confidence !== 'high' && ` · ${item.confidence} confidence`}
      </button>
      {open && <DependencyPath item={item} />}
    </li>
  );
};

/** What the analysis could settle. Nothing is left out silently: a place that needs a person is named here. */
export const AnalysisStatus: React.FC<{ analysis: ChangeImpactAnalysis }> = ({ analysis }) => {
  const open = analysis.limitations.filter((limitation) => limitation.open);
  const places = open.reduce((sum, limitation) => sum + Math.max(1, limitation.locations?.length || 0), 0);
  return (
    <div role="status" className={clsx('p-3.5 rounded-xl bg-void-950 border flex items-start gap-3 shadow-lg', open.length > 0 ? 'border-amber-500/50' : 'border-cyber-cyan/40')}>
      {open.length > 0 ? <HelpCircle className="w-4 h-4 text-amber-400 shrink-0" /> : <CheckCircle2 className="w-4 h-4 text-cyber-cyan shrink-0" />}
      <div className="space-y-2 min-w-0">
        <div className="font-bold uppercase text-cyber-cyan">
          Analysis complete{open.length > 0 && <span className="text-amber-300">, {plural(places, 'place')} to check by hand</span>}
        </div>
        {open.length === 0 ? (
          <p className="text-slate-300 font-sans">Every reference to the changed code was followed, in all {analysis.stats.filesAnalyzed} files.</p>
        ) : (
          <ul className="space-y-2">
            {open.map((limitation, index) => (
              <LimitationEntry key={index} limitation={limitation} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

/** The exact difference that was analysed. `before` and `after` are missing when only the changed lines are known. */
export const TheChange: React.FC<{ analysis: ChangeImpactAnalysis; before: string; after: string | null }> = ({ analysis, before, after }) => {
  const [isOpen, setIsOpen] = useState(after !== null);
  const rows = diffRows(before, after ?? '');
  const file = analysis.changedFiles[0];
  if (!file || rows.length === 0) return null;
  return (
    <Section title={after === null ? 'The file that is removed' : 'The change'} icon={FileDiff}>
      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-white font-bold break-all">{file.path}</span>
          <span className="text-slate-400">
            <span className="text-rose-300">-{rows.filter((row) => row.type === 'removed').length}</span> <span className="text-emerald-300">+{rows.filter((row) => row.type === 'added').length}</span> lines
          </span>
        </div>
        {isOpen ? (
          <DiffView rows={rows} label={`Changes in ${file.path}`} />
        ) : (
          <button onClick={() => setIsOpen(true)} className="text-cyber-cyan hover:text-white">
            SHOW THE REMOVED LINES
          </button>
        )}
      </div>
    </Section>
  );
};

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const shortName = (file: string) => file.split('/').pop() || file;

/** Files that cannot be loaded any more: first what is wrong, then where the program stops because of it. */
export const LoadFailures: React.FC<{ failures: LoadFailure[] }> = ({ failures }) => {
  if (failures.length === 0) return null;
  const causes = failures.filter((failure) => failure.kind !== 'imports-broken-file');
  const starts = failures.filter((failure) => failure.isEntry && !failure.isTest);
  const others = failures.filter((failure) => !causes.includes(failure) && !starts.includes(failure));
  return (
    <Section title="Files that can no longer be loaded" icon={OctagonX} count={failures.length} className="border-rose-500/40">
      <div className="space-y-5">
        <div className="space-y-2">
          <h4 className="text-slate-400 font-sans">Where it goes wrong</h4>
          <LongList items={causes} empty="">
            {(failure) => (
              <li key={failure.file} className="space-y-0.5">
                <div className="text-rose-300 font-bold break-all">
                  {failure.file}:{failure.line}
                </div>
                <p className="text-slate-200 font-sans break-words"><CodeText text={capitalize(failure.cause)} /></p>
              </li>
            )}
          </LongList>
        </div>
        {starts.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-slate-400 font-sans">What does not start because of it</h4>
            <LongList items={starts} empty="">
              {(failure) => (
                <li key={failure.file} className="space-y-0.5">
                  <div className="text-white font-bold break-all">{failure.file}</div>
                  {failure.chain.length > 1 && (
                    <p className="text-slate-400 break-words">
                      {failure.chain.map((file, index) => (
                        <span key={file} title={file}>
                          {index > 0 && <span className="text-slate-500 font-sans"> imports </span>}
                          <span className={index === failure.chain.length - 1 ? 'text-rose-300' : 'text-slate-200'}>{shortName(file)}</span>
                        </span>
                      ))}
                    </p>
                  )}
                </li>
              )}
            </LongList>
          </div>
        )}
        {others.length > 0 && (
          <details className="group">
            <summary className="cursor-pointer text-cyber-cyan hover:text-white font-sans">{plural(others.length, 'more file')} in between</summary>
            <ul className="mt-2 space-y-1 text-slate-300 break-words">
              {others.map((failure) => (
                <li key={failure.file}>
                  <span className="break-all">{failure.file}</span> <span className="text-slate-500 font-sans">line {failure.line}, <CodeText text={failure.cause} /></span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </Section>
  );
};

export const ChangedCode: React.FC<{ analysis: ChangeImpactAnalysis; onSelect: (entityId: string) => void }> = ({ analysis, onSelect }) => (
  <Section title="Changed code" icon={PencilLine} count={analysis.changedEntities.length} className="border-amber-500/30">
    <LongList items={analysis.changedEntities} empty="No code entity changed.">
      {(entity) => (
        <li key={entity.entityId} className="rounded-xl bg-void-950 border border-white/10 p-3 space-y-2">
          <div className="flex items-start justify-between gap-3">
            <button onClick={() => onSelect(entity.entityId)} className="text-left min-w-0 group">
              <span className="block text-sm font-bold text-amber-300 group-hover:text-cyber-cyan break-words">
                {entity.qualifiedName}
                {entity.newName && ` → ${entity.newName}`}
              </span>
              <span className="block text-[11px] text-slate-400 break-all">
                {kindLabel(entity.kind)} · {entity.file}:{changedLine(entity)}
              </span>
            </button>
            <span className="shrink-0 px-2 py-0.5 rounded border border-amber-500/40 bg-amber-500/10 text-amber-300 text-[10px] font-bold">{CHANGE_LABEL[entity.change]}</span>
          </div>
          <ul className="text-slate-300 font-sans space-y-0.5 break-words">
            {entity.details.map((detail) => (
              <li key={detail}><CodeText text={detail} /></li>
            ))}
          </ul>
        </li>
      )}
    </LongList>
  </Section>
);

function changedLine(entity: ChangedEntity): number {
  const line = entity.lines[0];
  return (entity.change === 'added' ? line?.newLine : (line?.oldLine ?? line?.newLine)) ?? entity.line;
}

export const ImpactLists: React.FC<{ analysis: ChangeImpactAnalysis; onSelect: (entityId: string) => void }> = ({ analysis, onSelect }) => {
  const all = [...analysis.direct, ...analysis.indirect];
  const functions = all.filter((item) => FUNCTION_KINDS.has(item.kind) && !item.isTest);
  const depths = Array.from(new Set(analysis.affectedFiles.map((file) => file.depth))).sort((a, b) => a - b);
  const idOfFile = (path: string) => all.find((item) => item.file === path)?.entityId || analysis.changedEntities.find((entity) => entity.file === path)?.entityId;

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <Section title="Direct impact" icon={AlertTriangle} count={analysis.direct.length}>
          <LongList items={analysis.direct} empty="No code uses the changed entity directly.">
            {(item) => <ImpactRow key={item.entityId} item={item} onSelect={onSelect} />}
          </LongList>
        </Section>
        <Section title="Indirect impact" icon={AlertTriangle} count={analysis.indirect.length}>
          <LongList items={analysis.indirect} empty="Nothing depends on the change through other code.">
            {(item) => <ImpactRow key={item.entityId} item={item} onSelect={onSelect} />}
          </LongList>
        </Section>
      </div>

      <Section title="Affected files" icon={FileCode} count={analysis.affectedFiles.length}>
        <div className="space-y-4">
          {depths.map((depth) => {
            const files = analysis.affectedFiles.filter((file) => file.depth === depth);
            return (
              <div key={depth} className="space-y-2">
                <div className="text-[11px] text-slate-400">{depth === 0 ? 'Changed' : `Depth ${depth} · ${plural(depth, 'step')} from the change`}</div>
                <LongList items={files} empty="">
                  {(file) => {
                    const id = idOfFile(file.path);
                    return (
                      <li key={file.path} className="space-y-0.5">
                        <button disabled={!id} onClick={() => id && onSelect(id)} className="text-left text-white enabled:hover:text-cyber-cyan break-all font-bold">
                          {file.path}
                        </button>
                        <div className="text-slate-400 font-sans break-words"><CodeText text={file.reason} /></div>
                      </li>
                    );
                  }}
                </LongList>
              </div>
            );
          })}
        </div>
      </Section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <Section title="Affected functions" icon={SquareFunction} count={functions.length}>
          <LongList items={functions} empty="No other function is affected.">
            {(item) => <NameRow key={item.entityId} item={item} label={item.qualifiedName} onSelect={onSelect} />}
          </LongList>
        </Section>
        <Section title="Affected APIs" icon={Globe} count={analysis.affectedApis.length}>
          <LongList items={analysis.affectedApis} empty="No endpoint reaches the changed code.">
            {(item) => <NameRow key={item.entityId} item={item} label={`${item.httpMethod} ${item.routePaths?.join(', ') || item.name}`} onSelect={onSelect} />}
          </LongList>
        </Section>
        <Section title="Affected tests" icon={FlaskConical} count={analysis.affectedTests.length}>
          <LongList items={analysis.affectedTests} empty="No test reaches the changed code.">
            {(item) => <NameRow key={item.entityId} item={item} label={item.qualifiedName} onSelect={onSelect} />}
          </LongList>
        </Section>
      </div>
    </>
  );
};

const NameRow: React.FC<{ item: ImpactItem; label: string; onSelect: (entityId: string) => void }> = ({ item, label, onSelect }) => (
  <li>
    <button onClick={() => onSelect(item.entityId)} className="text-left group">
      <span className="block text-white group-hover:text-cyber-cyan break-words">{label}</span>
      <span className="block text-[11px] text-slate-500 break-all">
        {item.file}:{item.line}
      </span>
    </button>
  </li>
);

export const RiskAnalysis: React.FC<{ risk: RiskAssessment }> = ({ risk }) => (
  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
    <Section title={`Risk analysis · ${risk.score} / 100 · ${risk.category}`} icon={ShieldAlert}>
      <ul className="space-y-3">
        {risk.factors.map((factor) => (
          <li key={factor.label} className="space-y-1">
            <div className="flex items-baseline justify-between gap-3">
              <span className={factor.points > 0 ? 'text-white font-bold' : 'text-slate-400'}>{factor.label}</span>
              <span className="text-slate-300 shrink-0">
                {factor.points} / {factor.maxPoints}
              </span>
            </div>
            <div className="h-1 rounded-full bg-white/10 overflow-hidden">
              <div className="h-full bg-cyber-cyan" style={{ width: `${(factor.points / factor.maxPoints) * 100}%` }} />
            </div>
            <p className="text-slate-300 font-sans"><CodeText text={factor.measuredDetail} /></p>
            {factor.points > 0 && factor.evidence.length > 0 && (
              <ul className="text-[11px] text-slate-500 break-words select-text">
                {factor.evidence.map((evidence) => (
                  <li key={evidence}><CodeText text={evidence} /></li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </Section>
    <Section title="Recommended actions" icon={ListChecks} count={risk.recommendedActions.length}>
      <LongList items={risk.recommendedActions} empty="Nothing to do.">
        {(action, index) => (
          <li key={index} className="flex gap-3">
            <span className={clsx('w-14 shrink-0 font-bold uppercase text-[11px]', action.kind === 'fix' ? 'text-rose-300' : action.kind === 'test' ? 'text-amber-300' : 'text-cyber-cyan')}>
              {action.kind}
            </span>
            <span className="min-w-0">
              <span className="block text-slate-200 font-sans break-words"><CodeText text={action.text} /></span>
              {action.file && (
                <span className="block text-[11px] text-slate-500 break-all">
                  {action.file}
                  {action.line ? `:${action.line}` : ''}
                </span>
              )}
            </span>
          </li>
        )}
      </LongList>
    </Section>
  </div>
);

export const CompilerFindings: React.FC<{ findings: ChangeImpactAnalysis['compilerFindings'] }> = ({ findings }) =>
  findings.length === 0 ? null : (
    <Section title="Errors after this change" icon={AlertTriangle} count={findings.length} className="border-rose-500/40">
      <LongList items={findings} empty="">
        {(finding, index) => (
          <li key={index} className="space-y-0.5">
            <div className="text-rose-300 break-words">
              {finding.code}: {finding.message}
            </div>
            <div className="text-[11px] text-slate-500 break-all select-text">
              {finding.file}, line {finding.line}
              {finding.isNewLine && ' of the edited text'} <code className="text-slate-400">{finding.snippet}</code>
            </div>
          </li>
        )}
      </LongList>
    </Section>
  );

const LimitationEntry: React.FC<{ limitation: ChangeImpactAnalysis['limitations'][number] }> = ({ limitation }) => (
  <li className="space-y-1">
    <p className="text-slate-300 font-sans"><CodeText text={limitation.message} /></p>
    {limitation.locations?.map((location, position) => (
      <div key={position} className="text-[11px] text-slate-500 break-all select-text">
        {location.file}:{location.line} {location.snippet && <code className="text-slate-400">{location.snippet}</code>}
      </div>
    ))}
  </li>
);

/** Facts about how the result was made. What still needs a decision is in the status at the top. */
export const Notes: React.FC<{ limitations: ChangeImpactAnalysis['limitations'] }> = ({ limitations }) => {
  const notes = limitations.filter((limitation) => !limitation.open);
  return notes.length === 0 ? null : (
    <Section title="Good to know" icon={Info}>
      <ul className="space-y-3">
        {notes.map((limitation, index) => (
          <LimitationEntry key={index} limitation={limitation} />
        ))}
      </ul>
    </Section>
  );
};
