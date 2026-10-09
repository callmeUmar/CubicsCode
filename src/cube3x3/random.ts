/**
 * Seeded random cube states. The same seed always gives the same state, so a
 * problem built from one is the same for every user.
 *
 * States are built piece by piece, not by scrambling, which is what makes them
 * uniformly random: every reachable position is equally likely (up to the
 * 32-bit resolution of the random number generator).
 */
import { seededRandom, type CubeState } from '../engine';
import {
  CORNER_NAMES,
  EDGE_NAMES,
  cornerIndex,
  edgeIndex,
  fromCubies,
  type CornerCubie,
  type CubieState,
  type EdgeCubie,
  type Flip,
  type Twist,
} from './cubies';
import { permutationParity } from './invariants';

type Random = () => number;

const below = (random: Random, n: number) => Math.floor(random() * n);

/** A uniformly random arrangement of `items` (Fisher-Yates shuffle). */
function shuffled<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = below(random, i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Random values (each from 0 to modulus - 1) that add up to a multiple of
 * `modulus`: all but the last are free, and the last is whatever makes the sum
 * come out right. This is how the twist and flip rules are kept.
 */
function balanced(count: number, modulus: number, random: Random): number[] {
  if (count === 0) return [];
  const values = Array.from({ length: count - 1 }, () => below(random, modulus));
  const sum = values.reduce((total, v) => total + v, 0);
  return [...values, (modulus - (sum % modulus)) % modulus];
}

/**
 * A random reachable state in which the named pieces stay solved (in place and
 * the right way round) and everything else is random.
 *
 * The free pieces are shuffled among the free positions and turned at random.
 * The three rules a real cube obeys are then restored using free pieces only:
 * the last free corner's twist and the last free edge's flip are set so the
 * sums come out right, and if corners and edges were shuffled with different
 * parity, two free edges (or, failing that, two free corners) are swapped.
 */
export function randomCubiesHolding(seed: number, held: readonly string[] = []): CubieState {
  const random = seededRandom(seed);
  const heldCorners = new Set(held.filter((name) => name.length === 3).map(cornerIndex));
  const heldEdges = new Set(held.filter((name) => name.length !== 3).map(edgeIndex));

  const freeCorners = CORNER_NAMES.map((_, i) => i).filter((i) => !heldCorners.has(i));
  const freeEdges = EDGE_NAMES.map((_, i) => i).filter((i) => !heldEdges.has(i));

  const cornerPieces = shuffled(freeCorners, random);
  const edgePieces = shuffled(freeEdges, random);
  const twists = balanced(freeCorners.length, 3, random);
  const flips = balanced(freeEdges.length, 2, random);

  const cornerAt = CORNER_NAMES.map((_, i) => i);
  const edgeAt = EDGE_NAMES.map((_, i) => i);
  freeCorners.forEach((position, k) => (cornerAt[position] = cornerPieces[k]));
  freeEdges.forEach((position, k) => (edgeAt[position] = edgePieces[k]));

  // Corners and edges must be shuffled with the same parity. A swap of two pieces changes it.
  if (permutationParity(cornerAt) !== permutationParity(edgeAt)) {
    const [positions, at] = freeEdges.length >= 2 ? [freeEdges, edgeAt] : [freeCorners, cornerAt];
    [at[positions[0]], at[positions[1]]] = [at[positions[1]], at[positions[0]]];
  }

  const corners: CornerCubie[] = cornerAt.map((piece) => ({ piece, twist: 0 }));
  const edges: EdgeCubie[] = edgeAt.map((piece) => ({ piece, flip: 0 }));
  freeCorners.forEach((position, k) => (corners[position] = { piece: cornerAt[position], twist: twists[k] as Twist }));
  freeEdges.forEach((position, k) => (edges[position] = { piece: edgeAt[position], flip: flips[k] as Flip }));
  return { corners, edges };
}

/** A uniformly random reachable state: any position a real cube can be turned into, all equally likely. */
export function randomState(seed: number): CubeState {
  return fromCubies(randomCubiesHolding(seed));
}

/**
 * A random reachable state with the named pieces solved, for example
 * `randomStateHolding(7, ['DF', 'DR', 'DB', 'DL'])` for a random cube whose
 * bottom cross is already done. Pieces are named by their faces, in any order.
 */
export function randomStateHolding(seed: number, held: readonly string[]): CubeState {
  return fromCubies(randomCubiesHolding(seed, held));
}
