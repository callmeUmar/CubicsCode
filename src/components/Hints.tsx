import { useState } from 'react';
import { referenceLines } from '../problems/resolve';
import type { Problem } from '../problems/types';

interface Props {
  problem: Problem;
  /** Called when the last hint of a played problem, which shows the full reference solution, is revealed. */
  onSolutionRevealed?(): void;
}

/**
 * Three hints, revealed one at a time. For a problem that is played, the last
 * one is the full reference solution; for one that is answered, it stops short
 * of the answer.
 */
export function Hints({ problem, onSolutionRevealed }: Props) {
  const [revealed, setRevealed] = useState(0);
  /** The reference solution in full, for a problem that is played; null for one that is answered. */
  const reference = referenceLines(problem);
  const revealNext = () => {
    if (revealed === 2 && reference !== null) onSolutionRevealed?.();
    setRevealed(revealed + 1);
  };
  const { nudge, firstSteps, explanation } = problem.hints;
  const lastLabel = reference !== null ? 'Hint 3: full solution' : 'Hint 3';

  return (
    <section className="hints" aria-labelledby="hints-heading">
      <h2 id="hints-heading">Hints</h2>
      <ol className="hint-list">
        {revealed >= 1 && (
          <li>
            <span className="hint-label">Hint 1</span>
            <p>{nudge}</p>
          </li>
        )}
        {revealed >= 2 && (
          <li>
            <span className="hint-label">Hint 2</span>
            <p>{firstSteps}</p>
          </li>
        )}
        {revealed >= 3 && (
          <li>
            <span className="hint-label">{lastLabel}</span>
            {reference?.map((line, i) => (
              <p key={i} className="moves">
                {line.label && <span className="reference-label">{line.label}</span>}
                {line.moves}
              </p>
            ))}
            <p>{explanation}</p>
          </li>
        )}
      </ol>
      {revealed < 3 ? (
        <button type="button" className="button" onClick={revealNext}>
          {revealed === 2 && reference !== null ? 'Show hint 3 (full solution)' : `Show hint ${revealed + 1}`}
        </button>
      ) : (
        <p className="muted">That was the last hint.</p>
      )}
    </section>
  );
}
