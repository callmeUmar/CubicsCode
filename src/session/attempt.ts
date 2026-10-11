/** Turns a session into the attempt record that gets stored. */
import { formatMove } from '../engine';
import type { Problem } from '../problems/types';
import type { NewAttempt } from '../storage';
import { moveCount, type SessionState } from './session';

/**
 * The attempt the session represents, or null if no move has been made (an
 * attempt begins with its first move).
 */
export function buildAttempt(problem: Pick<Problem, 'id' | 'puzzle'>, state: SessionState): NewAttempt | null {
  const last = state.moves[state.moves.length - 1];
  if (state.startedAt === null || !last) return null;
  return {
    problemId: problem.id,
    puzzle: problem.puzzle,
    startedAt: new Date(state.startedAt).toISOString(),
    // The stage is recorded only for problems that have stages, and the cube only where each cube has its own moves.
    moves: state.moves.map(({ move, t, stage, cube }) => ({
      move: formatMove(move),
      t,
      ...(stage === undefined ? {} : { stage }),
      ...(cube === undefined ? {} : { cube }),
    })),
    solved: state.result !== null,
    moveCount: moveCount(state),
    timeMs: state.result ? state.result.timeMs : last.t,
    solutionViewed: state.result ? state.result.solutionViewed : state.solutionViewed,
  };
}
