import React from 'react';
import type { ImpactItem } from '../../types/changeImpact';
import { CodeText } from './CodeText';

/** The chain from an affected item down to the changed code, with the source line that proves each link. */
export const DependencyPath: React.FC<{ item: ImpactItem }> = ({ item }) => (
  <ol className="space-y-1.5">
    {item.path.map((step, index) => (
      <li key={`${step.entityId}-${index}`} className="pl-3 border-l-2 border-cyber-cyan/40 space-y-0.5">
        <div className="break-words">
          <span className={index === item.path.length - 1 ? 'text-amber-300 font-bold' : 'text-white font-bold'}>{step.name}</span>
          {!step.via && <span className="text-slate-400"> (changed)</span>}
          {step.via && <span className="text-slate-400 font-sans"> <CodeText text={step.via.description} /></span>}
          {step.via && step.via.confidence !== 'high' && <span className="text-slate-500 font-sans"> · {step.via.confidence} confidence</span>}
        </div>
        {step.via && (
          <div className="text-[11px] text-slate-500 break-all select-text">
            {step.via.file}:{step.via.line} <code className="text-slate-400">{step.via.snippet}</code>
          </div>
        )}
      </li>
    ))}
  </ol>
);
