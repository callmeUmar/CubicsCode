/** The messages between the page and the solver worker. */
import type { PuzzleMove } from '../core/frame';
import type { SolverLabel } from '../core/solvers/cubes';

/** Page to worker. */
export type ToWorker =
  | { readonly type: 'solve'; readonly id: number; readonly puzzleId: string; readonly state: readonly number[] }
  /** The answer to a `need3x3`. */
  | { readonly type: 'have3x3'; readonly call: number; readonly moves: string }
  | { readonly type: 'failed3x3'; readonly call: number; readonly message: string };

/** Worker to page. */
export type FromWorker =
  | { readonly type: 'solved'; readonly id: number; readonly puzzleId: string; readonly moves: PuzzleMove[]; readonly label: SolverLabel; readonly method: string; readonly ms: number }
  | { readonly type: 'failed'; readonly id: number; readonly message: string }
  /** The worker has no 3x3 solver of its own; it asks the page, which has cubejs in a worker already. */
  | { readonly type: 'need3x3'; readonly call: number; readonly stickers: readonly string[] };
