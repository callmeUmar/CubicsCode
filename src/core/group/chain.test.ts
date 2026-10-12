import { describe, expect, it } from 'vitest';
import {
  buildChain,
  composePermutations,
  identityPermutation,
  invertPermutation,
  isIdentityPermutation,
  isPermutation,
  permutationSign,
  seededRandom,
  type Permutation,
} from '..';

const perm = (...images: number[]): Permutation => Uint16Array.from(images);
const factorial = (n: number): bigint => (n <= 1 ? 1n : BigInt(n) * factorial(n - 1));
/** The loop 0 -> 1 -> 2 -> ... -> n-1 -> 0. */
const loop = (n: number) => perm(...Array.from({ length: n }, (_, i) => (i + 1) % n));
/** The swap of 0 and 1 among n numbers. */
const swap01 = (n: number) => perm(1, 0, ...Array.from({ length: n - 2 }, (_, i) => i + 2));

describe('permutations', () => {
  it('compose in the order given, and an inverse undoes', () => {
    const a = perm(1, 2, 0, 3);
    const b = perm(0, 1, 3, 2);
    // a sends 0 to 1; b leaves 1. a sends 1 to 2; b sends 2 to 3.
    expect([...composePermutations(a, b)]).toEqual([1, 3, 0, 2]);
    expect([...composePermutations(b, a)]).toEqual([1, 2, 3, 0]);
    expect(isIdentityPermutation(composePermutations(a, invertPermutation(a)))).toBe(true);
    expect(isIdentityPermutation(composePermutations(invertPermutation(a), a))).toBe(true);
    expect(isIdentityPermutation(identityPermutation(5))).toBe(true);
    expect(isIdentityPermutation(a)).toBe(false);
  });

  it('are told from lists that are not rearrangements', () => {
    expect(isPermutation([2, 0, 1])).toBe(true);
    expect(isPermutation([0, 0, 1])).toBe(false);
    expect(isPermutation([0, 3, 1])).toBe(false);
    expect(isPermutation([0, 1.5, 2])).toBe(false);
  });

  it('have a sign: a swap is odd, a loop of three is even, a loop of four is odd', () => {
    expect(permutationSign(identityPermutation(6))).toBe(0);
    expect(permutationSign(swap01(6))).toBe(1);
    expect(permutationSign(loop(3))).toBe(0);
    expect(permutationSign(loop(4))).toBe(1);
    // Signs add up when rearrangements are done one after the other.
    const a = perm(3, 0, 2, 4, 1);
    const b = perm(1, 0, 4, 3, 2);
    expect(permutationSign(composePermutations(a, b))).toBe((permutationSign(a) + permutationSign(b)) % 2);
  });
});

describe('buildChain (Schreier-Sims)', () => {
  it('nothing to combine gives one rearrangement: leaving everything alone', () => {
    const chain = buildChain([], 5);
    expect(chain.order()).toBe(1n);
    expect(chain.contains(identityPermutation(5))).toBe(true);
    expect(chain.contains(swap01(5))).toBe(false);
  });

  it('one loop of n gives n rearrangements', () => {
    for (const n of [2, 3, 7, 12]) expect(buildChain([loop(n)], n).order()).toBe(BigInt(n));
  });

  it('a swap and a loop of everything give every rearrangement: n factorial', () => {
    for (const n of [2, 3, 4, 5, 6, 7, 8]) expect(buildChain([swap01(n), loop(n)], n).order()).toBe(factorial(n));
  });

  it('loops of three give only the even rearrangements: half of n factorial', () => {
    for (const n of [3, 4, 5, 6, 7]) {
      const threes = Array.from({ length: n - 2 }, (_, i) => {
        const p = Array.from({ length: n }, (_, k) => k);
        [p[i], p[i + 1], p[i + 2]] = [i + 1, i + 2, i];
        return perm(...p);
      });
      const chain = buildChain(threes, n);
      expect(chain.order()).toBe(factorial(n) / 2n);
      expect(chain.contains(swap01(n))).toBe(false);
      expect(chain.contains(threes[0])).toBe(true);
    }
  });

  it('separate parts multiply', () => {
    // A swap of 0 and 1, and separately every rearrangement of 2, 3, 4.
    const chain = buildChain([perm(1, 0, 2, 3, 4), perm(0, 1, 3, 2, 4), perm(0, 1, 3, 4, 2)], 5);
    expect(chain.order()).toBe(2n * 6n);
    expect(chain.contains(perm(1, 0, 4, 3, 2))).toBe(true);
    expect(chain.contains(perm(2, 1, 0, 3, 4))).toBe(false);
  });

  it('agrees with listing the rearrangements one by one, on a small odd group', () => {
    // Two overlapping loops, chosen without regard to what they generate.
    const generators = [perm(1, 2, 3, 0, 4, 5), perm(0, 1, 2, 4, 5, 3)];
    const seen = new Map<string, Permutation>([[identityPermutation(6).join(), identityPermutation(6)]]);
    const queue = [...seen.values()];
    while (queue.length > 0) {
      const p = queue.pop()!;
      for (const g of generators) {
        const next = composePermutations(p, g);
        if (!seen.has(next.join())) {
          seen.set(next.join(), next);
          queue.push(next);
        }
      }
    }
    const chain = buildChain(generators, 6);
    expect(chain.order()).toBe(BigInt(seen.size));
    for (const p of seen.values()) expect(chain.contains(p)).toBe(true);
    // And everything else is refused: try every rearrangement of six numbers.
    let inside = 0;
    const all = (prefix: number[]): void => {
      if (prefix.length === 6) {
        const p = perm(...prefix);
        expect(chain.contains(p)).toBe(seen.has(p.join()));
        if (seen.has(p.join())) inside++;
        return;
      }
      for (let v = 0; v < 6; v++) if (!prefix.includes(v)) all([...prefix, v]);
    };
    all([]);
    expect(inside).toBe(seen.size);
  });

  it('refuses a rearrangement of the wrong size, and generators of the wrong size', () => {
    const chain = buildChain([loop(4)], 4);
    expect(chain.contains(loop(5))).toBe(false);
    expect(() => buildChain([loop(4)], 5)).toThrow(/acts on 4 numbers, not 5/);
  });

  it('draws random rearrangements from the group, every one equally often', () => {
    const generators = [swap01(4), loop(4)];
    const chain = buildChain(generators, 4);
    const random = seededRandom(2026);
    const counts = new Map<string, number>();
    const draws = 24_000;
    for (let i = 0; i < draws; i++) {
      const p = chain.random(random);
      expect(chain.contains(p)).toBe(true);
      counts.set(p.join(), (counts.get(p.join()) ?? 0) + 1);
    }
    expect(counts.size).toBe(24);
    // About 1,000 each; a fair draw stays well inside these limits.
    for (const count of counts.values()) {
      expect(count).toBeGreaterThan(850);
      expect(count).toBeLessThan(1150);
    }
  });

  it('draws equally often from a group where the order of the samples matters', () => {
    // The even rearrangements of five numbers: 60 of them.
    const chain = buildChain([perm(1, 2, 0, 3, 4), perm(0, 1, 3, 4, 2)], 5);
    expect(chain.order()).toBe(60n);
    const random = seededRandom(7);
    const counts = new Map<string, number>();
    for (let i = 0; i < 60_000; i++) {
      const key = chain.random(random).join();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(60);
    for (const count of counts.values()) {
      expect(count).toBeGreaterThan(850);
      expect(count).toBeLessThan(1150);
    }
  });
});
