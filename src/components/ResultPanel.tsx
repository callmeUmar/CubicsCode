import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { formatMove, type Move } from '../engine';
import type { Problem } from '../problems';
import type { SessionState } from '../session/session';
import { formatTime } from '../session/useCubeSession';
import type { ProblemProgress } from '../storage';

interface Props {
  problem: Problem;
  reference: readonly Move[];
  session: SessionState;
  best: ProblemProgress | undefined;
  nextProblem: Problem | undefined;
  onViewSolution(): void;
  onRetry(): void;
}

function compare(used: number, problem: Problem): string {
  const best = problem.bestKnownMoves;
  if (problem.provenOptimal) {
    return used === best ? 'That is the fewest moves possible.' : `${used - best} more than the fewest possible.`;
  }
  if (used < best) return `${best - used} fewer than the best solution we know. Nicely done.`;
  if (used === best) return 'The same length as the best solution we know.';
  return `${used - best} more than the best solution we know.`;
}

/** Shown once the cube matches the goal: how the solve went, and the reference solution. */
export function ResultPanel({ problem, reference, session, best, nextProblem, onViewSolution, onRetry }: Props) {
  const result = session.result;
  const panelRef = useRef<HTMLElement>(null);

  // On a small screen the turn buttons are below the cube, so bring the result into view.
  useEffect(() => {
    panelRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);

  if (!result) return null;
  const replaying = session.status === 'replaying';
  const showingSolution = replaying || session.status === 'replayed';

  return (
    <section className="result" ref={panelRef} role="status" aria-labelledby="result-heading">
      <h2 id="result-heading">Solved</h2>
      <dl className="result-stats">
        <div>
          <dt>Your moves</dt>
          <dd>{result.moves}</dd>
        </div>
        <div>
          <dt>{problem.provenOptimal ? 'Optimal' : 'Best known'}</dt>
          <dd>{problem.bestKnownMoves}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{formatTime(result.timeMs)}</dd>
        </div>
        {best && (
          <div>
            <dt>Your best</dt>
            <dd>{best.bestMoves}</dd>
          </div>
        )}
      </dl>
      <p className="muted">{compare(result.moves, problem)}</p>

      {showingSolution && (
        <p className="moves replay" aria-label="Reference solution">
          {reference.map((move, i) => (
            <span key={i} className={i < session.replayIndex ? 'played' : undefined} aria-current={i === session.replayIndex - 1 ? 'step' : undefined}>
              {formatMove(move)}
            </span>
          ))}
        </p>
      )}

      <div className="button-row">
        <button type="button" className="button primary" onClick={onViewSolution} disabled={replaying}>
          {replaying ? 'Playing solution…' : showingSolution ? 'Play again' : 'View solution'}
        </button>
        <button type="button" className="button" onClick={onRetry}>
          Try again
        </button>
        {nextProblem ? (
          <Link className="button" to={`/problems/${nextProblem.id}`}>
            Next problem
          </Link>
        ) : (
          <Link className="button" to="/">
            All problems
          </Link>
        )}
      </div>
    </section>
  );
}
