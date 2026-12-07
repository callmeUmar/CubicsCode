import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GRIP, LAYER_GRIP } from './config';
import type { Feel } from './feel';
import { LEFT_HANDED, RIGHT_HANDED, START, stepHands, type HandsState, type Roles, type StepOptions, type Stepped } from './pipeline';
import { IDENTITY, STRAIGHT_TURNS, angleBetween, angleOf, rotate } from './quat';
import { NO_TURN, aboutX, aboutY, aboutZ, compose, seededNormal, shaken, syntheticFrame, type HandPose, type Matrix } from './testing/syntheticHands';
import type { HandsFrame, Side } from './types';
import { shownCube } from './view';

const FRAME = 1000 / 30;
const DEGREE = Math.PI / 180;
const ONE: Feel = { sensitivity: 1, acceleration: false, snap: false };
const GRIPPED = 0.8;

/** One hand: its turn (from the pose where the palms face each other), how curled its fingers are, and its index if not the same. */
interface Hand {
  readonly turn: Matrix;
  readonly curl: number;
  readonly indexCurl?: number;
  /** Moved across the picture (fraction of its width). */
  readonly shift?: number;
}
const gripping = (turn: Matrix = NO_TURN): Hand => ({ turn, curl: GRIPPED });
const open = (turn: Matrix = NO_TURN): Hand => ({ turn, curl: 0 });
/** The layer hand on the cube: middle, ring and little fingers curled, the index free. */
const onCube = (turn: Matrix = NO_TURN): Hand => ({ turn, curl: GRIPPED, indexCurl: 0 });

function frameAt(i: number, left: Hand | null, right: Hand | null): HandsFrame {
  const poses: HandPose[] = [];
  const pose = (side: Side, hand: Hand, x: number, facing: number): HandPose => ({
    side,
    at: { x: x + (hand.shift ?? 0), y: 0.6 },
    turn: compose(hand.turn, aboutY(facing)),
    curl: hand.curl,
    indexCurl: hand.indexCurl,
  });
  if (right) poses.push(pose('Right', right, 0.38, -90));
  if (left) poses.push(pose('Left', left, 0.62, 90));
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
  /** Turn one hand by `degrees` more about an axis of the camera (z: like a steering wheel; x: a roll, top away), over `n` frames. */
  turn(side: Side, degrees: number, n = 10, about: (d: number) => Matrix = aboutZ): this {
    const hand = (side === 'Left' ? this.left : this.right)!;
    for (let k = 1; k <= n; k++) {
      this.set(side, { ...hand, turn: compose(about((degrees * k) / n), hand.turn) });
      this.frames.push(frameAt(this.frames.length, this.left, this.right));
    }
    return this;
  }
  /** Roll one hand's wrist by `degrees` (top away from the user is +), eased, over `n` frames. */
  roll(side: Side, degrees: number, n = 9): this {
    const hand = (side === 'Left' ? this.left : this.right)!;
    for (let k = 1; k <= n; k++) {
      const eased = 0.5 - 0.5 * Math.cos((Math.PI * k) / n);
      this.set(side, { ...hand, turn: compose(aboutX(degrees * eased), hand.turn) });
      this.frames.push(frameAt(this.frames.length, this.left, this.right));
    }
    return this;
  }
  set(side: Side, hand: Hand | null): this {
    if (side === 'Left') this.left = hand;
    else this.right = hand;
    return this;
  }
  curl(side: Side, curl: number): this {
    return this.set(side, { ...(side === 'Left' ? this.left : this.right)!, curl });
  }
}

function steps(frames: readonly HandsFrame[], options: Partial<StepOptions> = {}): Stepped[] {
  let state = START;
  return frames.map((frame) => {
    const stepped = stepHands(state, frame, { smooth: false, feel: ONE, camera: IDENTITY, ...options });
    state = stepped.state;
    return stepped;
  });
}
const run = (frames: readonly HandsFrame[], feel: Feel = ONE, smooth = false, roles?: Roles): HandsState[] =>
  steps(frames, { feel, smooth, roles }).map((s) => s.state);
/** The moves the layer hand made, as the hands made them ("R", "R'", and "R2" for a roll on to a half turn). */
const movesOf = (stepped: readonly Stepped[]) =>
  stepped.flatMap((s) => (s.outcome?.move ? [s.outcome.double ? `${s.outcome.move.replace("'", '')}2` : s.outcome.move] : []));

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

/** Hand over hand with the rotating hand: grip, turn, let go, go back open, grip again, and so on. */
function handOverHand(strokes: number, degrees: number, side: Side = 'Left'): Script {
  const script = new Script();
  for (let s = 0; s < strokes; s++) {
    script.set(side, gripping()).hold(6);
    script.turn(side, degrees).hold(3);
    script.curl(side, 0).hold(8); // lets go
    script.set(side, open()).hold(3); // and goes back to where it started, open
  }
  return script;
}

describe('hand roles: the rotating hand (left) turns the cube', () => {
  it('no hand gripping: the cube stays still, however the hands turn', () => {
    const states = run(new Script().hold(5).turn('Right', -60).turn('Left', 40).frames);
    expect(travel(states).total).toBe(0);
    expect(states.some((s) => s.rotating)).toBe(false);
  });

  it('the left hand gripping: the cube turns with it, the same way on screen', () => {
    const states = run(new Script().set('Left', gripping()).hold(8).turn('Left', -40).hold(5).frames);
    const last = states[states.length - 1];
    expect(states.some((s) => s.rotating)).toBe(true);
    // Steering right (the hand's top to the right, -z in the camera's view) turns the cube clockwise on screen.
    expect(angleOf(last.view.cube) / DEGREE).toBeGreaterThan(40 - 3.01);
    expect(rotate(last.view.cube, { x: 1, y: 0, z: 0 }).y).toBeLessThan(0);
  });

  it('the right hand never turns the cube: gripping with all its fingers or on the cube, turning about any axis', () => {
    for (const hand of [gripping(), onCube()]) {
      for (const about of [aboutX, aboutY, aboutZ]) {
        const states = run(new Script().set('Right', hand).hold(10).turn('Right', -60, 15, about).hold(10).frames);
        expect(travel(states).total).toBe(0);
        expect(states.some((s) => s.rotating)).toBe(false);
      }
    }
  });

  it('hand over hand with the left hand alone: each stroke adds up, without a jump, and without end', () => {
    const states = run(handOverHand(12, -30).frames);
    const { total, biggest } = travel(states);
    // Twelve strokes of 30 degrees: 360 degrees in all, less the dead zone at the end of each stroke.
    expect(total).toBeGreaterThan(360 - 12 * 3.01);
    expect(total).toBeLessThan(360 + 0.01);
    expect(biggest).toBeLessThan(3.01);
    expect(rotate(states[states.length - 1].view.cube, { x: 0, y: 0, z: 1 }).z).toBeCloseTo(1, 9);
  });

  it('a false release mid-turn (fingers open for a moment): the hand keeps its grip and the cube goes on without a jump', () => {
    const script = new Script().set('Left', gripping()).hold(8).turn('Left', -30);
    script.curl('Left', 0.1).turn('Left', -6, 2).curl('Left', GRIPPED).turn('Left', -30).hold(5);
    const states = run(script.frames);
    for (const s of states.slice(12)) expect(s.grips.Left.gripping).toBe(true);
    const { total, biggest } = travel(states);
    expect(biggest).toBeLessThan(3.01);
    // The 6 degrees turned while the grip was in doubt do not count; the rest does.
    expect(total).toBeGreaterThan(60 - 6 - 3.01);
    expect(total).toBeLessThan(60 - 6 + 0.01);
  });

  it('gripping again at a different angle: the hand starts from where it now is', () => {
    const script = new Script().set('Left', gripping()).hold(8).turn('Left', -30).hold(3);
    script.curl('Left', 0).hold(8).set('Left', open(aboutZ(40))).hold(3).curl('Left', GRIPPED).hold(6).turn('Left', -20).hold(3);
    const states = run(script.frames);
    const { total, biggest } = travel(states);
    expect(biggest).toBeLessThan(3.01);
    // -30, then -20: 50 in all, the same way.
    expect(total).toBeGreaterThan(50 - 6.01);
    expect(total).toBeLessThan(50 + 0.01);
    expect(angleOf(states[states.length - 1].view.cube) / DEGREE).toBeCloseTo(total, 6);
  });

  it('whatever the hands do, gripping, letting go, turning or leaving the picture, the cube never jumps', () => {
    const normal = seededNormal(21);
    const script = new Script();
    for (let k = 0; k < 120; k++) {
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
    expect(states.some((s) => s.rotating)).toBe(true);
  });
});

describe('hand roles: the layer hand (right) turns the right layer', () => {
  const rolled = (degrees: number, hand: Hand = onCube()) => new Script().set('Right', hand).hold(12).roll('Right', degrees).hold(8);

  it('on the cube (middle, ring and little fingers curled), a roll of the wrist top away is R, towards you R\'', () => {
    expect(movesOf(steps(rolled(90).frames))).toEqual(['R']);
    expect(movesOf(steps(rolled(-90).frames))).toEqual(["R'"]);
    // On to about 180 degrees: R2.
    expect(movesOf(steps(new Script().set('Right', onCube()).hold(12).roll('Right', 180, 12).hold(8).frames))).toEqual(['R', 'R2']);
  });

  it('the index finger plays no part: free or curled, the roll is the same', () => {
    expect(movesOf(steps(rolled(90, { turn: NO_TURN, curl: GRIPPED, indexCurl: 1 }).frames))).toEqual(['R']);
  });

  it('with the fingers only slightly bent (off the cube), a roll is no move', () => {
    const states = steps(rolled(90, { turn: NO_TURN, curl: 0.25, indexCurl: 0 }).frames);
    expect(movesOf(states)).toEqual([]);
    expect(states.every((s) => !s.state.grips.Right.gripping)).toBe(true);
  });

  it('the left hand turning the cube, about any axis, while the right hand stays still on the cube, is no move', () => {
    for (const about of [aboutX, aboutY, aboutZ]) {
      const script = new Script().set('Right', onCube()).set('Left', gripping()).hold(12).turn('Left', 90, 15, about).hold(10);
      const stepped = steps(script.frames);
      expect(movesOf(stepped)).toEqual([]);
      expect(travel(stepped.map((s) => s.state)).total).toBeGreaterThan(80);
    }
  });

  it('the left hand alone, rolling as for R, turns the cube and makes no move', () => {
    const stepped = steps(new Script().set('Left', gripping()).hold(12).roll('Left', 90).hold(8).frames);
    expect(movesOf(stepped)).toEqual([]);
    expect(travel(stepped.map((s) => s.state)).total).toBeGreaterThan(80);
  });

  it('the layer hand moving across the picture on the cube, without rolling, is no move', () => {
    const script = new Script().set('Right', onCube()).hold(12);
    for (let k = 1; k <= 15; k++) script.set('Right', { ...onCube(), shift: (-0.2 * k) / 15 }).hold(1);
    expect(movesOf(steps(script.hold(10).frames))).toEqual([]);
  });

  it('with shake about the real tracker\'s, and smoothing, a roll is still one move, and a still hand none', () => {
    const normal = seededNormal(3);
    const frames = rolled(90).hold(60).frames.map((f) => shaken(f, 0.002, normal));
    expect(movesOf(steps(frames, { smooth: true }))).toEqual(['R']);
    const still = new Script().set('Right', onCube()).set('Left', gripping()).hold(300).frames.map((f) => shaken(f, 0.003, normal));
    expect(movesOf(steps(still, { smooth: true }))).toEqual([]);
  });

  it('uses the limits it is given (from calibration): a hand on the cube by default is not under stricter ones', () => {
    const frames = rolled(90, { turn: NO_TURN, curl: 0.65, indexCurl: 0 }).frames;
    expect(movesOf(steps(frames))).toEqual(['R']);
    expect(movesOf(steps(frames, { layerGrip: { ...LAYER_GRIP, enterCurl: 0.8, exitCurl: 0.6 } }))).toEqual([]);
  });
});

describe('"Swap hands" (left-handed): the right hand turns the cube, the left hand turns layers', () => {
  it('the right hand gripping turns the cube; the left hand never does', () => {
    const turned = run(new Script().set('Right', gripping()).hold(8).turn('Right', -40).hold(5).frames, ONE, false, LEFT_HANDED);
    expect(travel(turned).total).toBeGreaterThan(40 - 3.01);
    const still = run(new Script().set('Left', gripping()).hold(8).turn('Left', -40).hold(5).frames, ONE, false, LEFT_HANDED);
    expect(travel(still).total).toBe(0);
  });

  it('a roll of the left wrist on the cube makes the move (top away: R); the right hand\'s does not', () => {
    const left = new Script().set('Left', onCube()).hold(12).roll('Left', 90).hold(8).frames;
    expect(movesOf(steps(left, { roles: LEFT_HANDED }))).toEqual(['R']);
    expect(movesOf(steps(left, { roles: RIGHT_HANDED }))).toEqual([]);
    const right = new Script().set('Right', onCube()).hold(12).roll('Right', 90).hold(8).frames;
    expect(movesOf(steps(right, { roles: LEFT_HANDED }))).toEqual([]);
  });
});

describe('the feel', () => {
  it('sensitivity: at 2x a hand turn of 20 degrees turns the cube nearly 40', () => {
    const states = run(new Script().set('Left', gripping()).hold(8).turn('Left', -20, 8).hold(5).frames, { sensitivity: 2, acceleration: false, snap: false });
    // 40, less the dead zone at 2x (4.2) and the moment the gain takes to rise as the hand speeds up; 1x would give 20 at most.
    expect(travel(states).total).toBeGreaterThan(30);
    expect(travel(states).total).toBeLessThan(40 - 4.2);
  });

  it('snap: after the left hand lets go (and a moment more, for a quick re-grip), the cube eases straight', () => {
    const feel: Feel = { sensitivity: 1, acceleration: false, snap: true };
    const states = run(new Script().set('Left', gripping()).hold(8).turn('Left', -35).hold(3).curl('Left', 0).hold(25).frames, feel);
    const last = states[states.length - 1];
    expect(STRAIGHT_TURNS).toContain(last.view.cube);
    expect(angleBetween(shownCube(last.view, last.view.snap!.startedAt + 1000), IDENTITY)).toBeLessThan(1e-9);
    // Not while the hand still grips, nor at the very moment it lets go.
    const letGo = states.findIndex((s) => !s.grips.Left.gripping);
    expect(states[letGo].view.snap ?? null).toBeNull();
  });

  it('the right hand on the cube does not keep the hold: once the left hand lets go, the cube snaps straight', () => {
    const feel: Feel = { sensitivity: 1, acceleration: false, snap: true };
    const script = new Script().set('Right', onCube()).set('Left', gripping()).hold(8).turn('Left', -35).hold(3).curl('Left', 0).hold(25);
    const last = run(script.frames, feel).at(-1)!;
    expect(last.grips.Right.gripping).toBe(true);
    expect(STRAIGHT_TURNS).toContain(last.view.cube);
    expect(last.view.snap).toBeTruthy();
  });

  it('a quick re-grip does not count as letting go: no snap in the middle of hand over hand', () => {
    const feel: Feel = { sensitivity: 1, acceleration: false, snap: true };
    const script = new Script().set('Left', gripping()).hold(8).turn('Left', -35).hold(2);
    script.curl('Left', 0).hold(3).curl('Left', GRIPPED).hold(8).turn('Left', -10).hold(2);
    const states = run(script.frames, feel);
    expect(states.every((s) => !s.view.snap)).toBe(true);
    expect(travel(states).total).toBeGreaterThan(35 + 10 - 6.01);
  });

  it('a hand held still with shake (about the real tracker\'s), at 2x and at 10x: the cube does not visibly move', () => {
    // Over ten seconds, at 2x the cube may creep a degree or so, depending on the shake (either hand alike); at 10x not at all.
    for (const [roles, left, right] of [
      [RIGHT_HANDED, gripping(), open()],
      [LEFT_HANDED, open(), gripping()],
    ] as const) {
      for (let seed = 1; seed <= 6; seed++) {
        const normal = seededNormal(seed);
        const frames = Array.from({ length: 300 }, (_, i) => shaken(frameAt(i, left, right), 0.002, normal));
        for (const sensitivity of [2, 10]) {
          const states = run(frames, { sensitivity, acceleration: false, snap: false }, true, roles);
          expect(states.filter((s) => s.rotating).length).toBeGreaterThan(250);
          const { total, biggest } = travel(states);
          expect(total).toBeLessThan(sensitivity === 2 ? 2 : 0.01);
          expect(biggest).toBeLessThan(0.5);
        }
      }
    }
  });

  it('the feel never changes the grips nor the layer turns: the same frames give the same at every setting', () => {
    const normal = seededNormal(5);
    const script = handOverHand(4, -30).set('Right', onCube()).hold(12).roll('Right', 90).hold(10).roll('Right', -90).hold(10);
    const frames = script.frames.map((f) => shaken(f, 0.003, normal));
    const seen = (feel: Feel) => {
      const stepped = steps(frames, { feel, smooth: true });
      return { grips: stepped.map((s) => [s.state.grips.Left, s.state.grips.Right]), moves: movesOf(stepped) };
    };
    const base = seen(ONE);
    expect(base.moves).toEqual(['R']);
    for (const feel of [
      { sensitivity: 2.5, acceleration: false, snap: false },
      { sensitivity: 10, acceleration: true, snap: true },
    ]) {
      expect(seen(feel)).toEqual(base);
    }
  });

  it('none of this can make a move itself: hand mode\'s logic does not use the cube engine or a session', () => {
    for (const file of ['pipeline.ts', 'grip.ts', 'twist.ts', 'roles.ts', 'calibration.ts', 'view.ts', 'feel.ts', 'quat.ts', 'smoothing.ts', 'palm.ts', 'config.ts']) {
      const code = readFileSync(join(__dirname, file), 'utf8');
      expect(code, file).not.toMatch(/from '\.\.\/(engine|session)/);
    }
  });

  it('uses the rotating hand\'s grip limits it is given (from calibration): a curl that grips by default does not under stricter ones', () => {
    const frames = new Script().set('Left', { turn: NO_TURN, curl: 0.6 }).hold(10).frames;
    const gripsWith = (grip?: typeof GRIP) => steps(frames, { grip })[frames.length - 1].state.grips.Left.gripping;
    expect(gripsWith()).toBe(true);
    expect(gripsWith({ ...GRIP, enterCurl: 0.9, exitCurl: 0.7 })).toBe(false);
  });
});
