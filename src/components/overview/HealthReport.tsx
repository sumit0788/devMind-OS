import React, { useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, ChevronDown, XCircle } from 'lucide-react';
import type { CheckArea, HealthCheck, HealthReport as Health } from '../../types/overview';
import { MoreButton, Panel, PanelTitle, Places } from './shared';

const STATUS: Record<'good' | 'warning' | 'bad', { icon: typeof CheckCircle2; tone: string; bar: string; label: string }> = {
  good: { icon: CheckCircle2, tone: 'text-emerald-400', bar: 'bg-emerald-400', label: 'Almost perfect' },
  warning: { icon: AlertTriangle, tone: 'text-amber-400', bar: 'bg-amber-400', label: 'Could be better' },
  bad: { icon: XCircle, tone: 'text-rose-400', bar: 'bg-rose-400', label: 'Needs work' },
};
const lookOf = (check: HealthCheck) => STATUS[check.status === 'none' ? 'good' : check.status];

const AREAS: { id: CheckArea; title: string }[] = [
  { id: 'safety', title: 'Is it safe?' },
  { id: 'reliability', title: 'Does it keep working?' },
  { id: 'change', title: 'Is it easy to change?' },
  { id: 'order', title: 'Is it tidy?' },
];
const DECISION_TONE = { stop: 'text-rose-400', careful: 'text-amber-400', go: 'text-emerald-400' };
const SHOWN_FIRST = 5;

const sum = (checks: HealthCheck[], of: 'points' | 'maxPoints') => checks.reduce((total, check) => total + check[of], 0);

/** The grade, where the 100 points come from, and what costs points, worst first. */
export const HealthReport: React.FC<{ health: Health }> = ({ health }) => {
  const { score, grade, scoreGrade, verdict } = health;
  const [showAll, setShowAll] = useState(false);
  if (!verdict) return null;

  const counted = health.checks.filter((check) => check.status !== 'none');
  const skipped = health.checks.filter((check) => check.status === 'none');
  // Checks that do not fit the project are left out, and the others share the 100 points.
  const scale = 100 / sum(counted, 'maxPoints');
  const lost = (check: HealthCheck) => (check.maxPoints - check.points) * scale;
  const costly = counted.filter((check) => lost(check) > 0).sort((a, b) => lost(b) - lost(a));
  const perfect = counted.filter((check) => lost(check) === 0);

  return (
    <Panel>
      <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[auto_1fr]">
        <div className="flex items-center gap-5 lg:border-r lg:border-white/10 lg:pr-10">
          <span className={`text-7xl font-semibold leading-none tracking-tight ${DECISION_TONE[verdict.decision]}`} aria-label={`Grade ${grade}`}>
            {grade}
          </span>
          <div>
            <h2 className="text-sm text-slate-400">Health report</h2>
            <p className="mt-0.5 text-2xl font-semibold tabular-nums tracking-tight text-white">
              {score} <span className="text-base font-normal text-slate-400">of 100</span>
            </p>
          </div>
        </div>
        <div className="min-w-0 self-center">
          <p className="text-lg font-semibold leading-snug text-white">{verdict.title}</p>
          <ul className="mt-1.5 space-y-1 text-sm leading-relaxed text-slate-300">
            {verdict.reasons.map((reason) => (
              <li key={reason} className="[overflow-wrap:anywhere]">
                {reason}
              </li>
            ))}
            {grade !== scoreGrade && (
              <li className="text-slate-400">
                {score} points alone would be a {scoreGrade}. The grade stays at {grade} until this is solved.
              </li>
            )}
          </ul>
        </div>
      </div>

      {/* One bar of 100 points: every check is as wide as it counts, and filled as far as it was reached. */}
      <div className="mt-7 grid gap-x-3 gap-y-4 sm:flex">
        {AREAS.map(({ id, title }) => {
          const checks = counted.filter((check) => check.area === id);
          if (checks.length === 0) return null;
          return (
            <div key={id} className="min-w-0 sm:min-w-[6.5rem] sm:basis-0" style={{ flexGrow: sum(checks, 'maxPoints') }}>
              <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm text-slate-200">
                {title}
                <span className="text-xs tabular-nums text-slate-400">{Math.round((100 * sum(checks, 'points')) / sum(checks, 'maxPoints'))}%</span>
              </p>
              <div className="mt-2 flex h-2.5 gap-0.5" aria-hidden="true">
                {checks.map((check) => (
                  <span key={check.id} title={`${check.label}: ${check.measured}`} className="min-w-1 basis-0 overflow-hidden rounded-[3px] bg-white/10" style={{ flexGrow: check.maxPoints }}>
                    <span className={`block h-full ${lookOf(check).bar}`} style={{ width: `${(100 * check.points) / check.maxPoints}%` }} />
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {costly.length > 0 && (
        <div className="mt-8">
          <PanelTitle title="What costs points" note="Open one to see why it matters and where it is." />
          <ul className="mt-3 divide-y divide-white/10 border-y border-white/10">
            {(showAll ? costly : costly.slice(0, SHOWN_FIRST)).map((check) => (
              <CostlyCheck key={check.id} check={check} lost={lost(check)} />
            ))}
          </ul>
          {costly.length > SHOWN_FIRST && <MoreButton hidden={costly.length - SHOWN_FIRST} isOpen={showAll} onToggle={() => setShowAll((shown) => !shown)} />}
        </div>
      )}

      {perfect.length > 0 && (
        <div className="mt-6 flex flex-wrap items-baseline gap-x-5 gap-y-2 text-sm">
          <h3 className="text-slate-400">Full points for</h3>
          <ul className="contents">
            {perfect.map((check) => (
              <li key={check.id} className="inline-flex items-center gap-1.5 text-slate-200" title={check.measured}>
                <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                {check.label}
              </li>
            ))}
          </ul>
        </div>
      )}
      {skipped.length > 0 && <p className="mt-3 text-xs text-slate-500">Not counted, because it does not apply here: {skipped.map((check) => check.label.toLowerCase()).join(', ')}.</p>}
    </Panel>
  );
};

const CostlyCheck: React.FC<{ check: HealthCheck; lost: number }> = ({ check, lost }) => {
  const [isOpen, setIsOpen] = useState(false);
  const { icon: Icon, tone, label } = lookOf(check);
  return (
    <li>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="group grid w-full grid-cols-[1rem_1fr_auto_1rem] items-center gap-x-3 gap-y-0.5 rounded-lg py-3 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-cyber-cyan md:grid-cols-[1rem_11rem_1fr_auto_1rem]"
      >
        <Icon className={`h-4 w-4 ${tone}`} aria-label={label} role="img" />
        <span className="font-medium text-slate-100 group-hover:text-white">{check.label}</span>
        <span className="col-start-2 row-start-2 text-slate-400 [overflow-wrap:anywhere] md:col-start-3 md:row-start-1">{check.measured}</span>
        <span className="text-right tabular-nums text-slate-300">
          {/* A real minus sign, as wide as the digits. */}
          {`\u2212${lost < 1 ? Math.max(0.1, lost).toFixed(1) : Math.round(lost)}`} <span className="text-slate-500">points</span>
        </span>
        <ChevronDown className={`h-4 w-4 text-slate-500 transition-transform motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {isOpen && (
        <div className="space-y-3 pb-4 md:pl-7">
          <p className="max-w-2xl text-sm leading-relaxed text-slate-300">{check.why}</p>
          {check.places.length > 0 && <Places places={check.places} more={check.morePlaces} />}
        </div>
      )}
    </li>
  );
};
