import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { formatMove, type Move } from '../engine';
import type { ProblemNav } from '../pages/problemNav';
import type { SessionState } from '../session/session';
import { formatTime } from '../session/useCubeSession';
import type { ProblemProgress } from '../storage';
import { AlgorithmPanel } from './AlgorithmPanel';

/** What a solve is measured against: the length of the reference, and whether nothing shorter exists. */
interface Scoring {
  readonly bestKnownMoves: number;
  readonly provenOptimal: boolean;
}

interface Props {
  scoring: Scoring;
  reference: readonly Move[];
  session: SessionState;
  /** The user's best so far, where one is kept. */
  best: Pick<ProblemProgress, 'bestMoves'> | undefined;
  /** Where "Next problem" leads. Leave it out where there is no next problem. */
  nav?: ProblemNav;
  /** Buttons to add after "Try again". */
  actions?: ReactNode;
  /** For a problem with several stages: their titles, for the Algorithm panel. */
  stageTitles?: readonly string[];
  /** Whether the algorithm of this solve has been saved. */
  algorithmSaved: boolean;
  /** Play the reference solution on the cube. */
  onViewSolution(): void;
  /** Play the user's own moves (as shown in the Algorithm panel) on the cube. */
  onReplayOwn(moves: readonly Move[], targets?: readonly number[]): void;
  /** For cubes with their own moves: their names, for the Algorithm panel. */
  cubeLabels?: readonly string[];
  /** Leave it out where there is nowhere to save an algorithm to. */
  onSaveAlgorithm?(rawMoves: string, simplifiedMoves: string): void;
  onRetry(): void;
}

function compare(used: number, problem: Scoring): string {
  const best = problem.bestKnownMoves;
  if (problem.provenOptimal) {
    return used === best ? 'That is the fewest moves possible.' : `${used - best} more than the fewest possible.`;
  }
  if (used < best) return `${best - used} fewer than the best solution we know. Nicely done.`;
  if (used === best) return 'The same length as the best solution we know.';
  return `${used - best} more than the best solution we know.`;
}

/**
 * Shown once the cube matches the goal: how the solve went, the user's own
 * moves (the Algorithm panel) and the reference solution.
 */
export function ResultPanel({
  scoring: problem,
  reference,
  session,
  best,
  nav,
  actions,
  stageTitles,
  cubeLabels,
  algorithmSaved,
  onViewSolution,
  onReplayOwn,
  onSaveAlgorithm,
  onRetry,
}: Props) {
  const result = session.result;
  const panelRef = useRef<HTMLElement>(null);
  const [algorithmOpen, setAlgorithmOpen] = useState(false);

  // On a small screen the turn buttons are below the cube, so bring the result into view.
  useEffect(() => {
    panelRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);

  if (!result) return null;
  const replaying = session.status === 'replaying';
  const referenceReplay = session.replay?.source === 'reference' ? session.replay : null;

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

      <div className="button-row">
        <button
          type="button"
          className="button primary"
          aria-expanded={algorithmOpen}
          aria-controls="algorithm-panel"
          onClick={() => setAlgorithmOpen(!algorithmOpen)}
        >
          Algorithm (your moves)
        </button>
        <button type="button" className="button" onClick={onViewSolution} disabled={replaying}>
          {replaying && referenceReplay ? 'Playing reference…' : 'View solution (reference)'}
        </button>
        <button type="button" className="button" onClick={onRetry}>
          Try again
        </button>
        {actions}
        {nav &&
          (nav.next ? (
            <Link className="button" to={nav.next}>
              Next problem
            </Link>
          ) : (
            <Link className="button" to={nav.back.to}>
              {nav.back.label.replace(/^←\s*/, '')}
            </Link>
          ))}
      </div>

      {algorithmOpen && (
        <AlgorithmPanel
          session={session}
          saved={algorithmSaved}
          onReplay={onReplayOwn}
          onSave={onSaveAlgorithm}
          stageTitles={stageTitles}
          cubeLabels={cubeLabels}
        />
      )}

      {referenceReplay && (
        <div className="algorithm" role="region" aria-labelledby="reference-heading">
          <h3 id="reference-heading">Reference solution</h3>
          <p className="muted">
            {problem.provenOptimal ? 'The shortest possible solution' : 'The best solution we know'}: {reference.length}{' '}
            {reference.length === 1 ? 'move' : 'moves'}. These are not your moves.
          </p>
          <p className="moves replay" aria-label="Reference solution">
            {reference.map((move, i) => (
              <span
                key={i}
                className={i < referenceReplay.index ? 'played' : undefined}
                aria-current={i === referenceReplay.index - 1 ? 'step' : undefined}
              >
                {formatMove(move)}
              </span>
            ))}
          </p>
        </div>
      )}
    </section>
  );
}
