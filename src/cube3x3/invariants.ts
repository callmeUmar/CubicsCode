/**
 * Which positions can a real cube reach?
 *
 * Taking a cube apart and putting it back together at random gives a cube that
 * can be solved only one time in twelve. Three quantities never change however
 * the faces are turned, and a position is reachable from solved exactly when
 * all three have the value they have on a solved cube:
 *
 *  - corner twist: the twists of the eight corners add up to a multiple of 3
 *    (so a single corner cannot be twisted by itself);
 *  - edge flip: an even number of edges is flipped (so a single edge cannot be
 *    flipped by itself);
 *  - permutation parity: the corners and the edges have been shuffled "equally
 *    oddly". Any shuffle can be made from swaps of two pieces; the number of
 *    swaps needed is always even or always odd for a given shuffle, and it has
 *    to be the same kind for corners and for edges (so two edges, or two
 *    corners, cannot be swapped by themselves).
 */
import type { CubeState } from '../engine';
import { readCubies, type CubieState } from './cubies';

export type Invariant = 'corner-twist' | 'edge-flip' | 'permutation-parity';

export const INVARIANTS: readonly Invariant[] = ['corner-twist', 'edge-flip', 'permutation-parity'];

/** What each invariant requires, in plain words. */
export const INVARIANT_RULE: Record<Invariant, string> = {
  'corner-twist': 'the twists of the eight corners must add up to a multiple of three',
  'edge-flip': 'the number of flipped edges must be even',
  'permutation-parity':
    'the corners and the edges must both have been swapped an even number of times, or both an odd number',
};

export interface InvariantReport {
  /** True if every invariant holds, which is exactly when the position can be reached by turning faces. */
  readonly reachable: boolean;
  /** The invariants that do not hold. Empty when reachable. */
  readonly failed: readonly Invariant[];
  /** The corner twists added up, modulo 3. Zero on a reachable cube. */
  readonly cornerTwistSum: number;
  /** The number of flipped edges, modulo 2. Zero on a reachable cube. */
  readonly edgeFlipSum: number;
  /** 0 if the corners are an even permutation, 1 if odd. Must equal edgeParity. */
  readonly cornerParity: number;
  readonly edgeParity: number;
}

/** 0 if the permutation can be made with an even number of swaps, 1 if it needs an odd number. */
export function permutationParity(permutation: readonly number[]): number {
  const seen = permutation.map(() => false);
  let swaps = 0;
  for (let start = 0; start < permutation.length; start++) {
    // A cycle of n pieces takes n - 1 swaps.
    for (let i = start; !seen[i]; i = permutation[i]) {
      seen[i] = true;
      if (i !== start) swaps++;
    }
  }
  return swaps % 2;
}

export function checkInvariants(cubies: CubieState): InvariantReport {
  const cornerTwistSum = cubies.corners.reduce((sum, c) => sum + c.twist, 0) % 3;
  const edgeFlipSum = cubies.edges.reduce((sum, e) => sum + e.flip, 0) % 2;
  const cornerParity = permutationParity(cubies.corners.map((c) => c.piece));
  const edgeParity = permutationParity(cubies.edges.map((e) => e.piece));

  const failed: Invariant[] = [];
  if (cornerTwistSum !== 0) failed.push('corner-twist');
  if (edgeFlipSum !== 0) failed.push('edge-flip');
  if (cornerParity !== edgeParity) failed.push('permutation-parity');
  return { reachable: failed.length === 0, failed, cornerTwistSum, edgeFlipSum, cornerParity, edgeParity };
}

export type Reachability =
  /** The stickers do not even describe a physical cube. */
  | { readonly physical: false; readonly reachable: false; readonly problems: readonly string[] }
  | ({ readonly physical: true } & InvariantReport);

/**
 * The full answer for a sticker state: is it a physical cube at all, and if
 * so, can it be reached by turning faces?
 */
export function checkReachable(state: CubeState): Reachability {
  const reading = readCubies(state);
  if (!reading.ok) return { physical: false, reachable: false, problems: reading.problems };
  return { physical: true, ...checkInvariants(reading.cubies) };
}

/**
 * Why a state is not acceptable as a real, reachable cube. Each entry is
 * written to follow the name of the thing ("the start", "the goal"), as in
 * "the start cannot be reached by ...". Empty when the state is fine.
 */
export function reachabilityProblems(state: CubeState): string[] {
  const result = checkReachable(state);
  if (!result.physical) return result.problems.map((problem) => `is not a physical cube: ${problem}`);
  return result.failed.map((invariant) => `cannot be reached by turning a real cube: ${INVARIANT_RULE[invariant]}`);
}
