import React, { useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { QuizQuestion } from '../../types/overview';
import { plural } from '../../utils/format';
import { FilePath, PRIMARY, Panel, PanelTitle, SECONDARY } from './shared';

const verdict = (score: number, asked: number) =>
  score === asked ? 'You know this project inside out.' : score >= asked / 2 ? 'You know your way around. The files you missed are worth a look.' : 'Plenty left to discover. The map above is a good place to start.';

export const Quiz: React.FC<{ questions: QuizQuestion[] }> = ({ questions }) => {
  const [picks, setPicks] = useState<number[]>([]);
  const [at, setAt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const question = questions[at];
  const pick = picks[at];
  const score = picks.filter((choice, index) => choice === questions[index].answer).length;

  const go = (index: number) => {
    setAt(index);
    // The button that was pressed is gone.
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  };

  return (
    <Panel className="flex flex-col">
      <PanelTitle title="Do you know your project?" note={`${plural(questions.length, 'question')} made from this code. Every answer comes with its proof.`} />
      <ol className="mt-4 flex gap-1.5" aria-label="Progress">
        {questions.map((item, index) => {
          const state = picks[index] === undefined ? (index === at ? 'now' : 'to come') : picks[index] === item.answer ? 'right' : 'wrong';
          return (
            <li
              key={item.question}
              aria-label={`Question ${index + 1}: ${state}`}
              className={`h-1.5 flex-1 rounded-full ${{ now: 'bg-white/50', 'to come': 'bg-white/10', right: 'bg-emerald-400', wrong: 'bg-rose-400' }[state]}`}
            />
          );
        })}
      </ol>

      {question ? (
        <>
          <h3 ref={heading} tabIndex={-1} className="mt-5 text-lg font-medium leading-snug text-white outline-none [overflow-wrap:anywhere]">
            {question.question}
          </h3>
          <div className="mt-4 space-y-2">
            {question.options.map((option, index) => {
              const isRight = index === question.answer;
              const isAnswered = pick !== undefined;
              const tone = !isAnswered
                ? 'border-white/10 hover:border-white/30 hover:bg-white/5'
                : isRight
                  ? 'border-emerald-400/60 bg-emerald-400/10'
                  : index === pick
                    ? 'border-rose-400/60 bg-rose-400/10'
                    : 'border-white/5 opacity-50';
              return (
                <button
                  key={option}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => setPicks((all) => [...all, index])}
                  className={`flex w-full items-center gap-3 rounded-xl border px-4 py-2.5 text-left text-sm text-slate-100 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-cyber-cyan ${tone}`}
                >
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{option}</span>
                  {isAnswered && isRight && <Check className="h-4 w-4 shrink-0 text-emerald-400" aria-label="Right answer" />}
                  {isAnswered && !isRight && index === pick && <X className="h-4 w-4 shrink-0 text-rose-400" aria-label="Your answer" />}
                </button>
              );
            })}
          </div>
          <div aria-live="polite" className="mt-4 min-h-[5.5rem] text-sm">
            {pick !== undefined && (
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0 max-w-md">
                  <p className="text-slate-200 [overflow-wrap:anywhere]">
                    <strong className="font-semibold text-white">{pick === question.answer ? 'Right.' : 'Not quite.'}</strong> {question.why}
                  </p>
                  <FilePath className="mt-1.5 block text-slate-400">{question.file}</FilePath>
                </div>
                <button type="button" onClick={() => go(at + 1)} className={SECONDARY}>
                  {at + 1 < questions.length ? 'Next question' : 'Show my score'}
                </button>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="mt-6 space-y-3">
          <h3 ref={heading} tabIndex={-1} className="text-4xl font-semibold tracking-tight text-white outline-none">
            {score} of {questions.length}
          </h3>
          <p className="text-sm text-slate-300">{verdict(score, questions.length)}</p>
          <button
            type="button"
            className={PRIMARY}
            onClick={() => {
              setPicks([]);
              go(0);
            }}
          >
            Play again
          </button>
        </div>
      )}
    </Panel>
  );
};
