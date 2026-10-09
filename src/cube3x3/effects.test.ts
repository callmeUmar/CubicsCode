import { describe, expect, it } from 'vitest';
import { STICKERS, applyMoves, isSolved, randomScramble, solvedState } from '../engine';
import {
  INVARIANT_RULE,
  buildEffect,
  buildEffectCubies,
  checkReachable,
  composeStates,
  cornerIndex,
  describeEffect,
  describeEffectCubies,
  edgeIndex,
  invertState,
  randomCubiesHolding,
  randomState,
  toCubies,
  type Effect,
} from '.';

const solved = solvedState();

describe('buildEffect', () => {
  it('an empty effect is the solved cube', () => {
    expect(buildEffect({})).toEqual(solved);
  });

  it('a cycle sends each piece to the next position, and the last to the first', () => {
    const cubies = buildEffectCubies({ edgeCycles: [['UF', 'UR', 'UB']] });
    expect(cubies.edges[edgeIndex('UR')].piece).toBe(edgeIndex('UF'));
    expect(cubies.edges[edgeIndex('UB')].piece).toBe(edgeIndex('UR'));
    expect(cubies.edges[edgeIndex('UF')].piece).toBe(edgeIndex('UB'));
    // Nothing else moved, and nothing is turned.
    expect(cubies.edges.filter((e, i) => e.piece !== i)).toHaveLength(3);
    expect(cubies.edges.every((e) => e.flip === 0) && cubies.corners.every((c, i) => c.piece === i && c.twist === 0)).toBe(true);
  });

  it('pieces moved within the top layer keep their top stickers on top', () => {
    const state = buildEffect({ edgeCycles: [['UF', 'UR', 'UB']], cornerCycles: [['URF', 'UBR', 'ULB']] });
    expect(state.slice(0, 9).every((color) => color === 'U')).toBe(true);
    expect(checkReachable(state).reachable).toBe(true);
  });

  it('doing a 3-cycle three times is the same as doing nothing', () => {
    // The cycle the other way round undoes it.
    const forward = toCubies(buildEffect({ cornerCycles: [['URF', 'UFL', 'ULB']] }));
    const backward = toCubies(buildEffect({ cornerCycles: [['ULB', 'UFL', 'URF']] }));
    expect(forward.corners[cornerIndex('UFL')].piece).toBe(cornerIndex('URF'));
    expect(backward.corners[cornerIndex('URF')].piece).toBe(cornerIndex('UFL'));
  });

  it('twists and flips turn pieces where they sit', () => {
    const state = buildEffect({ cornerTwists: { URF: 'clockwise', DBL: 'counterclockwise' }, edgeFlips: ['UF', 'DB'] });
    const cubies = toCubies(state);
    expect(cubies.corners[cornerIndex('URF')]).toEqual({ piece: cornerIndex('URF'), twist: 1 });
    expect(cubies.corners[cornerIndex('DBL')]).toEqual({ piece: cornerIndex('DBL'), twist: 2 });
    expect(cubies.edges.filter((e) => e.flip === 1)).toHaveLength(2);
    expect(checkReachable(state).reachable).toBe(true);
    // A clockwise twist really is clockwise. Seen from outside, the faces of the top-right-front
    // corner run top, right, front clockwise, so each sticker moves on to the next of those faces.
    const twisted = buildEffect({ cornerTwists: { URF: 'clockwise', UFL: 'counterclockwise' } });
    const at = (face: string) =>
      twisted[STICKERS.find((s) => s.face === face && s.cubie.join() === '1,1,1')!.index];
    expect([at('U'), at('R'), at('F')]).toEqual(['F', 'U', 'R']);
  });

  it('names can be written in any letter order', () => {
    expect(buildEffect({ edgeCycles: [['FU', 'RU', 'BU']] })).toEqual(buildEffect({ edgeCycles: [['UF', 'UR', 'UB']] }));
  });

  it('refuses an effect no real cube can show, naming the rule it breaks', () => {
    expect(() => buildEffect({ cornerTwists: { URF: 'clockwise' } })).toThrow(
      `This effect cannot happen on a real cube: ${INVARIANT_RULE['corner-twist']}.`,
    );
    expect(() => buildEffect({ edgeFlips: ['UF'] })).toThrow(INVARIANT_RULE['edge-flip']);
    expect(() => buildEffect({ edgeCycles: [['UF', 'UR']] })).toThrow(INVARIANT_RULE['permutation-parity']);
    expect(() => buildEffect({ cornerCycles: [['URF', 'UBR']] })).toThrow(INVARIANT_RULE['permutation-parity']);
  });

  it('builds such an effect only when explicitly asked, and the checker then names the broken rule', () => {
    const cases: [Effect, string][] = [
      [{ cornerTwists: { URF: 'clockwise' } }, 'corner-twist'],
      [{ edgeFlips: ['UF'] }, 'edge-flip'],
      [{ edgeCycles: [['UF', 'UR']] }, 'permutation-parity'],
      [{ cornerCycles: [['URF', 'UBR']] }, 'permutation-parity'],
    ];
    for (const [effect, invariant] of cases) {
      const state = buildEffect(effect, { allowUnreachable: true });
      expect(checkReachable(state)).toMatchObject({ physical: true, reachable: false, failed: [invariant] });
    }
    // Two swaps together are fine without asking.
    expect(checkReachable(buildEffect({ edgeCycles: [['UF', 'UR']], cornerCycles: [['URF', 'UBR']] })).reachable).toBe(true);
  });

  it('rejects malformed effects', () => {
    expect(() => buildEffect({ edgeCycles: [['UF', 'UR', 'UF']] })).toThrow(/more than one cycle/);
    expect(() => buildEffect({ edgeCycles: [['UF', 'UR'], ['UR', 'UB']] })).toThrow(/more than one cycle/);
    expect(() => buildEffect({ edgeCycles: [['UF', 'XX', 'UB']] })).toThrow(/is not an edge/);
    expect(() => buildEffect({ cornerTwists: { URF: 'sideways' as 'clockwise' } })).toThrow(/clockwise/);
  });
});

describe('describeEffect', () => {
  it('reads a top turn as two 4-cycles with nothing turned', () => {
    const effect = describeEffect(applyMoves(solved, 'U'));
    expect(effect.cornerCycles).toHaveLength(1);
    expect(effect.cornerCycles![0]).toHaveLength(4);
    expect(effect.edgeCycles).toHaveLength(1);
    expect(effect.edgeCycles![0]).toHaveLength(4);
    expect(effect.cornerTwists).toEqual({});
    expect(effect.edgeFlips).toEqual([]);
    // Turning the top clockwise sends the front-right corner to the front-left.
    const cycle = effect.cornerCycles![0];
    expect(cycle[(cycle.indexOf('URF') + 1) % 4]).toBe('UFL');
  });

  it('reads the solved cube as nothing at all', () => {
    expect(describeEffect(solved)).toEqual({ cornerCycles: [], edgeCycles: [], cornerTwists: {}, edgeFlips: [] });
  });

  it('round-trips: building the effect it reads from a state gives that state back', () => {
    for (let seed = 0; seed < 300; seed++) {
      const state = seed % 2 === 0 ? randomState(seed) : applyMoves(solved, randomScramble(1 + (seed % 12), seed));
      expect(buildEffect(describeEffect(state))).toEqual(state);
    }
  });

  it('round-trips the other way: reading a built effect gives the same effect back', () => {
    const effect: Effect = {
      cornerCycles: [['URF', 'UFL', 'ULB']],
      edgeCycles: [['UR', 'UF'], ['DR', 'DF']],
      cornerTwists: { DFR: 'clockwise', DLF: 'counterclockwise' },
      edgeFlips: ['UL', 'UB'],
    };
    expect(describeEffect(buildEffect(effect))).toEqual(effect);
  });

  it('round-trips unreachable cubes too, when building them is allowed', () => {
    for (let seed = 0; seed < 50; seed++) {
      const cubies = randomCubiesHolding(seed);
      // Break a rule: twist the first corner one step.
      const broken = {
        ...cubies,
        corners: cubies.corners.map((c, i) => (i === 0 ? { ...c, twist: ((c.twist + 1) % 3) as 0 | 1 | 2 } : c)),
      };
      const effect = describeEffectCubies(broken);
      expect(() => buildEffectCubies(effect)).toThrow(/cannot happen on a real cube/);
      expect(buildEffectCubies(effect, { allowUnreachable: true })).toEqual(broken);
    }
  });

  it('a built effect is undone by the same cycles read backwards and the opposite turns', () => {
    const effect: Effect = { edgeCycles: [['UF', 'UR', 'UB']], cornerTwists: { URF: 'clockwise', UFL: 'counterclockwise' } };
    const undo: Effect = { edgeCycles: [['UB', 'UR', 'UF']], cornerTwists: { URF: 'counterclockwise', UFL: 'clockwise' } };
    expect(isSolved(buildEffect(effect))).toBe(false);
    expect(composeStates(buildEffect(effect), buildEffect(undo))).toEqual(solved);
    expect(invertState(buildEffect(effect))).toEqual(buildEffect(undo));
  });
});
