import React from 'react';

/** Text from the analysis engine, with its `backticked` names set as code. */
export const CodeText: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(/`([^`]+)`/).map((part, index) =>
      index % 2 === 1 ? (
        <code key={index} className="font-mono text-cyan-200">
          {part}
        </code>
      ) : (
        part
      )
    )}
  </>
);
