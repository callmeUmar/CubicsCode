/**
 * The cubes: 2x2 to 7x7.
 *
 * A cube is described by one number, its size. Everything else (its pieces,
 * orbits, moves and sticker order) is worked out from that by the cube shape
 * and the shared model.
 */
import { buildFrame, type PuzzleFrame } from '../frame';
import { buildPuzzle, type Puzzle } from '../model';
import { cubeGeometry } from '../shapes/cube';

export interface CubeDescription {
  readonly id: string;
  readonly name: string;
  readonly shape: 'cube';
  /** Layers along each edge. */
  readonly size: number;
}

export const CUBE_SIZES = [2, 3, 4, 5, 6, 7] as const;

export function cubeDescription(size: number): CubeDescription {
  return { id: `${size}x${size}`, name: `${size}x${size} cube`, shape: 'cube', size };
}

export const CUBE_DESCRIPTIONS: readonly CubeDescription[] = CUBE_SIZES.map(cubeDescription);

/**
 * How deep the generic shortest-solution search (solvers/search.ts) can go on
 * each cube: the largest number of moves for which trying every sequence takes
 * under about ten seconds. A solution of n moves is proven shortest by trying
 * every sequence of n - 1 moves, so the longest solution that can be proven is
 * one more than the number here.
 *
 * Set from measured timings (a script on an Apple M2, 2026-10-10; seconds to
 * try every sequence up to that depth from a state further away than that; for
 * the 2x2, from one of its farthest states):
 *
 *   size   every block move        up to how the cube is held
 *   2x2    7: 4.2 s  (8: 57 s)     10: 4.5 s  (no 2x2 state is further than 11)
 *   3x3    5: 5.2 s  (6: 186 s)    6: 7.7 s  (7: 161 s)
 *   4x4    4: 2.0 s  (5: 128 s)    4: 0.4 s  (5: 16 s)
 *   5x5    3: 0.2 s  (4: 17 s)     4: 4.4 s
 *   6x6    3: 0.7 s                3: 0.3 s
 *   7x7    3: 2.5 s                3: 1.1 s
 *
 * "Up to how the cube is held" is for goals such as the solved rule, which do
 * not care which way round the cube is; see blockMovesUpToRotation. Tests run
 * these searches several times slower than a script does.
 */
export const CUBE_SEARCH_DEPTH: Readonly<Record<number, { readonly everyBlockMove: number; readonly upToRotation: number }>> = {
  2: { everyBlockMove: 7, upToRotation: 10 },
  3: { everyBlockMove: 5, upToRotation: 6 },
  4: { everyBlockMove: 4, upToRotation: 4 },
  5: { everyBlockMove: 3, upToRotation: 4 },
  6: { everyBlockMove: 3, upToRotation: 3 },
  7: { everyBlockMove: 3, upToRotation: 3 },
};

const frames = new Map<number, PuzzleFrame>();

/**
 * The frame of the cube of a given size: its layers and sticker places, without
 * its pieces. Built once and then reused. The 3x3 engine uses only this.
 */
export function cubeFrame(size: number): PuzzleFrame {
  let frame = frames.get(size);
  if (!frame) {
    const description = cubeDescription(size);
    frame = buildFrame(description.id, description.name, cubeGeometry(description.size));
    frames.set(size, frame);
  }
  return frame;
}

const built = new Map<number, Puzzle>();

/** The cube of a given size. Built once and then reused. */
export function cubePuzzle(size: number): Puzzle {
  let puzzle = built.get(size);
  if (!puzzle) {
    const description = cubeDescription(size);
    puzzle = buildPuzzle(description.id, description.name, cubeGeometry(description.size), cubeFrame(size));
    built.set(size, puzzle);
  }
  return puzzle;
}
