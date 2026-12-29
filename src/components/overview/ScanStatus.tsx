import React from 'react';
import { Panel } from './shared';

export const ScanStatus: React.FC<{ progress: number; stage: string }> = ({ progress, stage }) => (
  <Panel>
    <div role="status" className="flex items-baseline justify-between gap-4 text-sm">
      <span className="font-medium text-white">{stage || 'Working'}</span>
      <span className="tabular-nums text-slate-400">{progress}%</span>
    </div>
    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
      <div className="h-full rounded-full bg-cyber-cyan transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${progress}%` }} />
    </div>
    <p className="mt-3 text-xs text-slate-400">Your overview appears here when the scan is done. Small projects take a few seconds, large ones can take a minute or more.</p>
  </Panel>
);
