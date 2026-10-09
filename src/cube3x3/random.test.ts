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
