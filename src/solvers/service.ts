/**
 * Solving a puzzle by its id. This is the one place that knows which solver
 * each puzzle has. It has no thread of its own: the app calls it inside a Web
 * Worker (solver.worker.ts), tests and scripts call it directly (node.ts).
 *
 * The cubes' solvers live in the core. The 3x3 solver (cubejs) does not, so it
 * is passed in by whoever calls: it is needed for the 3x3 itself and for the
 * first stage of the odd cubes above it.
 */
import type { PuzzleMove } from '../core/frame';
import type { PuzzleState } from '../core/model';
import { createCubeSolver, type PuzzleSolver, type Solve3x3, type SolverLabel } from '../core/solvers/cubes';

export interface Solution {
  readonly puzzleId: string;
  readonly moves: PuzzleMove[];
  readonly label: SolverLabel;
  /** One line on how the solver works. */
  readonly method: string;
  /** How long solving took, in milliseconds, including building the solver's tables if this was its first use. */
  readonly ms: number;
}

/** The size of a cube from its id ("4x4" gives 4), or null if the id is not a cube's. */
export function cubeSizeOf(puzzleId: string): number | null {
  const match = /^(\d+)x(\d+)$/.exec(puzzleId);
  return match && match[1] === match[2] ? Number(match[1]) : null;
}

const solvers = new Map<string, PuzzleSolver>();

/** The solver of a puzzle, made on first use and kept. */
export function solverFor(puzzleId: string, solve3x3: Solve3x3): PuzzleSolver {
  let solver = solvers.get(puzzleId);
  if (!solver) {
    const size = cubeSizeOf(puzzleId);
    if (size === null || size < 2) throw new Error(`There is no solver for the puzzle "${puzzleId}".`);
    solver = createCubeSolver(size, { solve3x3 });
    solvers.set(puzzleId, solver);
  }
  return solver;
}

/** Solve a state of a puzzle, timing it. */
export async function solvePuzzle(puzzleId: string, state: PuzzleState, solve3x3: Solve3x3): Promise<Solution> {
  const started = performance.now();
  const solver = solverFor(puzzleId, solve3x3);
  const moves = await solver.solve(state);
  return { puzzleId, moves, label: solver.label, method: solver.method, ms: performance.now() - started };
}
