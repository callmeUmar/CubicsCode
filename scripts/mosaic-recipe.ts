/**
 * How problem 60, the Mosaic, was made. Dev-only: `npm run mosaic-problem`
 * prints what this recipe gives and checks the problem file against it, and a
 * test does the same.
 *
 * The picture is six rows of six stickers, made by the front faces of four
 * cubes in a 2 by 2 grid. A centre sticker never moves, so the four front
 * centres stay green: the picture is drawn around them.
 *
 * Reference for each cube, in this order:
 *
 *  1. Our own search, counting only the front face, up to the proof limit. A
 *     solution found this way is the shortest there is.
 *  2. Only if the search finds nothing: the solver. It can only solve whole
 *     cubes, so the face is filled out to a whole cube in several seeded ways,
 *     each is solved, and the shortest is kept. That one is best known, not proven.
 */
import { cubeShowingFace } from '../src/cube3x3';
import type { Solver } from '../src/cube3x3/solver';
import {
  STICKERS,
  countMoves,
  findShortestSolution,
  formatMoves,
  solvedState,
  type CubeState,
  type Face,
  type Mask,
} from '../src/engine';

export const MOSAIC = {
  id: 'mosaic-smiley',
  /** `#` is the figure, `.` the background. Read as the picture is seen. */
  picture: ['......', '.#..#.', '......', '#....#', '.####.', '......'],
  /** The figure is the colour of the front face, whose centres cannot move. */
  figure: 'F' as Face,
  /** The background is the colour of the top face. */
  background: 'U' as Face,
  /** How many cubes sit side by side. */
  columns: 2,
  /** The whole cube that stands for cube n's goal is built with seed `goalSeed + n`. Only its front face counts. */
  goalSeed: 60,
  /** The search looks no deeper than this: the longest reference validation can prove shortest. */
  proofLimit: 7,
  /** If the solver is needed: the seeds of the whole cubes it is asked to solve. */
  completionSeeds: Array.from({ length: 20 }, (_, i) => i + 1),
} as const;

/** The front face only. */
export const FRONT_ONLY: Mask = STICKERS.map((sticker) => sticker.face === 'F');

/** What each cube's front face has to show: three rows of three face letters, for the four cubes in reading order. */
export function cubeFaces(): string[][] {
  const letter = (mark: string) => (mark === '#' ? MOSAIC.figure : MOSAIC.background);
  const faces: string[][] = [];
  for (let top = 0; top < MOSAIC.picture.length; top += 3) {
    for (let left = 0; left < MOSAIC.picture[0].length; left += 3) {
      faces.push([0, 1, 2].map((row) => [...MOSAIC.picture[top + row].slice(left, left + 3)].map(letter).join('')));
    }
  }
  return faces;
}

/** A whole, reachable cube whose front face is cube n's part of the picture. */
export function goalState(cube: number, seed: number = MOSAIC.goalSeed + cube): CubeState {
  return cubeShowingFace('F', cubeFaces()[cube], seed);
}

/** The shortest way from a solved cube to cube n's front face, looking no deeper than `cap`; null if there is none that short. */
export function searchReference(cube: number, cap: number = MOSAIC.proofLimit): string | null {
  const found = findShortestSolution(solvedState(), goalState(cube), FRONT_ONLY, cap);
  return found ? formatMoves(found) : null;
}

/**
 * The solver's way, for a cube the search cannot do: every seeded whole cube
 * that shows the face is solved, and the shortest way there is kept (the first
 * of them, if several are as short).
 */
export async function solverReference(cube: number, solver: Solver, seeds: readonly number[] = MOSAIC.completionSeeds) {
  let best: { reference: string; seed: number } | null = null;
  for (const seed of seeds) {
    const reference = await solver.solveBetween(solvedState(), goalState(cube, seed));
    if (!best || countMoves(reference) < countMoves(best.reference)) best = { reference, seed };
  }
  if (!best) throw new Error('no completion seeds were given');
  return { ...best, tried: seeds.length };
}

export interface CubeReference {
  readonly method: 'search' | 'solver';
  readonly reference: string;
  /** True when the search found it, so nothing shorter exists. */
  readonly proven: boolean;
  /** How many whole cubes the solver was asked to solve; 0 when the search was enough. */
  readonly completionsTried: number;
}

/** The reference for one cube: the search first, the solver only if the search finds nothing. */
export async function referenceFor(cube: number, getSolver: () => Promise<Solver>): Promise<CubeReference> {
  const searched = searchReference(cube);
  if (searched !== null) return { method: 'search', reference: searched, proven: true, completionsTried: 0 };
  const { reference, tried } = await solverReference(cube, await getSolver());
  return { method: 'solver', reference, proven: false, completionsTried: tried };
}
