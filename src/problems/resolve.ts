/** Turns a problem's data into concrete cube states the app can use. */
import {
  applyMoves,
  fullMask,
  parseMoves,
  solvedState,
  stateFromString,
  type Constraints,
  type CubeState,
  type Mask,
  type Move,
} from '../engine';
import type { GoalSpec, MatchProblem, StartSpec } from './types';

/** A match problem with its start, goal and reference worked out. */
export interface ResolvedProblem {
  readonly problem: MatchProblem;
  readonly start: CubeState;
  readonly goal: CubeState;
  readonly mask: Mask;
  readonly reference: readonly Move[];
  readonly constraints: Constraints | undefined;
}

export function resolveStart(start: StartSpec): CubeState {
  switch (start.kind) {
    case 'scramble':
      return applyMoves(solvedState(), start.moves);
    case 'state':
      return stateFromString(start.stickers);
    default:
      throw new Error(`Unknown kind of start: ${JSON.stringify((start as { kind?: unknown })?.kind)}`);
  }
}

export function resolveGoal(goal: GoalSpec): CubeState {
  switch (goal.kind) {
    case 'solved':
      return solvedState();
    case 'moves':
      return applyMoves(solvedState(), goal.moves);
    case 'state':
      return stateFromString(goal.stickers);
    default:
      throw new Error(`Unknown kind of goal: ${JSON.stringify((goal as { kind?: unknown })?.kind)}`);
  }
}

export function resolveProblem(problem: MatchProblem): ResolvedProblem {
  return {
    problem,
    start: resolveStart(problem.start),
    goal: resolveGoal(problem.goal),
    mask: problem.mask ?? fullMask(),
    reference: parseMoves(problem.referenceSolution),
    constraints: problem.constraints,
  };
}
