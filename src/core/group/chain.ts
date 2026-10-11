/**
 * How many rearrangements can be made by combining some given ones, and is a
 * particular rearrangement one of them?
 *
 * This is the Schreier-Sims method, in Knuth's incremental form. It answers
 * both questions exactly without ever listing the rearrangements, which is the
 * only way to do it for a puzzle: a 7x7 has more states than there are atoms
 * in the universe, squared.
 *
 * The idea. Work on the numbers one at a time, from the last down to the
 * first. For number k, keep one sample rearrangement for each place k can be
 * sent to by rearrangements that leave every later number alone. Then any
 * rearrangement of the group is one sample for the last number, followed by
 * one for the number before, and so on down, in exactly one way. So the size
 * of the group is the count of samples for each number, multiplied together,
 * and a rearrangement belongs to the group exactly when it can be undone one
 * sample at a time.
 *
 * It is exact and uses no randomness. It is also slow for big puzzles (seconds
 * for a 7x7), so it is meant for tests and scripts, never for the page.
 */
import { composePermutations, identityPermutation, invertPermutation, type Permutation } from './permutation';

export interface StabilizerChain {
  /** How many numbers the rearrangements act on. */
  readonly degree: number;
  /** The exact number of rearrangements that can be made. */
  order(): bigint;
  /** True if `p` can be made by combining the generators. */
  contains(p: Permutation): boolean;
  /** One of the rearrangements, every one equally likely. */
  random(random: () => number): Permutation;
}

/** The chain for everything that can be made by combining `generators`, which all act on `degree` numbers. */
export function buildChain(generators: readonly Permutation[], degree: number): StabilizerChain {
  for (const generator of generators) {
    if (generator.length !== degree) throw new Error(`A generator acts on ${generator.length} numbers, not ${degree}.`);
  }
  const start = identityPermutation(degree);
  /** sample[k][j]: a rearrangement of the group that leaves every number above k alone and sends k to j. */
  const sample: (Permutation | undefined)[][] = [];
  const undo: (Permutation | undefined)[][] = [];
  /** level[k]: rearrangements known to leave every number above k alone, from which the samples for k grow. */
  const level: Permutation[][] = [];
  for (let k = 0; k < degree; k++) {
    sample.push([]);
    undo.push([]);
    level.push([]);
    sample[k][k] = start;
    undo[k][k] = start;
  }

  /** Undo `p` one sample at a time. True if that works all the way down. */
  const strips = (p: Permutation): boolean => {
    for (let k = degree - 1; k >= 0; k--) {
      const j = p[k];
      if (j === k) continue;
      const back = undo[k][j];
      if (!back) return false;
      p = composePermutations(p, back);
    }
    return true;
  };

  // A work list instead of recursion, so that a long chain cannot overflow the call stack.
  type Job = { readonly kind: 'grow' | 'place'; readonly k: number; readonly p: Permutation };
  const work: Job[] = [];
  const run = () => {
    while (work.length > 0) {
      const { kind, k, p } = work.pop()!;
      if (kind === 'grow') {
        // A new rearrangement for level k: every sample of k, followed by it, may reach a new place.
        level[k].push(p);
        for (let j = 0; j < degree; j++) {
          const s = sample[k][j];
          if (s) work.push({ kind: 'place', k, p: composePermutations(s, p) });
        }
      } else {
        const j = p[k];
        const known = undo[k][j];
        if (!known) {
          // A new place for k. From it, every rearrangement of this level may reach further places.
          sample[k][j] = p;
          undo[k][j] = invertPermutation(p);
          for (const g of level[k]) work.push({ kind: 'place', k, p: composePermutations(p, g) });
        } else {
          // A known place. What is left after undoing the sample leaves k alone too: it belongs to the level below.
          const rest = composePermutations(p, known);
          if (k > 0 && !strips(rest)) work.push({ kind: 'grow', k: k - 1, p: rest });
        }
      }
    }
  };
  for (const generator of generators) {
    work.push({ kind: 'grow', k: degree - 1, p: Uint16Array.from(generator) });
    run();
  }

  const samples = sample.map((row) => row.filter((s): s is Permutation => s !== undefined));
  return {
    degree,
    order: () => samples.reduce((size, row) => size * BigInt(row.length), 1n),
    contains: (p) => p.length === degree && strips(p),
    random: (random) => {
      // Every rearrangement is, in exactly one way, a sample for number 0, then one for number 1, and so on up.
      // (That is the order `strips` undoes them in, last first.) So independent picks give each one equally often.
      let out = start;
      for (let k = 0; k < degree; k++) {
        const row = samples[k];
        if (row.length > 1) out = composePermutations(out, row[Math.floor(random() * row.length)]);
      }
      return out;
    },
  };
}
