/** Turns a problem's data into concrete cube states the app can use. */
import {
  applyMoves,
  fullMask,
  parseMoves,
  solvedState,
  stateFromString,
  type CubeState,
  type Mask,
  type Move,
} from '../engine';
import type { GoalSpec, Problem } from './types';

export interface ResolvedProblem {
  readonly problem: Problem;
  readonly start: CubeState;
  readonly goal: CubeState;
  readonly mask: Mask;
  readonly reference: readonly Move[];
}

function resolveGoal(goal: GoalSpec): CubeState {
  switch (goal.kind) {
    case 'solved':
      return solvedState();
    case 'moves':
      return applyMoves(solvedState(), goal.moves);
    case 'state':
      return stateFromString(goal.stickers);
  }
}

export function resolveProblem(problem: Problem): ResolvedProblem {
  return {
    problem,
    start: applyMoves(solvedState(), problem.start),
    goal: resolveGoal(problem.goal),
    mask: problem.mask ?? fullMask(),
    reference: parseMoves(problem.referenceSolution),
  };
}
