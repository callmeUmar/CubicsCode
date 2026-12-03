import { describe, expect, it } from 'vitest';
import { SMOOTHING, type OneEuroSettings } from './config';
import { oneEuro, smoothHands, smoothingFactor, type OneEuroState, type SmoothingState } from './smoothing';
import { holdingPoses, syntheticFrame } from './testing/syntheticHands';
import type { HandsFrame } from './types';

const FRAME_MS = 1000 / 30;
const SETTINGS: OneEuroSettings = { minCutoff: 1, beta: 0.5, dCutoff: 1 };

/** Run the filter over values taken a frame apart; return its outputs. */
function run(values: readonly number[], settings: OneEuroSettings = SETTINGS): number[] {
  let state: OneEuroState | null = null;
  return values.map((x, i) => {
    state = oneEuro(state, x, i * FRAME_MS, settings);
    return state.value;
  });
}

/** Seeded noise, roughly normal, with standard deviation 1. */
function noise(count: number): number[] {
  let seed = 99;
  const uniform = () => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed / 2 ** 31;
  };
  return Array.from({ length: count }, () => {
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += uniform();
    return sum - 6;
  });
}

const spread = (xs: readonly number[]) => {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
};

describe('the One Euro filter', () => {
  it('takes the first value as it is, and keeps a value that does not change', () => {
    expect(run([5])).toEqual([5]);
    for (const value of run([2, 2, 2, 2, 2, 2])) expect(value).toBe(2);
  });

  it('takes alpha = 1 / (1 + tau / dt) of a change, tau = 1 / (2 pi cutoff), at the cut-off for the speed', () => {
    expect(smoothingFactor(1, 1 / 30)).toBeCloseTo(1 / (1 + 30 / (2 * Math.PI)), 12);
    // Without beta the cut-off is minCutoff whatever the speed.
    const flat = { minCutoff: 2, beta: 0, dCutoff: 1 };
    const second = oneEuro(oneEuro(null, 0, 0, flat), 1, 100, flat);
    expect(second.value).toBeCloseTo(smoothingFactor(2, 0.1), 12);
    // With beta the cut-off rises with the (filtered) speed: here 10 per second times dCutoff's factor.
    const fast = { minCutoff: 2, beta: 0.5, dCutoff: 1 };
    const speed = smoothingFactor(1, 0.1) * 10;
    const after = oneEuro(oneEuro(null, 0, 0, fast), 1, 100, fast);
    expect(after.speed).toBeCloseTo(speed, 12);
    expect(after.value).toBeCloseTo(smoothingFactor(2 + 0.5 * speed, 0.1), 12);
  });

  it('ignores a value that is not later than the last one', () => {
    const first = oneEuro(null, 1, 100, SETTINGS);
    expect(oneEuro(first, 50, 100, SETTINGS)).toBe(first);
    expect(oneEuro(first, 50, 90, SETTINGS)).toBe(first);
  });

  it('takes most of the shake out of a value at rest', () => {
    const shaky = noise(600).map((n) => 10 + 0.002 * n);
    // At 1 hertz and 30 frames a second, a low-pass filter keeps about 0.31 of the shake.
    const smoothed = run(shaky, { minCutoff: 1, beta: 0, dCutoff: 1 }).slice(60);
    expect(spread(smoothed)).toBeLessThan(0.35 * spread(shaky.slice(60)));
    expect(spread(smoothed)).toBeGreaterThan(0.25 * spread(shaky.slice(60)));
  });

  it('follows steady movement, and lags less with a larger beta', () => {
    // Moving at 1 unit per second for two seconds.
    const ramp = Array.from({ length: 60 }, (_, i) => i / 30);
    const lagOf = (beta: number) => {
      const out = run(ramp, { minCutoff: 1, beta, dCutoff: 1 });
      return ramp[59] - out[59];
    };
    expect(lagOf(0)).toBeGreaterThan(0.1);
    expect(lagOf(1)).toBeLessThan(lagOf(0) / 2);
    expect(lagOf(10)).toBeLessThan(lagOf(1));
    expect(lagOf(10)).toBeGreaterThan(0);
  });
});

describe('smoothHands', () => {
  const [right, left] = holdingPoses();
  const at = (t: number, dx = 0): HandsFrame =>
    syntheticFrame(t, { ...right, at: { x: right.at.x + dx, y: right.at.y } }, { ...left, at: { x: left.at.x + dx, y: left.at.y } });

  it('passes the first frame through and keeps everything but the landmarks', () => {
    const frame = at(0);
    const { frame: smoothed, state } = smoothHands({}, frame, SMOOTHING);
    expect(smoothed).toEqual(frame);
    expect(Object.keys(state).sort()).toEqual(['Left', 'Right']);
  });

  it('smooths image and world landmarks of each hand by its own memory', () => {
    let state: SmoothingState = {};
    state = smoothHands(state, at(0), SMOOTHING).state;
    const moved = at(FRAME_MS, 0.05);
    const { frame } = smoothHands(state, moved, SMOOTHING);
    for (const i of [0, 1]) {
      const hand = frame.hands[i];
      expect(hand.side).toBe(moved.hands[i].side);
      expect(hand.sideScore).toBe(moved.hands[i].sideScore);
      // Moved part of the way: after the old place, short of the new one.
      expect(hand.image[0].x).toBeGreaterThan(at(0).hands[i].image[0].x);
      expect(hand.image[0].x).toBeLessThan(moved.hands[i].image[0].x);
      // The world landmarks (around the hand's centre) did not move.
      expect(hand.world).toEqual(moved.hands[i].world);
    }
  });

  it('starts a hand afresh when it comes back after leaving the picture', () => {
    let state: SmoothingState = {};
    state = smoothHands(state, at(0), SMOOTHING).state;
    const onlyLeft: HandsFrame = { ...at(FRAME_MS), hands: [at(FRAME_MS).hands[1]] };
    state = smoothHands(state, onlyLeft, SMOOTHING).state;
    expect(state.Right).toBeUndefined();
    const back = at(2 * FRAME_MS, 0.1);
    const { frame } = smoothHands(state, back, SMOOTHING);
    // The right hand is taken where it now is; the left one is smoothed from where it was.
    expect(frame.hands[0].image).toEqual(back.hands[0].image);
    expect(frame.hands[1].image[0].x).toBeLessThan(back.hands[1].image[0].x);
  });

  it('passes two hands given the same side unsmoothed, and forgets that side', () => {
    let state: SmoothingState = {};
    state = smoothHands(state, at(0), SMOOTHING).state;
    const both = at(FRAME_MS, 0.05);
    const twoRights: HandsFrame = { ...both, hands: [both.hands[0], { ...both.hands[1], side: 'Right' }] };
    const result = smoothHands(state, twoRights, SMOOTHING);
    expect(result.frame.hands).toEqual(twoRights.hands);
    expect(result.state).toEqual({});
  });
});
