/**
 * Permutations: rearrangements of the numbers 0 to n-1.
 *
 * A permutation is stored as the list of where each number goes: `p[i]` is
 * where `i` is sent. The group tools use them for moves written as shuffles of
 * poses (or of sticker places).
 */

export type Permutation = Uint16Array;

/** The permutation that leaves everything where it is. */
export function identityPermutation(size: number): Permutation {
  return Uint16Array.from({ length: size }, (_, i) => i);
}

/** `first`, then `second`. */
export function composePermutations(first: Permutation, second: Permutation): Permutation {
  const out = new Uint16Array(first.length);
  for (let i = 0; i < first.length; i++) out[i] = second[first[i]];
  return out;
}

export function invertPermutation(p: Permutation): Permutation {
  const out = new Uint16Array(p.length);
  for (let i = 0; i < p.length; i++) out[p[i]] = i;
  return out;
}

export function isIdentityPermutation(p: Permutation): boolean {
  for (let i = 0; i < p.length; i++) if (p[i] !== i) return false;
  return true;
}

/** True if the list sends every number from 0 to n-1 to a different number in that range. */
export function isPermutation(p: ArrayLike<number>): boolean {
  const seen = new Uint8Array(p.length);
  for (let i = 0; i < p.length; i++) {
    const to = p[i];
    if (!Number.isInteger(to) || to < 0 || to >= p.length || seen[to]) return false;
    seen[to] = 1;
  }
  return true;
}

/** 0 if the permutation can be made with an even number of swaps of two, 1 if it takes an odd number. */
export function permutationSign(p: ArrayLike<number>): 0 | 1 {
  const seen = new Uint8Array(p.length);
  let swaps = 0;
  for (let start = 0; start < p.length; start++) {
    // A loop of n numbers takes n - 1 swaps.
    for (let i = start; !seen[i]; i = p[i]) {
      seen[i] = 1;
      if (i !== start) swaps++;
    }
  }
  return (swaps % 2) as 0 | 1;
}
