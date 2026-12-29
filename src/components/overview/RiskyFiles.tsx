import React from 'react';
import { Link } from 'react-router-dom';
import type { RiskyFile } from '../../types/overview';
import { simulatorLink } from '../../utils/format';
import { FilePath, Panel, PanelTitle, TEXT_LINK } from './shared';

/** Where a mistake is likely, spreads far or is noticed late. */
export const RiskyFiles: React.FC<{ files: RiskyFile[]; className?: string }> = ({ files, className }) => (
  <Panel className={className}>
    <PanelTitle
      title="Files to handle with care"
      note={files.length > 0 ? 'A mistake in these spreads far or is noticed late. Try a change in the simulator before you make it.' : 'No file stands out. None is used by many others, untested, very long or changed all the time.'}
    />
    {files.length > 0 && (
      <ul className="mt-4 divide-y divide-white/10 border-t border-white/10">
        {files.map((file) => (
          <li key={file.path} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-3">
            <div className="min-w-0 flex-[1_1_14rem]">
              <FilePath className="block text-[12px] text-slate-100">{file.path}</FilePath>
              <p className="mt-1 text-xs leading-relaxed text-slate-400 first-letter:uppercase">{file.reasons.join(', ')}</p>
            </div>
            <Link to={simulatorLink(file.path)} aria-label={`Simulate a change in ${file.path}`} className={`${TEXT_LINK} text-xs`}>
              Simulate a change
            </Link>
          </li>
        ))}
      </ul>
    )}
  </Panel>
);
