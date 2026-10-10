import { describe, expect, it } from 'vitest';
import { applyMoves, solvedState } from '../engine';
import { EFFECT_SHAPES, buildEffect, isEffectShapeId, type Effect, type EffectShapeId } from '.';

const solved = solvedState();
const has = (shape: EffectShapeId, effect: Effect) => EFFECT_SHAPES[shape].test(buildEffect(effect));

describe('effect shapes', () => {
  it('each says in words what it tests, and none accepts the solved cube', () => {
    for (const [id, shape] of Object.entries(EFFECT_SHAPES)) {
      expect(shape.says.length, id).toBeGreaterThan(40);
      expect(shape.test(solved), id).toBe(false);
      expect(isEffectShapeId(id)).toBe(true);
    }
    expect(isEffectShapeId('anything')).toBe(false);
    expect(isEffectShapeId('constructor')).toBe(false);
  });

  it('top-layer permutation: top pieces moved within the top layer, none turned', () => {
    expect(has('top-layer-permutation', { cornerCycles: [['URF', 'UBR']], edgeCycles: [['UL', 'UR']] })).toBe(true);
    expect(has('top-layer-permutation', { edgeCycles: [['UF', 'UL', 'UR']] })).toBe(true);
    // A turned piece, or a piece from outside the top layer, does not fit.
    expect(has('top-layer-permutation', { edgeCycles: [['UF', 'UL', 'UR']], edgeFlips: ['UF', 'UB'] })).toBe(false);
    expect(has('top-layer-permutation', { cornerCycles: [['URF', 'UBR', 'DFR']] })).toBe(false);
    expect(has('top-layer-permutation', { cornerTwists: { URF: 'clockwise', UBR: 'counterclockwise' } })).toBe(false);
    // A real top-layer turn fits, a right-face turn does not.
    expect(EFFECT_SHAPES['top-layer-permutation'].test(applyMoves(solved, 'U'))).toBe(true);
    expect(EFFECT_SHAPES['top-layer-permutation'].test(applyMoves(solved, 'R'))).toBe(false);
  });

  it('three corners twisted: exactly three top corners, all the same way, edges unturned', () => {
    const three = { URF: 'clockwise', UFL: 'clockwise', ULB: 'clockwise' } as const;
    expect(has('three-corners-twisted', { cornerTwists: three })).toBe(true);
    expect(has('three-corners-twisted', { cornerTwists: three, edgeCycles: [['UR', 'UB', 'UL']] })).toBe(true);
    // Mixed directions (which also adds up) are a different case.
    expect(
      has('three-corners-twisted', { cornerTwists: { URF: 'clockwise', UFL: 'counterclockwise' } }),
    ).toBe(false);
    // Four twisted corners, or a flipped edge as well, do not fit.
    expect(
      has('three-corners-twisted', {
        cornerTwists: { URF: 'clockwise', UFL: 'clockwise', ULB: 'counterclockwise', UBR: 'counterclockwise' },
      }),
    ).toBe(false);
    expect(has('three-corners-twisted', { cornerTwists: three, edgeFlips: ['UF', 'UB'] })).toBe(false);
    // Three corners of the bottom layer do not fit either.
    expect(
      has('three-corners-twisted', { cornerTwists: { DFR: 'clockwise', DLF: 'clockwise', DBL: 'clockwise' } }),
    ).toBe(false);
  });

  it('two edges flipped: exactly that and nothing else', () => {
    expect(has('two-edges-flipped', { edgeFlips: ['UF', 'UB'] })).toBe(true);
    expect(has('two-edges-flipped', { edgeFlips: ['UF', 'DR'] })).toBe(true);
    expect(has('two-edges-flipped', { edgeFlips: ['UF', 'UB', 'UL', 'UR'] })).toBe(false);
    expect(has('two-edges-flipped', { edgeFlips: ['UF', 'UB'], cornerCycles: [['URF', 'UBR', 'ULB']] })).toBe(false);
    expect(has('two-edges-flipped', { edgeFlips: ['UF', 'UB'], edgeCycles: [['DF', 'DR', 'DB']] })).toBe(false);
  });

  it('two corners twisted: one each way and nothing else', () => {
    expect(has('two-corners-twisted', { cornerTwists: { URF: 'clockwise', UBR: 'counterclockwise' } })).toBe(true);
    expect(has('two-corners-twisted', { cornerTwists: { URF: 'clockwise', DBL: 'counterclockwise' } })).toBe(true);
    expect(
      has('two-corners-twisted', { cornerTwists: { URF: 'clockwise', UBR: 'counterclockwise' }, edgeFlips: ['UF', 'UB'] }),
    ).toBe(false);
    expect(
      has('two-corners-twisted', { cornerTwists: { URF: 'clockwise', UFL: 'clockwise', ULB: 'clockwise' } }),
    ).toBe(false);
  });

  it('corner 3-cycle outside the top: one cycle of three corners, not all in the top layer, nothing else', () => {
    const cycle: Effect = { cornerCycles: [['URF', 'DLF', 'DFR']] };
    expect(has('corner-3-cycle-outside-top', cycle)).toBe(true);
    // The cycled corners may arrive twisted.
    expect(
      has('corner-3-cycle-outside-top', { ...cycle, cornerTwists: { DLF: 'counterclockwise', URF: 'clockwise' } }),
    ).toBe(true);
    // All three in the top layer is the A-perm, not this.
    expect(has('corner-3-cycle-outside-top', { cornerCycles: [['URF', 'UBR', 'ULB']] })).toBe(false);
    // A twisted corner that is not part of the cycle, edges moving too, or two swaps do not fit.
    expect(
      has('corner-3-cycle-outside-top', { ...cycle, cornerTwists: { ULB: 'clockwise', UBR: 'counterclockwise' } }),
    ).toBe(false);
    expect(has('corner-3-cycle-outside-top', { ...cycle, edgeCycles: [['UF', 'UR', 'UB']] })).toBe(false);
    expect(has('corner-3-cycle-outside-top', { cornerCycles: [['URF', 'DFR'], ['UFL', 'DLF']] })).toBe(false);
  });
});
