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
import { matchingOptions, orderByRepeating } from '../engine';
import { checkReachable, cycleStructure, type PieceCycle, type Reachability } from '../cube3x3';
import type { CycleProblem, GoalSpec, MatchProblem, PossibleProblem, PredictProblem, StartSpec } from './types';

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

/** A predict problem with its pictures worked out. */
export interface ResolvedPredict {
  readonly problem: PredictProblem;
  readonly start: CubeState;
  readonly sequence: readonly Move[];
  /** The start after the sequence: the picture to be picked. */
  readonly result: CubeState;
  /** The picture each option shows, in the stored order. */
  readonly options: readonly CubeState[];
  /** The options whose picture is the result. Exactly one in a valid problem. */
  readonly correct: readonly number[];
}

export function resolvePredict(problem: PredictProblem): ResolvedPredict {
  const start = resolveStart(problem.start);
  const sequence = parseMoves(problem.sequence);
  return {
    problem,
    start,
    sequence,
    result: applyMoves(start, sequence),
    options: problem.options.map((option) => applyMoves(start, option)),
    correct: matchingOptions(start, problem.sequence, problem.options),
  };
}

/** A possible problem with the checker's verdict on its position. */
export interface ResolvedPossible {
  readonly problem: PossibleProblem;
  readonly position: CubeState;
  /** What the reachability checker says, including which rules the position breaks. */
  readonly verdict: Reachability;
}

export function resolvePossible(problem: PossibleProblem): ResolvedPossible {
  const position = stateFromString(problem.position);
  return { problem, position, verdict: checkReachable(position) };
}

/** A cycle problem with its answer worked out. */
export interface ResolvedCycle {
  readonly problem: CycleProblem;
  /** A solved cube after the sequence has been done once. */
  readonly after: CubeState;
  /** The answer: how many repeats bring the cube back to solved, found by repeating. */
  readonly order: number;
  /** How the pieces move, from which the same answer follows a second way. */
  readonly cycles: readonly PieceCycle[];
}

export function resolveCycle(problem: CycleProblem): ResolvedCycle {
  const after = applyMoves(solvedState(), problem.sequence);
  return { problem, after, order: orderByRepeating(problem.sequence), cycles: cycleStructure(after) };
}
