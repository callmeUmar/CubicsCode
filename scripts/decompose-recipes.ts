/**
 * The recipes for the Decompose batch (problems 26 to 33). Each problem is built
 * backwards:
 *
 *  1. Y is a state that satisfies the goal: a seeded random cube with the goal's
 *     pieces held solved, so that everything else looks scrambled.
 *  2. M is the intended solution.
 *  3. The start is Y with M undone.
 *
 * `scripts/decompose-problems.ts` runs these recipes, searches for anything
 * shorter than M, and prints what goes into the problem files. A test rebuilds
 * every start from its recipe and compares it with the stored one.
 *
 * Dev-only: nothing here is part of the app.
 */
import {
  CROSS,
  FIRST_LAYER,
  FIRST_TWO_LAYERS,
  combineMasks,
  cornerIndex,
  edgeIndex,
  faceMask,
  fromCubies,
  piecesMask,
  randomCubiesHolding,
  type CubieState,
} from '../src/cube3x3';
import { applyMoves, invert, randomScramble, solvedState, type CubeState, type Face, type Mask } from '../src/engine';

export interface Recipe {
  readonly id: string;
  /** Y: a random cube with these pieces held solved... */
  readonly ySeed: number;
  readonly yHeld: readonly string[];
  /** ...and, where the goal needs it, adjusted afterwards. */
  readonly yThen?: 'lift the cross to the top' | 'turn the top edges yellow side up' | 'turn the whole top yellow side up';
  /** M: a sequence written out, or a seeded scramble (see randomScramble). */
  readonly m: string | { readonly length: number; readonly seed: number; readonly faces?: readonly Face[] };
  /** For a seeded M: the seed is the first one, counting from 1, whose start needs exactly this many moves. */
  readonly targetOptimum?: number;
  /** The goal: the solved cube, or these moves applied to it. */
  readonly goalMoves?: string;
  readonly mask: Mask;
  /** What the start is promised to have solved already. */
  readonly promises: readonly { readonly what: string; readonly mask: Mask }[];
}

const TOP_EDGES = ['UR', 'UF', 'UL', 'UB'];
const TOP_CORNERS = ['URF', 'UFL', 'ULB', 'UBR'];

/** The moves that lift the four bottom edges to the top, white side up: the "daisy". */
export const DAISY = 'F2 R2 B2 L2';

const BLOCK_2X2X2 = ['DBL', 'DL', 'DB', 'BL'];
const BLOCK_2X2X3 = [...BLOCK_2X2X2, 'DLF', 'DF', 'FL'];

export const RECIPES: readonly Recipe[] = [
  {
    id: 'daisy',
    ySeed: 26,
    yHeld: CROSS,
    yThen: 'lift the cross to the top',
    m: { length: 6, seed: 9 },
    targetOptimum: 5,
    goalMoves: DAISY,
    mask: faceMask('U', ['edges']),
    promises: [],
  },
  {
    id: 'cross-plus-one-corner',
    ySeed: 27,
    yHeld: [...CROSS, 'DFR'],
    m: "U' R U R'",
    mask: piecesMask([...CROSS, 'DFR']),
    promises: [{ what: 'the white cross', mask: piecesMask(CROSS) }],
  },
  {
    id: 'block-2x2x2',
    ySeed: 28,
    yHeld: BLOCK_2X2X2,
    m: { length: 7, seed: 3 },
    targetOptimum: 6,
    mask: piecesMask(BLOCK_2X2X2),
    promises: [],
  },
  {
    id: 'block-2x2x3',
    ySeed: 29,
    yHeld: BLOCK_2X2X3,
    // Only the three faces that do not touch the 2x2x2 block, so that undoing M leaves it built.
    m: { length: 9, seed: 3, faces: ['U', 'R', 'F'] },
    targetOptimum: 7,
    mask: piecesMask(BLOCK_2X2X3),
    promises: [{ what: 'the 2x2x2 block', mask: piecesMask(BLOCK_2X2X2) }],
  },
  {
    id: 'first-two-layers',
    ySeed: 30,
    yHeld: FIRST_TWO_LAYERS,
    m: "R U2 R' U' R U R'",
    mask: piecesMask(FIRST_TWO_LAYERS),
    promises: [
      {
        what: 'the rest of the first two layers',
        mask: piecesMask(FIRST_TWO_LAYERS.filter((piece) => piece !== 'DFR' && piece !== 'FR')),
      },
    ],
  },
  {
    id: 'middle-layer-edge-insertion',
    ySeed: 31,
    yHeld: FIRST_TWO_LAYERS,
    m: "R U' R' U' F' U F",
    mask: piecesMask(FIRST_TWO_LAYERS),
    promises: [
      { what: 'the first layer', mask: piecesMask(FIRST_LAYER) },
      { what: 'three of the four middle-layer edges', mask: piecesMask(['FL', 'BL', 'BR']) },
    ],
  },
  {
    id: 'yellow-cross',
    ySeed: 32,
    yHeld: FIRST_TWO_LAYERS,
    yThen: 'turn the top edges yellow side up',
    m: "F R U R' U' F'",
    mask: combineMasks(piecesMask(FIRST_TWO_LAYERS), faceMask('U', ['edges'])),
    promises: [{ what: 'the first two layers', mask: piecesMask(FIRST_TWO_LAYERS) }],
  },
  {
    id: 'yellow-face',
    ySeed: 33,
    yHeld: FIRST_TWO_LAYERS,
    yThen: 'turn the whole top yellow side up',
    m: "R U R' U R U2 R'",
    mask: combineMasks(piecesMask(FIRST_TWO_LAYERS), faceMask('U', ['edges', 'corners'])),
    promises: [
      { what: 'the first two layers', mask: piecesMask(FIRST_TWO_LAYERS) },
      { what: 'the yellow cross', mask: faceMask('U', ['edges']) },
    ],
  },
];

/** Turn the named top-layer pieces yellow side up where they sit. Twists and flips still add up, so the cube stays reachable. */
function unturned(cubies: CubieState, edges: boolean, corners: boolean): CubieState {
  const topEdges = new Set(TOP_EDGES.map(edgeIndex));
  const topCorners = new Set(TOP_CORNERS.map(cornerIndex));
  return {
    corners: cubies.corners.map((c, i) => (corners && topCorners.has(i) ? { ...c, twist: 0 as const } : c)),
    edges: cubies.edges.map((e, i) => (edges && topEdges.has(i) ? { ...e, flip: 0 as const } : e)),
  };
}

export const goalOf = (recipe: Recipe): CubeState => applyMoves(solvedState(), recipe.goalMoves ?? '');

/** Y: the state the intended solution ends on. */
export function buildY(recipe: Recipe): CubeState {
  const random = randomCubiesHolding(recipe.ySeed, recipe.yHeld);
  switch (recipe.yThen) {
    case undefined:
      return fromCubies(random);
    case 'lift the cross to the top':
      return applyMoves(fromCubies(random), DAISY);
    case 'turn the top edges yellow side up':
      return fromCubies(unturned(random, true, false));
    case 'turn the whole top yellow side up':
      return fromCubies(unturned(random, true, true));
  }
}

/** M written out, for a given seed if it is a seeded scramble. */
export function movesOf(recipe: Recipe, seed?: number): string {
  if (typeof recipe.m === 'string') return recipe.m;
  return randomScramble(recipe.m.length, seed ?? recipe.m.seed, recipe.m.faces);
}

/** The start: Y with M undone. */
export function buildStart(recipe: Recipe, seed?: number): CubeState {
  return applyMoves(buildY(recipe), invert(movesOf(recipe, seed)));
}
