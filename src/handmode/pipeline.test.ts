import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Feel } from './feel';
import { START, stepHands, type HandsState } from './pipeline';
import { IDENTITY, angleOf } from './quat';
import { NO_TURN, aboutX, aboutY, aboutZ, seededNormal, shaken, syntheticFrame, turnedHold, type Matrix } from './testing/syntheticHands';
import type { HandsFrame } from './types';

const FRAME = 1000 / 30;
const ONE: Feel = { sensitivity: 1, acceleration: false, snap: false };

/** Each frame through the page's step; the state after each. */
function run(frames: readonly HandsFrame[], feel: Feel): HandsState[] {
  let state = START;
  return frames.map((frame) => (state = stepHands(state, frame, { smooth: true, feel, camera: IDENTITY }).state));
}

const held = (turn: Matrix, i: number) => syntheticFrame(i * FRAME, ...turnedHold(turn));

describe('one tracked frame through hand mode', () => {
  it('tipping the hold up to 85 degrees either way keeps it held: the gap is measured by the hands as they were at the start', () => {
    for (const sign of [1, -1]) {
      const frames = [...Array.from({ length: 15 }, (_, i) => held(NO_TURN, i)), ...Array.from({ length: 86 }, (_, d) => held(aboutX(sign * d), 15 + d))];
      const states = run(frames, ONE);
      const firstHeld = states.findIndex((s) => s.clutch.holding);
      expect(firstHeld).toBeGreaterThan(0);
      for (const s of states.slice(firstHeld)) expect(s.clutch.holding).toBe(true);
    }
  });

  it('takes the ruler when the hold begins, keeps it, and drops it when the hold ends', () => {
    const frames = [...Array.from({ length: 20 }, (_, i) => held(NO_TURN, i)), ...Array.from({ length: 20 }, (_, i) => syntheticFrame((20 + i) * FRAME))];
    const states = run(frames, ONE);
    const firstHeld = states.findIndex((s) => s.clutch.holding);
    expect(states[firstHeld - 1].ruler).toBeNull();
    const ruler = states[firstHeld].ruler;
    expect(ruler).toBeGreaterThan(50);
    for (const s of states.filter((s) => s.clutch.holding)) expect(s.ruler).toBe(ruler);
    expect(states[states.length - 1].clutch.holding).toBe(false);
    expect(states[states.length - 1].ruler).toBeNull();
  });

  it('the feel never changes the hold: the same frames give the same hold at every setting', () => {
    const normal = seededNormal(5);
    const frames: HandsFrame[] = [];
    let i = 0;
    const push = (turn: Matrix | null) => {
      const t = i++ * FRAME;
      frames.push(turn ? shaken(syntheticFrame(t, ...turnedHold(turn)), 0.003, normal) : syntheticFrame(t));
    };
    for (let k = 0; k < 20; k++) push(NO_TURN);
    for (let d = 0; d <= 80; d += 4) push(aboutY(d));
    for (let d = 0; d <= 60; d += 3) push(aboutX(-d));
    for (let k = 0; k < 15; k++) push(null);
    for (let k = 0; k < 20; k++) push(aboutZ(-30));
    const hold = (states: HandsState[]) => states.map((s) => ({ clutch: s.clutch, ruler: s.ruler, measure: s.measure }));
    const base = hold(run(frames, ONE));
    expect(base.some((s) => s.clutch.holding)).toBe(true);
    expect(base.some((s) => !s.clutch.holding && s.clutch.reason !== null)).toBe(true);
    for (const feel of [
      { sensitivity: 2.5, acceleration: false, snap: false },
      { sensitivity: 10, acceleration: true, snap: true },
      { sensitivity: 10, acceleration: false, snap: false },
    ]) {
      expect(hold(run(frames, feel))).toEqual(base);
    }
  });

  it('at 1x the cube gets the same smoothing as the hold', () => {
    const states = run(Array.from({ length: 10 }, (_, i) => held(aboutZ(i), i)), ONE);
    expect(states[9].viewSmoothing).toEqual(states[9].smoothing);
  });

  it('at 10x, hands held still with shake (about the real tracker\'s) leave the cube still', () => {
    const normal = seededNormal(8);
    const frames = Array.from({ length: 300 }, (_, i) => shaken(held(NO_TURN, i), 0.002, normal));
    for (const acceleration of [false, true]) {
      const states = run(frames, { sensitivity: 10, acceleration, snap: false });
      const following = states.filter((s) => s.view.grip);
      expect(following.length).toBeGreaterThan(250);
      for (const s of following) expect(angleOf(s.view.cube)).toBe(0);
    }
  });

  it('none of this can make a move: the hold, the view and the feel do not use the cube engine or a session', () => {
    for (const file of ['pipeline.ts', 'view.ts', 'feel.ts', 'quat.ts', 'smoothing.ts', 'clutch.ts', 'palm.ts', 'config.ts']) {
      const code = readFileSync(join(__dirname, file), 'utf8');
      expect(code, file).not.toMatch(/from '\.\.\/(engine|session)/);
    }
  });
});
