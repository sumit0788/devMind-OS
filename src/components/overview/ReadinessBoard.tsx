import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, Minus, XCircle } from 'lucide-react';
import type { FeatureMap, Readiness, ReadinessCheck } from '../../types/overview';
import { plural } from '../../utils/format';
import { MoreButton, Panel, PanelTitle, Places } from './shared';

const MARK: Record<ReadinessCheck['state'], { icon: typeof CheckCircle2; tone: string }> = {
  good: { icon: CheckCircle2, tone: 'text-emerald-400' },
  warning: { icon: AlertTriangle, tone: 'text-amber-400' },
  bad: { icon: XCircle, tone: 'text-rose-400' },
  none: { icon: Minus, tone: 'text-slate-600' },
};
const COLUMN: Record<ReadinessCheck['id'], string> = { access: 'Sign-in', danger: 'Safe code', errors: 'Errors', tests: 'Tested' };
const SHOWN_FIRST = 8;

const isProblem = (check: ReadinessCheck) => check.state === 'bad' || check.state === 'warning';

const answerFor = ({ state, checks }: Readiness) => {
  if (state === 'stop') return { text: 'Fix first', tone: 'bg-rose-400/15 text-rose-200' };
  if (state === 'go') return { text: 'Ready', tone: 'bg-emerald-400/15 text-emerald-200' };
  return { text: checks.filter(isProblem).every((check) => check.id === 'tests') ? 'Test first' : 'Check first', tone: 'bg-amber-400/15 text-amber-100' };
};

interface Props {
  rows: Readiness[];
  source: FeatureMap['source'];
  /** The health report found something serious. */
  isBlocked: boolean;
}

/** One line per feature: can people use it, and if not, what is in the way. */
export const ReadinessBoard: React.FC<Props> = ({ rows, source, isBlocked }) => {
  const [openId, setOpenId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const things = { requests: 'feature', screens: 'screen', programs: 'program' }[source];
  const own = rows.filter((row) => !row.isShared);
  const count = (state: Readiness['state']) => own.filter((row) => row.state === state).length;
  const columns = (['access', 'danger', 'errors', 'tests'] as const).filter((id) => id !== 'access' || rows.some((row) => row.checks.some((check) => check.id === id && check.state !== 'none')));
  const grid = columns.length === 4 ? 'md:grid-cols-[minmax(0,1.6fr)_repeat(4,minmax(0,1fr))_6rem_1rem]' : 'md:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))_6rem_1rem]';
  const note = [
    `${count('go')} of ${plural(own.length, things)} ${count('go') === 1 ? 'is' : 'are'} ready.`,
    count('stop') > 0 && `${count('stop')} ${count('stop') === 1 ? 'has' : 'have'} a serious problem to fix first.`,
    `This looks at the code that runs for each ${things}, not at whether it does what you want.`,
  ].filter(Boolean);

  return (
    <Panel>
      <PanelTitle title="What is ready to go live?" note={note.join(' ')} />
      <div className={`mt-5 hidden items-center gap-x-4 pb-2 text-xs text-slate-400 md:grid ${grid}`} aria-hidden="true">
        <span className="capitalize">{things}</span>
        {columns.map((id) => (
          <span key={id}>{COLUMN[id]}</span>
        ))}
      </div>
      <ul className="mt-4 divide-y divide-white/10 border-y border-white/10 md:mt-0">
        {(showAll ? rows : rows.slice(0, SHOWN_FIRST)).map((row) => {
          const isOpen = openId === row.id;
          const answer = answerFor(row);
          return (
            <li key={row.id}>
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenId(isOpen ? null : row.id)}
                className={`group grid w-full grid-cols-[1fr_auto_1rem] items-center gap-x-4 gap-y-3 rounded-lg py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-cyber-cyan ${grid}`}
              >
                <span className="min-w-0 text-sm font-medium text-slate-100 [overflow-wrap:anywhere] group-hover:text-white">{row.name}</span>
                <span className="col-span-3 row-start-2 grid grid-cols-2 gap-x-4 gap-y-2 md:contents">
                  {columns.map((id) => {
                    const check = row.checks.find((item) => item.id === id)!;
                    const { icon: Icon, tone } = MARK[check.state];
                    return (
                      <span key={id} className={`flex min-w-0 items-center gap-1.5 text-xs ${check.state === 'none' ? 'text-slate-500' : 'text-slate-300'}`}>
                        <Icon className={`h-4 w-4 shrink-0 ${tone}`} aria-hidden="true" />
                        <span className="text-slate-500 md:sr-only">{COLUMN[id]}</span>
                        <span className="truncate tabular-nums">{check.short}</span>
                      </span>
                    );
                  })}
                </span>
                <span className={`col-start-2 row-start-1 justify-self-start rounded-full px-2.5 py-1 text-xs font-medium md:col-start-auto md:row-start-auto ${answer.tone}`}>{answer.text}</span>
                <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              {isOpen && <Details row={row} />}
            </li>
          );
        })}
      </ul>
      {rows.length > SHOWN_FIRST && <MoreButton hidden={rows.length - SHOWN_FIRST} isOpen={showAll} onToggle={() => setShowAll((shown) => !shown)} />}
      {isBlocked && rows.every((row) => row.state !== 'stop') && (
        <p className="mt-3 text-xs leading-relaxed text-amber-200/90">The serious problem in the health report is in code that belongs to none of these, such as a script. It still has to be fixed.</p>
      )}
    </Panel>
  );
};

const Details: React.FC<{ row: Readiness }> = ({ row }) => {
  const checks = row.checks.filter((check) => check.state !== 'none').sort((a, b) => Number(isProblem(b)) - Number(isProblem(a)));
  return (
    <div className="space-y-4 pb-5">
      {row.isShared && <p className="max-w-2xl text-xs leading-relaxed text-slate-400">More than half of the features run through this code, so its problems are listed once. Fixing one here helps all of them.</p>}
      {checks.map((check) => {
        const { icon: Icon, tone } = MARK[check.state];
        return (
          <div key={check.id} className="space-y-2">
            <p className="flex items-start gap-2 text-sm text-slate-200">
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone}`} aria-hidden="true" />
              {check.text}
            </p>
            {isProblem(check) && check.places.length > 0 && (
              <div className="md:pl-6">
                <Places places={check.places} more={check.morePlaces} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
