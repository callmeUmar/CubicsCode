import { useState } from 'react';
import type { MatchProblem } from '../problems';

interface Props {
  problem: MatchProblem;
  /** Called when the last hint, which shows the full reference solution, is revealed. */
  onSolutionRevealed(): void;
}

/** Three hints, revealed one at a time. The last one is the full reference solution. */
export function Hints({ problem, onSolutionRevealed }: Props) {
  const [revealed, setRevealed] = useState(0);
  const revealNext = () => {
    if (revealed === 2) onSolutionRevealed();
    setRevealed(revealed + 1);
  };
  const { nudge, firstSteps, explanation } = problem.hints;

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
            <span className="hint-label">Hint 3: full solution</span>
            <p className="moves">{problem.referenceSolution}</p>
            <p>{explanation}</p>
          </li>
        )}
      </ol>
      {revealed < 3 ? (
        <button type="button" className="button" onClick={revealNext}>
          {revealed === 2 ? 'Show hint 3 (full solution)' : `Show hint ${revealed + 1}`}
        </button>
      ) : (
        <p className="muted">That was the last hint.</p>
      )}
    </section>
  );
}
