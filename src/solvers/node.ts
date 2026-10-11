/**
 * Solvers for Node: tests, scripts and validation. Everything runs in the same
 * thread, and the 3x3 solver is cubejs loaded through the existing bridge.
 */
import type { PuzzleState } from '../core/model';
import type { Solve3x3 } from '../core/solvers/cubes';
import { getSolver } from '../cube3x3/solverNode';
import type { CubeState } from '../engine';
import { solvePuzzle, solverFor, type Solution } from './service';

/** The 3x3 solver, as the core's solvers want it: 54 sticker colours in, face turns out. */
export const solve3x3InNode: Solve3x3 = async (stickers) => (await getSolver()).solve(stickers as unknown as CubeState);

export function solveInNode(puzzleId: string, state: PuzzleState): Promise<Solution> {
  return solvePuzzle(puzzleId, state, solve3x3InNode);
}

export function nodeSolverFor(puzzleId: string) {
  return solverFor(puzzleId, solve3x3InNode);
}
