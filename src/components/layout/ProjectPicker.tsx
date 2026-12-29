import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronDown, Plus } from 'lucide-react';
import { useRepositoryContext } from '../../context/RepositoryContext';

/** Which project the whole app is about, and the way to another one. */
export const ProjectPicker: React.FC<{ onConnect: () => void }> = ({ onConnect }) => {
  const { currentRepo, history, isScanning, selectRepoFromHistory } = useRepositoryContext();
  const [isOpen, setIsOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isOpen) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !container.current?.contains(event.target as Node)) setIsOpen(false);
    };
    window.addEventListener('keydown', close);
    window.addEventListener('mousedown', close);
    return () => {
      window.removeEventListener('keydown', close);
      window.removeEventListener('mousedown', close);
    };
  }, [isOpen]);

  const choose = async (id: string) => {
    setIsOpen(false);
    await selectRepoFromHistory(id);
    navigate('/app/overview');
  };

  return (
    <div ref={container} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
        className="flex min-w-0 items-center gap-2 rounded-xl border border-white/15 bg-void-900/90 px-3.5 py-2 text-sm font-medium text-slate-100 outline-none transition-colors hover:border-white/30 focus-visible:ring-2 focus-visible:ring-cyber-cyan"
      >
        <span className="max-w-[88px] truncate sm:max-w-[180px]">{currentRepo?.name ?? 'Projects'}</span>
        {currentRepo?.isSample && <span className="rounded bg-amber-300/15 px-1.5 py-0.5 text-[11px] text-amber-200">Sample</span>}
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
      </button>

      {isOpen && (
        <div className="absolute left-0 z-50 mt-2 w-72 rounded-xl border border-white/15 bg-void-850 p-1.5 shadow-2xl">
          {history.length > 0 ? (
            <ul className="max-h-72 overflow-y-auto">
              {history.map((project) => {
                const isCurrent = project.id === currentRepo?.historyId;
                return (
                  <li key={project.id}>
                    <button
                      type="button"
                      disabled={isScanning}
                      aria-current={isCurrent || undefined}
                      onClick={() => choose(project.id)}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm outline-none hover:bg-white/5 focus-visible:bg-white/10 disabled:opacity-50"
                    >
                      <Check className={`h-4 w-4 shrink-0 text-cyber-cyan ${isCurrent ? '' : 'invisible'}`} aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block truncate text-slate-100">{project.repoName}</span>
                        <span className="block truncate text-xs text-slate-400">{project.owner}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-2.5 py-2 text-xs leading-relaxed text-slate-400">You have no projects yet. What you see is a sample.</p>
          )}
          <button
            type="button"
            onClick={() => {
              setIsOpen(false);
              onConnect();
            }}
            className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-white/10 px-2.5 py-2.5 text-left text-sm font-medium text-cyber-cyan outline-none hover:bg-white/5 focus-visible:bg-white/10"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Connect a project
          </button>
        </div>
      )}
    </div>
  );
};
