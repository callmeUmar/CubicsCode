import { describe, expect, it } from 'vitest';
import { isSolved, solvedState, stateToString } from '../engine';
import {
  CORNER_NAMES,
  EDGE_NAMES,
  checkInvariants,
  checkReachable,
  cornerIndex,
  edgeIndex,
  randomCubiesHolding,
  randomState,
  randomStateHolding,
  toCubies,
} from '.';

const solved = solvedState();

describe('randomState', () => {
  it('gives the same state for the same seed, and different states for different seeds', () => {
    expect(randomState(42)).toEqual(randomState(42));
    expect(randomState(42)).not.toEqual(randomState(43));
    const distinct = new Set(Array.from({ length: 500 }, (_, seed) => stateToString(randomState(seed))));
    expect(distinct.size).toBe(500);
  });

  it('10,000 generated states are all physical cubes that pass every invariant', () => {
    for (let seed = 0; seed < 10000; seed++) {
      const report = checkReachable(randomState(seed));
      if (!report.physical || !report.reachable) throw new Error(`seed ${seed} gave an unreachable state`);
    }
  });

  it('is not a scramble in disguise: every piece gets everywhere, turned every way', () => {
    // Over many states, each corner position should see all 8 pieces in all 3 twists,
    // and each edge position all 12 pieces in both flips, roughly equally often.
    const samples = 4000;
    const cornerSeen = new Map<string, number>();
    const edgeSeen = new Map<string, number>();
    for (let seed = 0; seed < samples; seed++) {
      const { corners, edges } = randomCubiesHolding(seed);
      const c = `${corners[0].piece}/${corners[0].twist}`;
      const e = `${edges[5].piece}/${edges[5].flip}`;
      cornerSeen.set(c, (cornerSeen.get(c) ?? 0) + 1);
      edgeSeen.set(e, (edgeSeen.get(e) ?? 0) + 1);
    }
    expect(cornerSeen.size).toBe(24);
    expect(edgeSeen.size).toBe(24);
    // Expected about 167 of each; allow a wide margin for chance.
    for (const count of [...cornerSeen.values(), ...edgeSeen.values()]) {
      expect(count).toBeGreaterThan(110);
      expect(count).toBeLessThan(230);
    }
  });

  it('both parities occur: corners and edges are odd together about half the time', () => {
    let odd = 0;
    for (let seed = 0; seed < 1000; seed++) odd += checkInvariants(randomCubiesHolding(seed)).cornerParity;
    expect(odd).toBeGreaterThan(400);
    expect(odd).toBeLessThan(600);
  });
});

describe('randomStateHolding', () => {
  const cross = ['DF', 'DR', 'DB', 'DL'];
  const firstLayer = [...cross, 'DFR', 'DLF', 'DBL', 'DRB'];

  it('keeps the held pieces solved, for many seeds and several sets of pieces', () => {
    for (const held of [cross, firstLayer, ['URF'], ['UF', 'UR', 'URF', 'FR'], ['FR', 'FL', 'BL', 'BR']]) {
      for (let seed = 0; seed < 300; seed++) {
        const cubies = toCubies(randomStateHolding(seed, held));
        for (const name of held) {
          const cubie = name.length === 3 ? cubies.corners[cornerIndex(name)] : cubies.edges[edgeIndex(name)];
          const home = name.length === 3 ? cornerIndex(name) : edgeIndex(name);
          expect(cubie, `${name}, seed ${seed}`).toEqual(name.length === 3 ? { piece: home, twist: 0 } : { piece: home, flip: 0 });
        }
      }
    }
  });

  it('gives reachable states, the same for the same seed', () => {
    for (let seed = 0; seed < 2000; seed++) {
      const report = checkReachable(randomStateHolding(seed, firstLayer));
      if (!report.physical || !report.reachable) throw new Error(`seed ${seed} gave an unreachable state`);
    }
    expect(randomStateHolding(9, cross)).toEqual(randomStateHolding(9, cross));
    expect(randomStateHolding(9, cross)).not.toEqual(randomStateHolding(10, cross));
  });

  it('really scrambles everything that is not held', () => {
    let allFreeHome = 0;
    for (let seed = 0; seed < 200; seed++) {
      const cubies = toCubies(randomStateHolding(seed, cross));
      const freeEdgesHome = EDGE_NAMES.filter((n) => !cross.includes(n)).every((n) => cubies.edges[edgeIndex(n)].piece === edgeIndex(n));
      if (freeEdgesHome) allFreeHome++;
    }
    expect(allFreeHome).toBe(0);
  });

  it('accepts piece names in any letter order, and rejects names that are not pieces', () => {
    expect(randomStateHolding(5, ['FD', 'RFD'])).toEqual(randomStateHolding(5, ['DF', 'DFR']));
    expect(() => randomStateHolding(5, ['UD'])).toThrow(/is not an edge/);
  });

  it('holding nothing is a fully random state, and holding everything is the solved cube', () => {
    expect(randomStateHolding(77, [])).toEqual(randomState(77));
    expect(isSolved(randomStateHolding(77, [...CORNER_NAMES, ...EDGE_NAMES]))).toBe(true);
  });

  it('stays reachable when very few pieces are free', () => {
    const allButTwoCorners = [...CORNER_NAMES.slice(2), ...EDGE_NAMES];
    const allButTwoEdges = [...CORNER_NAMES, ...EDGE_NAMES.slice(2)];
    const allButOneCorner = [...CORNER_NAMES.slice(1), ...EDGE_NAMES];
    const twoCornersTwoEdges = [...CORNER_NAMES.slice(2), ...EDGE_NAMES.slice(2)];
    for (let seed = 0; seed < 100; seed++) {
      // Two free corners alone cannot be swapped, so they can only be twisted against each other.
      expect(checkReachable(randomStateHolding(seed, allButTwoCorners)).reachable).toBe(true);
      expect(checkReachable(randomStateHolding(seed, allButTwoEdges)).reachable).toBe(true);
      expect(checkReachable(randomStateHolding(seed, twoCornersTwoEdges)).reachable).toBe(true);
      // A single free piece has nowhere to go and no way to turn.
      expect(randomStateHolding(seed, allButOneCorner)).toEqual(solved);
    }
  });
});

/**
 * Passing the invariants shows a generated state is valid, not that all valid
 * states are equally likely. These tests count, over 10,000 states, how often
 * each piece lands in each slot, each way round, and how often the shuffle is
 * odd. Every count is compared with what a fair generator would give, allowing
 * six standard deviations either way: loose enough never to fail by chance,
 * tight enough to catch a generator that favours or avoids anything.
 */
describe('uniformity of the random-state generators', () => {
  const SAMPLES = 10000;

  /** The range a count may fall in when each of the samples hits it with the given chance. */
  const fairRange = (chance: number) => {
    const expected = SAMPLES * chance;
    const sixSigma = 6 * Math.sqrt(SAMPLES * chance * (1 - chance));
    return { low: expected - sixSigma, high: expected + sixSigma };
  };

  const expectFair = (count: number, chance: number, what: string) => {
    const { low, high } = fairRange(chance);
    if (count < low || count > high) {
      throw new Error(`${what}: ${count} times in ${SAMPLES}, outside the fair range ${Math.round(low)} to ${Math.round(high)}`);
    }
  };

  function checkUniform(held: readonly string[]) {
    const freeCorners = CORNER_NAMES.map((_, i) => i).filter((i) => !held.some((h) => h.length === 3 && cornerIndex(h) === i));
    const freeEdges = EDGE_NAMES.map((_, i) => i).filter((i) => !held.some((h) => h.length === 2 && edgeIndex(h) === i));

    // counts[slot][piece], twists[slot][twist], flips[slot][flip]
    const cornerAt = CORNER_NAMES.map(() => CORNER_NAMES.map(() => 0));
    const edgeAt = EDGE_NAMES.map(() => EDGE_NAMES.map(() => 0));
    const twists = CORNER_NAMES.map(() => [0, 0, 0]);
    const flips = EDGE_NAMES.map(() => [0, 0]);
    let odd = 0;

    for (let seed = 0; seed < SAMPLES; seed++) {
      const cubies = randomCubiesHolding(seed, held);
      cubies.corners.forEach((c, slot) => {
        cornerAt[slot][c.piece]++;
        twists[slot][c.twist]++;
      });
      cubies.edges.forEach((e, slot) => {
        edgeAt[slot][e.piece]++;
        flips[slot][e.flip]++;
      });
      odd += checkInvariants(cubies).cornerParity;
    }

    // Every free piece in every free slot, equally often. Held pieces never move.
    for (const slot of freeCorners) {
      for (const piece of freeCorners) {
        expectFair(cornerAt[slot][piece], 1 / freeCorners.length, `corner ${CORNER_NAMES[piece]} at ${CORNER_NAMES[slot]}`);
      }
      // With two or more free corners, every twist is equally likely in every slot.
      if (freeCorners.length >= 2) {
        twists[slot].forEach((count, twist) => expectFair(count, 1 / 3, `twist ${twist} at ${CORNER_NAMES[slot]}`));
      }
    }
    for (const slot of freeEdges) {
      for (const piece of freeEdges) {
        expectFair(edgeAt[slot][piece], 1 / freeEdges.length, `edge ${EDGE_NAMES[piece]} at ${EDGE_NAMES[slot]}`);
      }
      if (freeEdges.length >= 2) {
        flips[slot].forEach((count, flip) => expectFair(count, 1 / 2, `flip ${flip} at ${EDGE_NAMES[slot]}`));
      }
    }
    // Odd and even shuffles are equally likely, as long as both corners and edges have room to be odd.
    if (freeCorners.length >= 2 && freeEdges.length >= 2) expectFair(odd, 1 / 2, 'an odd shuffle');

    return { cornerAt, edgeAt, twists, flips, odd, freeCorners, freeEdges };
  }

  it('the fair range is what it should be', () => {
    // 10,000 samples, 1 chance in 8: expect 1250, give or take about 198.
    const { low, high } = fairRange(1 / 8);
    expect(Math.round(low)).toBe(1052);
    expect(Math.round(high)).toBe(1448);
  });

  it('the check itself catches a biased generator', () => {
    // A count 10% above fair is well outside six standard deviations for these sample sizes.
    expect(() => expectFair(1250 * 1.2, 1 / 8, 'a favoured slot')).toThrow(/outside the fair range/);
    expect(() => expectFair(0, 1 / 12, 'a slot never used')).toThrow(/outside the fair range/);
    expect(() => expectFair(1250, 1 / 8, 'a fair slot')).not.toThrow();
  });

  it('free generator: every piece in every slot, every way round, and both parities, about equally often', () => {
    const { cornerAt, edgeAt, freeCorners, freeEdges } = checkUniform([]);
    expect(freeCorners).toHaveLength(8);
    expect(freeEdges).toHaveLength(12);
    // 64 corner counts and 144 edge counts were checked, and they add up.
    expect(cornerAt.flat().reduce((a, b) => a + b)).toBe(SAMPLES * 8);
    expect(edgeAt.flat().reduce((a, b) => a + b)).toBe(SAMPLES * 12);
  });

  it('held-pieces generator, cross held: the 8 free edges and 8 corners are uniform among their slots', () => {
    const held = ['DF', 'DR', 'DB', 'DL'];
    const { edgeAt, freeEdges } = checkUniform(held);
    expect(freeEdges).toHaveLength(8);
    // Held edges are always at home, and never anywhere else.
    for (const name of held) {
      const i = edgeIndex(name);
      expect(edgeAt[i][i]).toBe(SAMPLES);
      expect(edgeAt.reduce((sum, row) => sum + row[i], 0)).toBe(SAMPLES);
    }
  });

  it('held-pieces generator, first layer held: 4 free corners and 8 free edges are uniform', () => {
    const { freeCorners, freeEdges, cornerAt } = checkUniform(['DF', 'DR', 'DB', 'DL', 'DFR', 'DLF', 'DBL', 'DRB']);
    expect(freeCorners).toHaveLength(4);
    expect(freeEdges).toHaveLength(8);
    for (const name of ['DFR', 'DLF', 'DBL', 'DRB']) expect(cornerAt[cornerIndex(name)][cornerIndex(name)]).toBe(SAMPLES);
  });

  it('held-pieces generator, first two layers held: the last layer is uniform', () => {
    const { freeCorners, freeEdges } = checkUniform([
      'DF', 'DR', 'DB', 'DL', 'DFR', 'DLF', 'DBL', 'DRB', 'FR', 'FL', 'BL', 'BR',
    ]);
    expect(freeCorners).toHaveLength(4);
    expect(freeEdges).toHaveLength(4);
  });

  it('held-pieces generator, only corners free (all edges held): corners are shuffled evenly, never oddly', () => {
    const { odd } = checkUniform([...EDGE_NAMES]);
    // With every edge fixed, the corners can only be shuffled an even number of times.
    expect(odd).toBe(0);
  });
});
