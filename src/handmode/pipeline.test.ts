import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GRIP } from './config';
import type { Feel } from './feel';
import { START, stepHands, type HandsState, type Mode } from './pipeline';
import { IDENTITY, STRAIGHT_TURNS, angleBetween, angleOf, rotate } from './quat';
import { NO_TURN, aboutY, aboutZ, compose, seededNormal, shaken, syntheticFrame, type HandPose, type Matrix } from './testing/syntheticHands';
import type { HandsFrame } from './types';
import { shownCube } from './view';

const FRAME = 1000 / 30;
const DEGREE = Math.PI / 180;
const ONE: Feel = { sensitivity: 1, acceleration: false, snap: false };
const GRIPPED = 0.8;

/** One hand: its turn (from the pose where the palms face each other) and how curled it is; null for out of view. */
interface Hand {
  readonly turn: Matrix;
  readonly curl: number;
}
const gripping = (turn: Matrix = NO_TURN): Hand => ({ turn, curl: GRIPPED });
const open = (turn: Matrix = NO_TURN): Hand => ({ turn, curl: 0 });

function frameAt(i: number, left: Hand | null, right: Hand | null): HandsFrame {
  const poses: HandPose[] = [];
  if (right) poses.push({ side: 'Right', at: { x: 0.38, y: 0.6 }, turn: compose(right.turn, aboutY(-90)), curl: right.curl });
  if (left) poses.push({ side: 'Left', at: { x: 0.62, y: 0.6 }, turn: compose(left.turn, aboutY(90)), curl: left.curl });
  return syntheticFrame(i * FRAME, ...poses);
}

/** A script of frames, built up step by step. */
class Script {
  readonly frames: HandsFrame[] = [];
  left: Hand | null = open();
  right: Hand | null = open();
  /** Keep both hands as they are for `n` frames. */
  hold(n: number): this {
    for (let k = 0; k < n; k++) this.frames.push(frameAt(this.frames.length, this.left, this.right));
    return this;
  }
  /** Turn one hand like a steering wheel by `degrees` more, over `n` frames, keeping its curl. */
  turn(side: 'Left' | 'Right', degrees: number, n = 10): this {
    const hand = (side === 'Left' ? this.left : this.right)!;
    for (let k = 1; k <= n; k++) {
      const moved = { ...hand, turn: compose(aboutZ((degrees * k) / n), hand.turn) };
      if (side === 'Left') this.left = moved;
      else this.right = moved;
      this.frames.push(frameAt(this.frames.length, this.left, this.right));
    }
    return this;
  }
  set(side: 'Left' | 'Right', hand: Hand | null): this {
    if (side === 'Left') this.left = hand;
    else this.right = hand;
    return this;
  }
  curl(side: 'Left' | 'Right', curl: number): this {
    return this.set(side, { ...(side === 'Left' ? this.left : this.right)!, curl });
  }
}

function run(frames: readonly HandsFrame[], feel: Feel = ONE, smooth = false): HandsState[] {
  let state = START;
  return frames.map((frame) => (state = stepHands(state, frame, { smooth, feel, camera: IDENTITY }).state));
}

/** The cube's turn added up frame by frame (so it can pass 180 degrees), and its biggest single step. */
function travel(states: readonly HandsState[]) {
  let total = 0;
  let biggest = 0;
  for (let i = 1; i < states.length; i++) {
    const step = angleBetween(states[i - 1].view.cube, states[i].view.cube) / DEGREE;
    total += step;
    biggest = Math.max(biggest, step);
  }
  return { total, biggest };
}

const modes = (states: readonly HandsState[]) => new Set<Mode>(states.map((s) => s.mode));

/** Hand over hand: grip with one, turn, grip with the other, let go with the first, bring it back open, and so on. */
function handOverHand(strokes: number, degrees: number): Script {
  const script = new Script().set('Right', gripping()).hold(8);
  let turner: 'Left' | 'Right' = 'Right';
  for (let s = 0; s < strokes; s++) {
    const other: 'Left' | 'Right' = turner === 'Right' ? 'Left' : 'Right';
    script.turn(turner, degrees).hold(3);
    script.curl(other, GRIPPED).hold(6); // the other hand grips: both still
    script.curl(turner, 0).hold(8); // the first lets go
    script.set(turner, open()).hold(3); // and goes back to where it started, open
    turner = other;
  }
  return script;
}

describe('the cube and the gripping hands', () => {
  it('no hand gripping: the cube stays still, however the hands turn', () => {
    const states = run(new Script().hold(5).turn('Right', -60).turn('Left', 40).frames);
    expect(travel(states).total).toBe(0);
    expect(modes(states)).toEqual(new Set(['none']));
  });

  it('one hand gripping: the cube turns with it, the same way on screen', () => {
    const states = run(new Script().set('Right', gripping()).hold(8).turn('Right', -40).hold(5).frames);
    const last = states[states.length - 1];
    expect(modes(states).has('Right')).toBe(true);
    // Steering right (the hand's top to the right, -z in the camera's view) turns the cube clockwise on screen.
    expect(angleOf(last.view.cube) / DEGREE).toBeGreaterThan(40 - 3.01);
    expect(rotate(last.view.cube, { x: 1, y: 0, z: 0 }).y).toBeLessThan(0);
  });

  it('hand over hand (right, left, right...): each stroke adds up, without a jump, and without end', () => {
    const states = run(handOverHand(12, -30).frames);
    const { total, biggest } = travel(states);
    // Twelve strokes of 30 degrees: 360 degrees in all, less the dead zone at the very end.
    expect(total).toBeGreaterThan(360 - 3.01);
    expect(total).toBeLessThan(360 + 0.01);
    expect(biggest).toBeLessThan(3.01);
    expect(modes(states)).toEqual(new Set(['none', 'Right', 'Left', 'both']));
    // All about the screen's own axis (a steering wheel), and round to where it started.
    expect(rotate(states[states.length - 1].view.cube, { x: 0, y: 0, z: 1 }).z).toBeCloseTo(1, 9);
    expect(angleOf(states[states.length - 1].view.cube) / DEGREE).toBeLessThan(3.01);
  });

  it('both hands gripping and turning together: the cube turns with both', () => {
    const script = new Script().set('Left', gripping()).set('Right', gripping()).hold(8);
    for (let k = 1; k <= 10; k++) {
      script.set('Left', gripping(aboutZ(-4 * k))).set('Right', gripping(aboutZ(-4 * k))).hold(1);
    }
    const states = run(script.hold(5).frames);
    expect(modes(states).has('both')).toBe(true);
    expect(modes(states).has('waits')).toBe(false);
    expect(modes(states).has('twist')).toBe(false);
    expect(travel(states).total).toBeGreaterThan(40 - 3.01);
    expect(travel(states).total).toBeLessThan(40 + 0.01);
  });

  it('both turning together, but not quite equally: the cube follows the mean of the two', () => {
    const script = new Script().set('Left', gripping()).set('Right', gripping()).hold(8);
    for (let k = 1; k <= 10; k++) script.set('Left', gripping(aboutZ(-4 * k))).set('Right', gripping(aboutZ(-2.8 * k))).hold(1);
    const states = run(script.hold(5).frames);
    expect(modes(states).has('waits')).toBe(false);
    expect(modes(states).has('twist')).toBe(false);
    // The mean is 34 degrees; the cube stops the dead zone (3) short of it. Either hand alone would give 37 or 25.
    expect(travel(states).total).toBeCloseTo(34 - 3, 0);
  });

  it('both gripping, one still and the other turning (here not about its palm, so not a layer turn): the cube waits and does not turn', () => {
    const states = run(new Script().set('Left', gripping()).set('Right', gripping()).hold(8).turn('Right', -40).hold(8).frames);
    expect(modes(states).has('waits')).toBe(true);
    expect(modes(states).has('twist')).toBe(false);
    expect(travel(states).total).toBe(0);
    // Both still again (once the twist has left the hands' 150 ms window): together, and the cube where it was.
    expect(states[states.length - 1].mode).toBe('both');
  });

  it('a false release mid-turn (fingers open for a moment): the hand keeps its grip and the cube goes on without a jump', () => {
    const script = new Script().set('Right', gripping()).hold(8).turn('Right', -30);
    script.curl('Right', 0.1).turn('Right', -6, 2).curl('Right', GRIPPED).turn('Right', -30).hold(5);
    const states = run(script.frames);
    for (const s of states.slice(12)) expect(s.hands.Right.grip.gripping).toBe(true);
    const { total, biggest } = travel(states);
    expect(biggest).toBeLessThan(3.01);
    // The 6 degrees turned while the grip was in doubt do not count; the rest does.
    expect(total).toBeGreaterThan(60 - 6 - 3.01);
    expect(total).toBeLessThan(60 - 6 + 0.01);
  });

  it('gripping again at a different angle: the hand starts from where it now is', () => {
    const script = new Script().set('Right', gripping()).hold(8).turn('Right', -30).hold(3);
    script.curl('Right', 0).hold(8).set('Right', open(aboutZ(40))).hold(3).curl('Right', GRIPPED).hold(6).turn('Right', -20).hold(3);
    const states = run(script.frames);
    const { total, biggest } = travel(states);
    expect(biggest).toBeLessThan(3.01);
    // -30, then -20: 50 in all, the same way.
    expect(total).toBeGreaterThan(50 - 6.01);
    expect(total).toBeLessThan(50 + 0.01);
    expect(angleOf(states[states.length - 1].view.cube) / DEGREE).toBeCloseTo(total, 6);
  });

  it('whatever order the hands grip and let go in, the cube never jumps', () => {
    const normal = seededNormal(21);
    const script = new Script();
    for (let k = 0; k < 120; k++) {
      // Each frame, each hand: sometimes grips or opens, sometimes turns a little, sometimes leaves the picture.
      for (const side of ['Left', 'Right'] as const) {
        const roll = Math.abs(normal()) % 1;
        const hand = side === 'Left' ? script.left : script.right;
        if (roll < 0.05) script.set(side, null);
        else if (roll < 0.15) script.set(side, { turn: hand?.turn ?? NO_TURN, curl: hand && hand.curl > 0.5 ? 0 : GRIPPED });
        else if (hand) script.set(side, { ...hand, turn: compose(aboutZ(3 * normal()), hand.turn) });
        else script.set(side, open());
      }
      script.hold(1);
    }
    const states = run(script.frames);
    // A hand turns at most about 6 degrees a frame here; a jump would be far more.
    expect(travel(states).biggest).toBeLessThan(12);
    expect(modes(states).size).toBeGreaterThan(2);
  });
});

describe('the feel with one hand', () => {
  it('sensitivity: at 2x a hand turn of 20 degrees turns the cube nearly 40', () => {
    const states = run(new Script().set('Right', gripping()).hold(8).turn('Right', -20, 8).hold(5).frames, { sensitivity: 2, acceleration: false, snap: false });
    // 40, less the dead zone at 2x (4.2) and the moment the gain takes to rise as the hand speeds up; 1x would give 20 at most.
    expect(travel(states).total).toBeGreaterThan(30);
    expect(travel(states).total).toBeLessThan(40 - 4.2);
  });

  it('snap: after the last hand lets go (and a moment more, for a change of hands), the cube eases straight', () => {
    const feel: Feel = { sensitivity: 1, acceleration: false, snap: true };
    const states = run(new Script().set('Right', gripping()).hold(8).turn('Right', -35).hold(3).curl('Right', 0).hold(25).frames, feel);
    const last = states[states.length - 1];
    expect(STRAIGHT_TURNS).toContain(last.view.cube);
    expect(angleBetween(shownCube(last.view, last.view.snap!.startedAt + 1000), IDENTITY)).toBeLessThan(1e-9);
    // Not while the hand still grips, nor at the very moment it lets go.
    const letGo = states.findIndex((s) => !s.hands.Right.grip.gripping);
    expect(states[letGo].view.snap ?? null).toBeNull();
  });

  it('a quick change of hands does not count as letting go: no snap in the middle of hand over hand', () => {
    const feel: Feel = { sensitivity: 1, acceleration: false, snap: true };
    const script = new Script().set('Right', gripping()).hold(8).turn('Right', -35).hold(2);
    // The right hand lets go a moment before the left grips.
    script.curl('Right', 0).hold(6).curl('Left', GRIPPED).hold(8).turn('Left', -10).hold(2);
    const states = run(script.frames, feel);
    expect(states.every((s) => !s.view.snap)).toBe(true);
    expect(travel(states).total).toBeGreaterThan(35 + 10 - 6.01);
  });

  it('one hand held still with shake (about the real tracker\'s), at 2x and at 10x: the cube does not move', () => {
    const normal = seededNormal(8);
    const frames = Array.from({ length: 300 }, (_, i) => shaken(frameAt(i, open(), gripping()), 0.002, normal));
    for (const sensitivity of [2, 10]) {
      const states = run(frames, { sensitivity, acceleration: false, snap: false }, true);
      expect(states.filter((s) => s.mode === 'Right').length).toBeGreaterThan(250);
      expect(travel(states).total).toBe(0);
    }
  });

  it('the feel never changes the grips, nor what the hands are said to be doing: the same frames give the same at every setting', () => {
    const normal = seededNormal(5);
    const script = handOverHand(4, -30).set('Left', gripping()).set('Right', gripping()).hold(8).turn('Right', -40).hold(8);
    const frames = script.frames.map((f) => shaken(f, 0.003, normal));
    const grips = (states: HandsState[]) => states.map((s) => [s.hands.Left.grip, s.hands.Right.grip, s.mode]);
    const base = grips(run(frames, ONE, true));
    for (const feel of [
      { sensitivity: 2.5, acceleration: false, snap: false },
      { sensitivity: 10, acceleration: true, snap: true },
    ]) {
      expect(grips(run(frames, feel, true))).toEqual(base);
    }
  });

  it('none of this can make a move: the grips, the view and the feel do not use the cube engine or a session', () => {
    for (const file of ['pipeline.ts', 'grip.ts', 'view.ts', 'feel.ts', 'quat.ts', 'smoothing.ts', 'palm.ts', 'config.ts']) {
      const code = readFileSync(join(__dirname, file), 'utf8');
      expect(code, file).not.toMatch(/from '\.\.\/(engine|session)/);
    }
  });

  it('uses the grip\'s limits it is given (from calibration): a curl that grips by default does not under stricter ones', () => {
    const frames = new Script().set('Right', { turn: NO_TURN, curl: 0.6 }).hold(10).frames;
    const gripsWith = (grip?: typeof GRIP) => {
      let state = START;
      for (const frame of frames) state = stepHands(state, frame, { smooth: false, feel: ONE, camera: IDENTITY, grip }).state;
      return state.hands.Right.grip.gripping;
    };
    expect(gripsWith()).toBe(true);
    expect(gripsWith({ ...GRIP, enterCurl: 0.9, exitCurl: 0.7 })).toBe(false);
  });
});
