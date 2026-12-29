import React from 'react';
import { Link } from 'react-router-dom';
import { Lock, LockOpen, UserCheck, Users } from 'lucide-react';
import type { Access, Evidence } from '../../types/overview';
import { simulatorLink } from '../../utils/format';

export const PRIMARY =
  'inline-flex items-center gap-2 rounded-xl bg-cyber-cyan px-4 py-2.5 text-sm font-semibold text-void-950 outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-white';
export const SECONDARY =
  'inline-flex items-center gap-2 rounded-xl border border-white/15 px-3.5 py-2.5 text-sm text-slate-200 outline-none transition-colors hover:border-white/30 hover:text-white focus-visible:ring-2 focus-visible:ring-cyber-cyan';
export const TEXT_LINK = 'rounded font-medium text-cyber-cyan underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-cyber-cyan';

export const Panel: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <section className={`min-w-0 rounded-2xl border border-white/10 bg-void-900/80 p-5 sm:p-6 ${className}`}>{children}</section>
);

export const PanelTitle: React.FC<{ title: string; note?: string }> = ({ title, note }) => (
  <div className="max-w-xl">
    <h2 className="text-base font-semibold text-white">{title}</h2>
    {note && <p className="mt-1 text-xs leading-relaxed text-slate-400">{note}</p>}
  </div>
);

/** Code and paths. They may break anywhere, so a long one never widens the page. */
export const FilePath: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = '' }) => (
  <span className={`break-words font-mono text-[11px] [overflow-wrap:anywhere] ${className}`}>{children}</span>
);

/** The lines of code behind a statement. Each one opens in the change simulator. */
export const Places: React.FC<{ places: Evidence[]; more: number }> = ({ places, more }) => (
  <ul className="grid items-start gap-1.5 lg:grid-cols-2">
    {places.map((place, index) => (
      <li key={index} className="h-full min-w-0 rounded-lg bg-void-950 px-3 py-2">
        <Link to={simulatorLink(place.file)} title="Open in the change simulator" className="rounded text-slate-200 underline decoration-white/25 underline-offset-4 outline-none hover:text-white hover:decoration-white focus-visible:ring-2 focus-visible:ring-cyber-cyan">
          <FilePath>
            {place.file}
            {place.line ? `:${place.line}` : ''}
          </FilePath>
        </Link>
        {place.text && <FilePath className="mt-0.5 block text-slate-400">{place.text}</FilePath>}
        {place.fix && <p className="mt-1 text-xs leading-relaxed text-slate-300">{place.fix}</p>}
      </li>
    ))}
    {more > 0 && <li className="text-xs text-slate-400 lg:col-span-2">and {more} more</li>}
  </ul>
);

export const MoreButton: React.FC<{ hidden: number; isOpen: boolean; onToggle: () => void }> = ({ hidden, isOpen, onToggle }) => (
  <button type="button" onClick={onToggle} aria-expanded={isOpen} className="mt-3 rounded text-xs text-slate-300 underline-offset-4 outline-none hover:text-white hover:underline focus-visible:ring-2 focus-visible:ring-cyber-cyan">
    {isOpen ? 'Show fewer' : `Show ${hidden} more`}
  </button>
);

interface SwitchProps<T extends string> {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

export function Switch<T extends string>({ label, options, value, onChange }: SwitchProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-lg border border-white/10 bg-void-950 p-0.5">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={value === option.id}
          onClick={() => onChange(option.id)}
          className={`rounded-md px-3 py-1.5 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-cyber-cyan ${
            value === option.id ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const ACCESS: Record<Access, { icon: typeof Lock; tone: string; label: string }> = {
  checked: { icon: Lock, tone: 'text-emerald-400', label: 'Needs sign-in' },
  inside: { icon: UserCheck, tone: 'text-emerald-400', label: 'Its code looks at who is signed in' },
  public: { icon: Users, tone: 'text-slate-400', label: 'Usually open to everybody' },
  open: { icon: LockOpen, tone: 'text-amber-400', label: 'No sign-in check found' },
};

export const AccessNote: React.FC<{ access: Access; by?: string | null; short?: boolean }> = ({ access, by, short }) => {
  const { icon: Icon, tone, label } = ACCESS[access];
  const text = access === 'checked' && by ? `Checked by ${by}` : label;
  return short ? (
    <Icon className={`h-3.5 w-3.5 shrink-0 ${tone}`} aria-label={text} role="img">
      <title>{text}</title>
    </Icon>
  ) : (
    <span className="inline-flex items-start gap-1.5 text-slate-300">
      <Icon className={`mt-px h-3.5 w-3.5 shrink-0 ${tone}`} aria-hidden="true" />
      <span className="[overflow-wrap:anywhere]">{text}</span>
    </span>
  );
};
