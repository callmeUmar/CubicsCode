/**
 * The puzzle registry: one entry per puzzle the site knows.
 *
 * Each puzzle is a TRACK: its own list of problems, with one rating for the
 * whole track. The rating says how hard the puzzle itself is (see the plan,
 * section 4), not how hard any one problem is; a problem's own Easy, Medium or
 * Hard is its level inside its track.
 *
 * This file is small on purpose: it may be imported from anywhere, including
 * the first page. Everything heavy about a puzzle is behind `load`.
 */
import type { SolverLabel } from '../core/solvers/cubes';
import { loadPuzzleKit, type PuzzleKit } from './kits';

export const RATINGS = ['Easy', 'Medium', 'Hard'] as const;
export type Rating = (typeof RATINGS)[number];

/** The kinds of problem there are. (The same list as KINDS in problems/types.ts, which checks it.) */
export type TrackKind = 'match' | 'predict' | 'possible' | 'cycle' | 'multi' | 'chain';

export interface Metric {
  readonly id: 'half-turn' | 'block-turn';
  /** What counts as one move, in a sentence. */
  readonly says: string;
}

const HALF_TURN: Metric = {
  id: 'half-turn',
  says: 'One turn of a face, by any amount, is one move. A run of turns of the same face counts as one.',
};
const BLOCK_TURN: Metric = {
  id: 'block-turn',
  says: 'One block of neighbouring layers turned together, by any amount, is one move. A run of turns of the same block counts as one, and turning the whole puzzle counts as none.',
};

export interface PuzzleEntry {
  readonly id: string;
  readonly name: string;
  readonly family: 'cube';
  /** The track's rating. Every problem on the track carries it. */
  readonly rating: Rating;
  /** True if the WCA holds competitions in this puzzle. */
  readonly wca: boolean;
  readonly metric: Metric;
  /** How moves are written, in a sentence. */
  readonly notation: string;
  /** The kinds of problem this track can have. */
  readonly kinds: readonly TrackKind[];
  /** The honest label of the puzzle's solver (rule R8). */
  readonly solver: SolverLabel;
  /** Fetch what the app needs to show and turn the puzzle. */
  load(): Promise<PuzzleKit>;
}

const WCA_FACES = "Face turns as the WCA writes them: U D L R F B, with ' for counter-clockwise and 2 for a half turn.";
const WCA_CUBE =
  "WCA notation: faces U D L R F B, wide turns such as Rw and 3Rw, ' and 2. A single inner layer is written 2R, a block of inner layers 2-3Rw.";

/** The kinds every track can have. The other three are still 3x3-only. */
const EVERY_PUZZLE: readonly TrackKind[] = ['match', 'possible', 'cycle'];

const cube = (size: number, rating: Rating, solver: SolverLabel): PuzzleEntry => ({
  id: `${size}x${size}`,
  name: `${size}x${size} cube`,
  family: 'cube',
  rating,
  wca: true,
  metric: BLOCK_TURN,
  notation: size === 2 ? WCA_FACES : WCA_CUBE,
  kinds: EVERY_PUZZLE,
  solver,
  load: () => loadPuzzleKit(`${size}x${size}`),
});

/**
 * Every puzzle, in the order the site lists them. Ratings are those of the
 * Stage 3 plan, section 4.
 */
export const PUZZLE_REGISTRY: readonly PuzzleEntry[] = [
  cube(2, 'Easy', 'optimal'),
  {
    ...cube(3, 'Medium', 'near-optimal'),
    // The 3x3 track is turned by its faces only, and has all six kinds of problem.
    metric: HALF_TURN,
    notation: WCA_FACES,
    kinds: ['match', 'predict', 'possible', 'cycle', 'multi', 'chain'],
  },
  cube(4, 'Medium', 'reference'),
  cube(5, 'Medium', 'reference'),
  cube(6, 'Medium', 'reference'),
  cube(7, 'Medium', 'reference'),
];

export const PUZZLE_IDS: readonly string[] = PUZZLE_REGISTRY.map((entry) => entry.id);

/** The entry of a puzzle, or undefined if there is no such puzzle. */
export function puzzleEntry(id: unknown): PuzzleEntry | undefined {
  return PUZZLE_REGISTRY.find((entry) => entry.id === id);
}
