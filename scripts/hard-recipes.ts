/**
 * How the six problems of the Hard batch (numbers 54 to 59) were made. Dev-only:
 * `npm run hard-problems` prints what these recipes give and checks the problem
 * files against them, and a test does the same.
 *
 * Everything here is built from a seed or from an earlier problem. No sequence
 * or state in this batch was typed from memory.
 */
import {
  CROSS,
  FIRST_LAYER,
  FIRST_TWO_LAYERS,
  combineMasks,
  faceMask,
  fromCubies,
  piecesMask,
  randomState,
  randomStateHolding,
  toCubies,
} from '../src/cube3x3';
import type { Solver } from '../src/cube3x3/solver';
import {
  applyMoves,
  findShortestSolution,
  formatMoves,
  fullMask,
  invert,
  randomScramble,
  simplify,
  solvedState,
  type CubeState,
  type Face,
  type Mask,
} from '../src/engine';

// --- 54: a full solve with a head start --------------------------------------

/** The white cross, and the front-right corner of the bottom layer with the edge above it. */
export const HEAD_START = { id: 'full-solve-head-start', seed: 54, held: [...CROSS, 'DFR', 'FR'] } as const;

/** A random cube with the head-start pieces left solved. */
export const headStartState = (): CubeState => randomStateHolding(HEAD_START.seed, HEAD_START.held);

// --- 55: a full solve of a random cube ----------------------------------------

export const RANDOM_CUBE = { id: 'full-solve-random', seed: 55 } as const;

/** A cube drawn evenly from every position that turning can reach. */
export const randomCubeState = (): CubeState => randomState(RANDOM_CUBE.seed);

// --- 56: right and top only ----------------------------------------------------

export const TWO_FACES = { id: 'right-and-top-only', seed: 56, length: 16, faces: ['R', 'U'] as readonly Face[] } as const;

/** A seeded scramble of R and U turns. With two faces and no face twice in a row, they alternate. */
export const twoFaceScramble = (): string => randomScramble(TWO_FACES.length, TWO_FACES.seed, TWO_FACES.faces);

/** The scramble played backwards. */
export const twoFaceReference = (): string => simplify(invert(twoFaceScramble()));

/** The shortest solution that turns only R and U, looking no deeper than `cap` moves; null if there is none that short. */
export function twoFaceSearch(cap: number): string | null {
  const found = findShortestSolution(applyMoves(solvedState(), twoFaceScramble()), solvedState(), undefined, cap, TWO_FACES.faces);
  return found ? formatMoves(found) : null;
}

// --- 57: exactly as many moves as it takes -------------------------------------

export const NO_SLACK = { id: 'six-moves-no-more', length: 6, optimum: 6 } as const;

/** The fewest moves that solve a scramble of the given seed, or null if it takes more than the scramble has. */
export function optimumOfScramble(seed: number): { scramble: string; solution: string } | null {
  const scramble = randomScramble(NO_SLACK.length, seed);
  const found = findShortestSolution(applyMoves(solvedState(), scramble), solvedState(), undefined, NO_SLACK.length);
  return found ? { scramble, solution: formatMoves(found) } : null;
}

/** The first seed, counting from 1, whose scramble cannot be undone in fewer moves than it has. */
export function noSlackSeed(): number {
  for (let seed = 1; seed <= 200; seed++) {
    const result = optimumOfScramble(seed);
    if (result && result.solution.split(' ').length === NO_SLACK.optimum) return seed;
  }
  throw new Error('no seed up to 200 gives a scramble with the wanted optimum');
}

// --- 58: twin cubes ------------------------------------------------------------

/** The one sequence behind both cubes is the reference of this pattern problem. */
export const TWINS = { id: 'twin-cubes', patternProblem: 'cross-on-every-face' } as const;

// --- 59: the whole method in five stages ---------------------------------------

export const FIVE_STAGES = {
  id: 'five-stages',
  /** The start: a random cube. */
  seed: 59,
  /** The cross is found by search, looking no deeper than this. */
  crossCap: 7,
  /** Later stages are solved by cubejs towards a random cube that has that stage done, made from these seeds. */
  targetSeeds: { layer: 1, twoLayers: 1, yellowFace: 1 },
} as const;

export interface StageRecipe {
  readonly title: string;
  /** The stickers that count; undefined means every sticker. */
  readonly mask: Mask | undefined;
}

/** The five stages of the beginner's method. Each one counts everything the stage before counted. */
export const STAGES: readonly StageRecipe[] = [
  { title: 'The white cross', mask: piecesMask(CROSS) },
  { title: 'The bottom layer', mask: piecesMask(FIRST_LAYER) },
  { title: 'The bottom two layers', mask: piecesMask(FIRST_TWO_LAYERS) },
  { title: 'The yellow face', mask: combineMasks(piecesMask(FIRST_TWO_LAYERS), faceMask('U', ['edges', 'corners'])) },
  { title: 'The whole cube', mask: undefined },
];

export const fiveStagesStart = (): CubeState => randomState(FIVE_STAGES.seed);

/** A random cube with the bottom two layers solved and every piece of the top layer showing yellow on top. */
export function yellowFaceState(seed: number): CubeState {
  const { corners, edges } = toCubies(randomStateHolding(seed, FIRST_TWO_LAYERS));
  // The top layer's four corners and four edges come first in the piece lists. Turning each
  // of them yellow side up changes no rule about what turning can reach.
  return fromCubies({
    corners: corners.map((corner, i) => (i < 4 ? { ...corner, twist: 0 } : corner)),
    edges: edges.map((edge, i) => (i < 4 ? { ...edge, flip: 0 } : edge)),
  });
}

/** The cube each stage's reference ends on. The first is not fixed in advance: it is wherever the cross search ends. */
export function stageTargets(): readonly (CubeState | null)[] {
  const { layer, twoLayers, yellowFace } = FIVE_STAGES.targetSeeds;
  return [
    null,
    randomStateHolding(layer, FIRST_LAYER),
    randomStateHolding(twoLayers, FIRST_TWO_LAYERS),
    yellowFaceState(yellowFace),
    solvedState(),
  ];
}

/** The shortest way to the cross from the start, by search. */
export function crossReference(): string {
  const found = findShortestSolution(fiveStagesStart(), solvedState(), STAGES[0].mask ?? fullMask(), FIVE_STAGES.crossCap);
  if (!found) throw new Error(`no cross within ${FIVE_STAGES.crossCap} moves`);
  return formatMoves(found);
}

/** The five stage references: the cross by search, the rest by the solver from one target to the next. */
export async function stageReferences(solver: Solver): Promise<string[]> {
  const references = [crossReference()];
  let cube = applyMoves(fiveStagesStart(), references[0]);
  for (const target of stageTargets().slice(1)) {
    references.push(await solver.solveBetween(cube, target!));
    cube = target!;
  }
  return references;
}
