/** Turns a session into the attempt record that gets stored. */
import { formatMove } from '../engine';
import type { MatchProblem } from '../problems';
import type { NewAttempt } from '../storage';
import { moveCount, type SessionState } from './session';

/**
 * The attempt the session represents, or null if no move has been made (an
 * attempt begins with its first move).
 */
export function buildAttempt(problem: MatchProblem, state: SessionState): NewAttempt | null {
  const last = state.moves[state.moves.length - 1];
  if (state.startedAt === null || !last) return null;
  return {
    problemId: problem.id,
    puzzle: problem.puzzle,
    startedAt: new Date(state.startedAt).toISOString(),
    moves: state.moves.map(({ move, t }) => ({ move: formatMove(move), t })),
    solved: state.result !== null,
    moveCount: moveCount(state),
    timeMs: state.result ? state.result.timeMs : last.t,
    solutionViewed: state.result ? state.result.solutionViewed : state.solutionViewed,
  };
}
