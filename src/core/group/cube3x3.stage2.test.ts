/**
 * The new reachability checker against the one Stage 2 wrote for the 3x3 by
 * hand (src/cube3x3/invariants.ts: corner twist, edge flip, permutation
 * parity). The two share no code: Stage 2 reads cubies off the stickers and
 * applies three rules that were typed in and tested; the toolkit works its
 * rules out from the moves.
 */
import { describe, expect, it } from 'vitest';
import {
  checkReachable,
  cornerIndex,
  edgeIndex,
  fromCubies,
  randomState as stage2RandomState,
  solvedCubies,
  toCubies,
  type CubieState,
  type Flip,
  type Twist,
} from '../../cube3x3';
import { applyMoves, randomScramble, solvedState as engineSolved, type CubeState } from '../../engine';
import { buildToolkit, cubePuzzle, isPictureReachable, picture, rotateWhole, seededRandom, shuffled, solvedState, stateCounts } from '..';

const toolkit = buildToolkit(cubePuzzle(3));
/** The new checker's answer for a 3x3 sticker state. The engine's 54 colours are the core's picture. */
const reachableNow = (state: CubeState) => isPictureReachable(toolkit, state);
const reachableStage2 = (state: CubeState) => checkReachable(state).reachable;

/** A cube taken apart and put back at random: any corner anywhere twisted any way, and the same for edges. */
function randomlyAssembled(seed: number): CubieState {
  const random = seededRandom(seed);
  const corners = shuffled([0, 1, 2, 3, 4, 5, 6, 7], random).map((piece) => ({ piece, twist: Math.floor(random() * 3) as Twist }));
  const edges = shuffled([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], random).map((piece) => ({ piece, flip: Math.floor(random() * 2) as Flip }));
  return { corners, edges };
}

const scrambledCubies = (seed: number) => toCubies(applyMoves(engineSolved(), randomScramble(25, seed)));

// The four classic impossible changes of Stage 2 (src/cube3x3/cubies.test.ts), made on the pieces.
const IMPOSSIBLE: readonly [string, (cubies: CubieState) => CubieState][] = [
  [
    'twisting one corner',
    (c) => ({ ...c, corners: c.corners.map((corner, i) => (i === cornerIndex('URF') ? { ...corner, twist: ((corner.twist + 1) % 3) as Twist } : corner)) }),
  ],
  [
    'flipping one edge',
    (c) => ({ ...c, edges: c.edges.map((edge, i) => (i === edgeIndex('UF') ? { ...edge, flip: ((edge.flip + 1) % 2) as Flip } : edge)) }),
  ],
  [
    'swapping two edges',
    (c) => {
      const edges = [...c.edges];
      [edges[edgeIndex('UF')], edges[edgeIndex('UR')]] = [edges[edgeIndex('UR')], edges[edgeIndex('UF')]];
      return { ...c, edges };
    },
  ],
  [
    'swapping two corners',
    (c) => {
      const corners = [...c.corners];
      [corners[cornerIndex('URF')], corners[cornerIndex('UBR')]] = [corners[cornerIndex('UBR')], corners[cornerIndex('URF')]];
      return { ...c, corners };
    },
  ],
];

describe('new reachability checker against the Stage 2 checker (3x3)', () => {
  it('they agree on 1,000 cubes put back together at random, reachable or not', () => {
    let reachable = 0;
    for (let seed = 1; seed <= 1000; seed++) {
      const state = fromCubies(randomlyAssembled(seed));
      const before = reachableStage2(state);
      expect(reachableNow(state), `seed ${seed}`).toBe(before);
      if (before) reachable++;
    }
    // About one in twelve is reachable; both answers occur many times.
    expect(reachable).toBeGreaterThan(40);
    expect(reachable).toBeLessThan(140);
  });

  it('they agree on 1,000 random reachable states from Stage 2\'s generator', () => {
    for (let seed = 1; seed <= 1000; seed++) {
      const state = stage2RandomState(seed);
      expect(reachableStage2(state)).toBe(true);
      expect(reachableNow(state), `seed ${seed}`).toBe(true);
    }
  });

  it.each(IMPOSSIBLE)('%s: both say it cannot be reached, on the solved cube and on scrambled ones', (_name, change) => {
    for (const base of [solvedCubies(), scrambledCubies(11), scrambledCubies(12), scrambledCubies(13)]) {
      expect(reachableStage2(fromCubies(base))).toBe(true);
      expect(reachableNow(fromCubies(base))).toBe(true);
      const changed = fromCubies(change(base));
      expect(reachableStage2(changed)).toBe(false);
      expect(reachableNow(changed)).toBe(false);
    }
  });

  it('two impossible changes of the same kind cancel, for both', () => {
    for (const [, change] of IMPOSSIBLE.slice(1)) {
      // Flipping the same edge twice, or swapping the same two pieces twice, is nothing at all.
      const twice = fromCubies(change(change(scrambledCubies(21))));
      expect(reachableStage2(twice)).toBe(true);
      expect(reachableNow(twice)).toBe(true);
    }
    // A swap of two edges together with a swap of two corners is reachable.
    const both = fromCubies(IMPOSSIBLE[2][1](IMPOSSIBLE[3][1](scrambledCubies(22))));
    expect(reachableStage2(both)).toBe(true);
    expect(reachableNow(both)).toBe(true);
  });

  it('both refuse stickers that are not a cube at all', () => {
    const solved = engineSolved();
    const recoloured = [...solved];
    recoloured[0] = 'D';
    const twoAlike = [...solved];
    [twoAlike[0], twoAlike[9]] = [twoAlike[9], twoAlike[0]];
    for (const state of [recoloured, twoAlike]) {
      expect(checkReachable(state).physical).toBe(false);
      expect(reachableNow(state)).toBe(false);
    }
  });

  it('they count the same number of reachable positions', () => {
    // Stage 2's rule: of all ways to assemble the corners and edges, one in twelve is reachable.
    const factorial = (n: bigint): bigint => (n <= 1n ? 1n : n * factorial(n - 1n));
    const assemblies = factorial(8n) * 3n ** 8n * factorial(12n) * 2n ** 12n;
    expect(stateCounts(toolkit).pictures).toBe(assemblies / 12n);
  });

  it('one deliberate difference: the new checker does not care how the cube is held', () => {
    // Stage 2 requires the centres in place. A solved cube turned over is, for it, not a cube position at all.
    const puzzle = cubePuzzle(3);
    const turnedOver = picture(puzzle, rotateWhole(puzzle, solvedState(puzzle), 5)) as unknown as CubeState;
    expect(reachableNow(turnedOver)).toBe(true);
    expect(reachableStage2(turnedOver)).toBe(false);
  });
});
