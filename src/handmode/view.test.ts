import { describe, expect, it } from 'vitest';
import { IDENTITY, angleBetween, angleOf, fromAxes, fromAxisAngle, inverse, mul, rotate, type Quat } from './quat';
import { NO_TURN, aboutX, aboutY, aboutZ, compose, holdingPoses, syntheticFrame, type HandPose, type Matrix } from './testing/syntheticHands';
import type { HandsFrame, Point } from './types';
import { ONE_TO_ONE, STRAIGHT, describeAxis, handsRotation, holdAxes, shownCube, stepView, toScreen, turnSinceHold, type ViewInput, type ViewSettings, type ViewState } from './view';
import { deadZoneFor, gainAt } from './feel';
import { STRAIGHT_TURNS, nearestStraight, slerp } from './quat';
import { seededNormal } from './testing/syntheticHands';

const X = { x: 1, y: 0, z: 0 };
const Y = { x: 0, y: 1, z: 0 };
const Z = { x: 0, y: 0, z: 1 };
const deg = (d: number) => (d * Math.PI) / 180;

/** A matrix of syntheticHands as a quaternion: its columns are where x, y and z go. */
const quatOf = (m: Matrix): Quat =>
  fromAxes({ x: m[0][0], y: m[1][0], z: m[2][0] }, { x: m[0][1], y: m[1][1], z: m[2][1] }, { x: m[0][2], y: m[1][2], z: m[2][2] });

/** The hold of holdingPoses with both hands turned together by `turn` (in the camera's coordinates). */
function heldFrame(turn: Matrix = NO_TURN, t = 0, options: Parameters<typeof holdingPoses>[0] = {}): HandsFrame {
  const turned = holdingPoses(options).map((pose): HandPose => ({ ...pose, turn: compose(turn, pose.turn ?? NO_TURN) }));
  return syntheticFrame(t, ...turned);
}

function expectPoint(actual: Point, expected: Point, digits = 9) {
  expect(actual.x).toBeCloseTo(expected.x, digits);
  expect(actual.y).toBeCloseTo(expected.y, digits);
  expect(actual.z).toBeCloseTo(expected.z, digits);
}

/** Following exactly (no dead zone), with the glitch limit at 40 degrees, whatever config.ts says. */
const EXACT = { maxStepDegrees: 40, deadZoneDegrees: 0 };
const step = (view: ViewState, input: ViewInput, settings = EXACT) => stepView(view, input, settings);

const hold = (hands: Quat | null, camera: Quat = IDENTITY, steady = true): ViewInput => ({ holding: true, steady, hands, camera });
const letGo: ViewInput = { holding: false, steady: false, hands: null, camera: IDENTITY };

/** The view after holding: the hands at `from`, then at each of `to`. */
function follow(from: Matrix, to: readonly Matrix[], camera: Quat = IDENTITY, start: ViewState = STRAIGHT): ViewState {
  let view = step(start, hold(handsRotation(heldFrame(from)), camera));
  for (const turn of to) view = step(view, hold(handsRotation(heldFrame(turn)), camera));
  return view;
}

/** A turn of the hands, split into steps that no glitch check would refuse. */
const inSteps = (turn: (degrees: number) => Matrix, degrees: number, steps = 9) => Array.from({ length: steps }, (_, i) => turn(((i + 1) * degrees) / steps));

describe("the hold's frame", () => {
  it('runs across from the right palm to the left one, up the fingers, and out towards the camera', () => {
    const axes = holdAxes(heldFrame())!;
    // The user's right hand is on the camera picture's left: across points to the picture's right.
    expectPoint(axes.across, X);
    // Fingers up (the picture's y runs down), leaning a little away from the camera as the synthetic hand's do.
    expect(axes.up.y).toBeLessThan(-0.99);
    expect(axes.up.x).toBeCloseTo(0, 9);
    expect(axes.out.z).toBeLessThan(-0.99);
    // At right angles and right-handed.
    expect(Math.abs(axes.across.x * axes.up.x + axes.across.y * axes.up.y + axes.across.z * axes.up.z)).toBeLessThan(1e-12);
  });

  it('turns exactly as the hands turn together', () => {
    const start = handsRotation(heldFrame())!;
    const turns: Matrix[] = [aboutZ(90), aboutZ(-90), aboutY(60), aboutY(-75), aboutX(90), aboutX(-45), compose(aboutZ(30), aboutX(45)), compose(aboutY(20), compose(aboutX(-30), aboutZ(70)))];
    for (const turn of turns) {
      const now = handsRotation(heldFrame(turn))!;
      expect(angleBetween(mul(now, inverse(start)), quatOf(turn))).toBeLessThan(1e-9);
    }
  });

  it('is the same whether the palms are straight or tilted towards the camera, and wherever the hands are', () => {
    // Relative mode only uses its changes, so its starting value does not matter; but the changes must be the same.
    for (const options of [{ tilt: 40 }, { gap: 0.4 }, { distance: 1.5 }]) {
      const start = handsRotation(heldFrame(NO_TURN, 0, options))!;
      const now = handsRotation(heldFrame(aboutZ(-90), 0, options))!;
      expect(angleBetween(mul(now, inverse(start)), quatOf(aboutZ(-90)))).toBeLessThan(1e-9);
    }
  });

  it('is not given by one hand, by palms that face the same way, or when the fingers are too close to the line between the palms', () => {
    const [right, left] = holdingPoses();
    expect(holdAxes(syntheticFrame(0, right))).toBeNull();
    expect(holdAxes(syntheticFrame(0, { ...right, turn: NO_TURN }, { ...left, turn: NO_TURN }))).toBeNull();
    // Fingers at right angles to the line between the palms pass any spread below 1, and none above.
    expect(holdAxes(heldFrame(), { minFingerSpread: 0.99 })).not.toBeNull();
    expect(holdAxes(heldFrame(), { minFingerSpread: 1.01 })).toBeNull();
  });
});

describe('the cube on screen', () => {
  it('turns with the hands as the user sees them: a steering wheel turned right turns it clockwise', () => {
    // Steering right: the left hand (on the picture's right, +x) goes up (-y): -90 degrees about the camera's z.
    const view = follow(NO_TURN, inSteps(aboutZ, -90));
    // Clockwise on screen: its right side goes down.
    expectPoint(rotate(view.cube, X), { x: 0, y: -1, z: 0 });
    expectPoint(rotate(view.cube, Z), Z);
  });

  it('turns its right face towards the user when the right hand comes towards them', () => {
    // The right hand (on the picture's left, -x) comes towards the user, away from the camera (+z): +90 about the camera's y.
    const view = follow(NO_TURN, inSteps(aboutY, 90));
    // On screen, the cube's right side (+x) comes out of the screen (+z).
    expectPoint(rotate(view.cube, X), Z);
    expectPoint(rotate(view.cube, Y), Y);
  });

  it('tips its top towards the user when the fingers tip towards them', () => {
    // Fingers (up, -y) tip towards the user, away from the camera (+z): -90 about the camera's x.
    const view = follow(NO_TURN, inSteps(aboutX, -90));
    expectPoint(rotate(view.cube, Y), Z);
    expectPoint(rotate(view.cube, X), X);
  });

  it("turns about the screen's own directions when the mouse has moved the camera", () => {
    // The site's default camera, looking at U, F and R from up, right and in front.
    const eye = { x: 0.62, y: 0.55, z: 0.86 };
    const back = (() => {
      const n = Math.hypot(eye.x, eye.y, eye.z);
      return { x: eye.x / n, y: eye.y / n, z: eye.z / n };
    })();
    const right = (() => {
      const r = { x: back.z, y: 0, z: -back.x };
      const n = Math.hypot(r.x, r.z);
      return { x: r.x / n, y: 0, z: r.z / n };
    })();
    const up = { x: back.y * right.z - back.z * right.y, y: back.z * right.x - back.x * right.z, z: back.x * right.y - back.y * right.x };
    const camera = fromAxes(right, up, back);
    const view = follow(NO_TURN, inSteps(aboutZ, -90), camera);
    // The line of sight stays put; the screen's right goes to the screen's down.
    expectPoint(rotate(view.cube, back), back);
    expectPoint(rotate(view.cube, right), { x: -up.x, y: -up.y, z: -up.z });
  });

  it('is relative: only the change since the hold began counts, from wherever the hands and the cube were', () => {
    const startCube = fromAxisAngle({ x: 1, y: 2, z: 3 }, deg(50));
    const startHands = compose(aboutY(30), aboutX(-20));
    const view = follow(startHands, inSteps((d) => compose(aboutZ(d), startHands), -60), IDENTITY, { cube: startCube, hold: null, grip: null });
    expect(angleBetween(view.cube, mul(toScreen(quatOf(aboutZ(-60))), startCube))).toBeLessThan(1e-9);
  });

  it('does not move when the hold begins, however the hands are turned', () => {
    const view = step(STRAIGHT, hold(handsRotation(heldFrame(compose(aboutY(50), aboutZ(80))))));
    expect(view.cube).toEqual(IDENTITY);
    expect(view.grip).not.toBeNull();
  });

  it('freezes when the user lets go, and picks up from where the hands are when they take hold again', () => {
    let view = follow(NO_TURN, inSteps(aboutZ, -45));
    const frozen = view.cube;
    view = step(view, letGo);
    expect(view.cube).toBe(frozen);
    expect(view.hold).toBeNull();
    // Hands far from where they were: taking hold does not move the cube...
    view = step(view, hold(handsRotation(heldFrame(aboutY(70)))));
    expect(view.cube).toBe(frozen);
    // ...and from then on only the change counts.
    view = step(view, hold(handsRotation(heldFrame(compose(aboutZ(-10), aboutY(70))))));
    expect(angleBetween(view.cube, mul(toScreen(quatOf(aboutZ(-10))), frozen))).toBeLessThan(1e-9);
  });

  it('stays still while the hold is unsteady (about to be let go) or the hands cannot be read, then goes on without a jump', () => {
    let view = follow(NO_TURN, inSteps(aboutZ, -30));
    const before = view.cube;
    view = step(view, hold(handsRotation(heldFrame(aboutZ(-60))), IDENTITY, false));
    expect(view.cube).toBe(before);
    view = step(view, hold(null));
    expect(view.cube).toBe(before);
    expect(view.hold).not.toBeNull();
    // Steady again at -70: no jump; then -80 turns it 10 more.
    view = step(view, hold(handsRotation(heldFrame(aboutZ(-70)))));
    expect(view.cube).toBe(before);
    view = step(view, hold(handsRotation(heldFrame(aboutZ(-80)))));
    expect(angleBetween(view.cube, mul(toScreen(quatOf(aboutZ(-10))), before))).toBeLessThan(1e-9);
  });

  it('takes a jump of the hands between two frames as a glitch: the cube stays and goes on from there', () => {
    let view = follow(NO_TURN, [aboutZ(-10)]);
    const before = view.cube;
    view = step(view, hold(handsRotation(heldFrame(aboutZ(-10 - 45)))));
    expect(view.cube).toBe(before);
    view = step(view, hold(handsRotation(heldFrame(aboutZ(-10 - 45 - 5)))));
    expect(angleBetween(view.cube, mul(toScreen(quatOf(aboutZ(-5))), before))).toBeLessThan(1e-9);
    // Just under the limit is a movement.
    const moved = step(view, hold(handsRotation(heldFrame(aboutZ(-10 - 45 - 5 - 39)))));
    expect(angleBetween(moved.cube, mul(toScreen(quatOf(aboutZ(-39))), view.cube))).toBeLessThan(1e-9);
  });

  it('keeps the camera of the start of the hold, so moving the mouse during a hold does not swing the cube', () => {
    const tilted = fromAxisAngle(Y, deg(40));
    let view = step(STRAIGHT, hold(handsRotation(heldFrame()), IDENTITY));
    view = step(view, hold(handsRotation(heldFrame(aboutZ(-20))), tilted));
    expect(angleBetween(view.cube, toScreen(quatOf(aboutZ(-20))))).toBeLessThan(1e-9);
  });

  it('says how far and which way it has turned since the hold began', () => {
    expect(turnSinceHold(STRAIGHT)).toBeNull();
    const steering = turnSinceHold(follow(NO_TURN, inSteps(aboutZ, -90)))!;
    expect(steering.degrees).toBeCloseTo(90, 6);
    expectPoint(steering.axis!, { x: 0, y: 0, z: -1 });
    expect(describeAxis(steering.axis!)).toBe('like a steering wheel');
    expect(describeAxis(turnSinceHold(follow(NO_TURN, inSteps(aboutY, 60)))!.axis!)).toBe('turning left or right');
    expect(describeAxis(turnSinceHold(follow(NO_TURN, inSteps(aboutX, -60)))!.axis!)).toBe('tipping towards you or away');
    // Measured on screen, also with the camera moved and the cube already turned.
    const camera = fromAxisAngle({ x: -1, y: 1, z: 0 }, deg(35));
    const turned = turnSinceHold(follow(NO_TURN, inSteps(aboutZ, -90), camera, { cube: fromAxisAngle(X, deg(30)), hold: null, grip: null }))!;
    expect(turned.degrees).toBeCloseTo(90, 6);
    expectPoint(turned.axis!, { x: 0, y: 0, z: -1 });
  });

  it('trails the hands by the dead zone: still for less, just close enough for more', () => {
    const settings = { maxStepDegrees: 40, deadZoneDegrees: 2 };
    let view = step(STRAIGHT, hold(handsRotation(heldFrame())), settings);
    // Shaking within 2 degrees either way: not moved at all.
    for (const d of [1.5, -1.9, 0.8, -1.2, 1.99]) view = step(view, hold(handsRotation(heldFrame(aboutZ(d)))), settings);
    expect(view.cube).toEqual(IDENTITY);
    // A 30-degree turn: the cube turns 28, the same way, and stays 2 short.
    for (const turn of inSteps(aboutZ, -30, 6)) view = step(view, hold(handsRotation(heldFrame(turn))), settings);
    const target = toScreen(quatOf(aboutZ(-30)));
    expect(angleOf(view.cube) / (Math.PI / 180)).toBeCloseTo(28, 9);
    expect(angleBetween(view.cube, target) / (Math.PI / 180)).toBeCloseTo(2, 9);
    expectPoint(rotate(view.cube, Z), Z);
    // Coming back by less than the dead zone does not move it back.
    const settled = view.cube;
    view = step(view, hold(handsRotation(heldFrame(aboutZ(-28.5)))), settings);
    expect(view.cube).toBe(settled);
  });

  it("follows config.ts's own settings by default", () => {
    let view = stepView(STRAIGHT, hold(handsRotation(heldFrame())));
    for (const turn of inSteps(aboutZ, -90)) view = stepView(view, hold(handsRotation(heldFrame(turn))));
    const turned = turnSinceHold(view)!.degrees;
    expect(turned).toBeGreaterThan(85);
    expect(turned).toBeLessThanOrEqual(90);
  });
});

describe('sensitivity, acceleration and snapping (M1.5)', () => {
  const FRAME = 1000 / 30;
  const settingsWith = (given: Partial<ViewSettings>): Partial<ViewSettings> => ({ ...ONE_TO_ONE, deadZoneDegrees: 0, ...given });
  /** Hold with the hands at each of `turns` in turn, a frame apart; the view after each. */
  function holdThrough(turns: readonly Matrix[], settings: Partial<ViewSettings>, start: ViewState = STRAIGHT, t0 = 0): ViewState[] {
    let view = start;
    return turns.map((turn, i) => (view = stepView(view, { holding: true, steady: true, hands: handsRotation(heldFrame(turn))!, camera: IDENTITY, t: t0 + i * FRAME }, settings)));
  }
  const cubeTurn = (view: ViewState) => angleOf(view.cube) / (Math.PI / 180);

  it('a gain of 3 turns the cube three times as far as the hands, the same way', () => {
    const views = holdThrough([NO_TURN, ...inSteps(aboutZ, -20, 10)], settingsWith({ gain: () => 3 }));
    expect(angleBetween(views[views.length - 1].cube, toScreen(quatOf(aboutZ(-60))))).toBeLessThan(1e-9);
  });

  it("the gain follows the hands' speed: slow turns 1:1, fast ones amplified", () => {
    const settings = settingsWith({ gain: (speed) => (speed > 50 ? 4 : 1) });
    // 0.5 degrees a frame is 15 degrees a second.
    const slow = holdThrough([NO_TURN, ...inSteps(aboutZ, -6, 12)], settings);
    expect(cubeTurn(slow[slow.length - 1])).toBeCloseTo(6, 6);
    // 4 degrees a frame is 120 degrees a second.
    const fast = holdThrough([NO_TURN, ...inSteps(aboutZ, -20, 5)], settings);
    expect(cubeTurn(fast[fast.length - 1])).toBeCloseTo(80, 6);
  });

  it('at 10x, shake (hands wobbling but not going anywhere) never builds up: the cube ends where the hands are, 1:1', () => {
    const normal = seededNormal(11);
    const wobble = Array.from({ length: 300 }, () => compose(aboutX(0.15 * normal()), compose(aboutY(0.15 * normal()), aboutZ(0.15 * normal()))));
    const turns = [NO_TURN, ...wobble];
    const views = holdThrough(turns, settingsWith({ gain: (speed) => gainAt(speed, { sensitivity: 10, acceleration: false, snap: false }) }));
    const last = views[views.length - 1];
    const handsNow = mul(handsRotation(heldFrame(turns[turns.length - 1]))!, inverse(handsRotation(heldFrame(NO_TURN))!));
    expect(angleBetween(last.cube, toScreen(handsNow))).toBeLessThan(1e-6);
  });

  it('the dead zone for a sensitivity keeps the cube still where 1x\'s would let amplified shake through', () => {
    // Shake of 1.2 degrees each way at a gain of 5 swings where the hands put the cube by 6 degrees.
    const shake = Array.from({ length: 40 }, (_, i) => aboutZ(i % 2 ? 1.2 : 0));
    const scaled = holdThrough([NO_TURN, ...shake], settingsWith({ gain: () => 5, deadZoneDegrees: deadZoneFor({ sensitivity: 5, acceleration: false, snap: false }) }));
    for (const view of scaled) expect(view.cube).toEqual(IDENTITY);
    const unscaled = holdThrough([NO_TURN, ...shake], settingsWith({ gain: () => 5, deadZoneDegrees: deadZoneFor({ sensitivity: 1, acceleration: false, snap: false }) }));
    expect(unscaled.some((view) => angleOf(view.cube) > 0)).toBe(true);
  });

  it('with acceleration, a slow turn stays 1:1 and a fast one is amplified, up to the sensitivity and no more', () => {
    const settings = settingsWith({ gain: (speed) => gainAt(speed, { sensitivity: 10, acceleration: true, snap: false }) });
    const slow = holdThrough([NO_TURN, ...inSteps(aboutZ, -15, 30)], settings);
    expect(cubeTurn(slow[slow.length - 1])).toBeCloseTo(15, 6);
    const fast = holdThrough([NO_TURN, ...inSteps(aboutZ, -15, 3)], settings);
    const turned = cubeTurn(fast[fast.length - 1]);
    expect(turned).toBeGreaterThan(3 * 15);
    expect(turned).toBeLessThanOrEqual(10 * 15);
  });

  describe('snapping straight on letting go', () => {
    const snapping = settingsWith({ snap: true, snapMs: 150 });
    const release = (view: ViewState, t: number, settings = snapping) => stepView(view, { holding: false, steady: false, hands: null, camera: IDENTITY, t }, settings);
    const heldAt = (degrees: number) => {
      const views = holdThrough([NO_TURN, ...inSteps(aboutZ, degrees, 6)], snapping);
      return views[views.length - 1];
    };

    it('eases to the nearest straight orientation in snapMs', () => {
      const held = heldAt(-35);
      const let_ = release(held, 1000);
      expect(let_.cube).toBe(nearestStraight(held.cube));
      expect(angleBetween(let_.cube, IDENTITY)).toBeLessThan(1e-9);
      expect(angleBetween(shownCube(let_, 1000, 150), held.cube)).toBeLessThan(1e-9);
      expect(angleBetween(shownCube(let_, 1075, 150), slerp(held.cube, IDENTITY, 0.5))).toBeLessThan(1e-9);
      expect(shownCube(let_, 1150, 150)).toBe(let_.cube);
      expect(shownCube(let_, 5000, 150)).toBe(let_.cube);
      // Past 45 degrees the nearest is the next quarter turn.
      const further = release(heldAt(-60), 1000);
      expect(angleBetween(further.cube, toScreen(quatOf(aboutZ(-90))))).toBeLessThan(1e-9);
      expect(STRAIGHT_TURNS).toContain(further.cube);
    });

    it('moves on steadily, never back', () => {
      const let_ = release(heldAt(-35), 0);
      const shown = [0, 25, 50, 75, 100, 125, 150].map((t) => shownCube(let_, t, 150));
      for (let i = 1; i < shown.length; i++) expect(angleBetween(shown[i], let_.cube)).toBeLessThanOrEqual(angleBetween(shown[i - 1], let_.cube) + 1e-12);
    });

    it('taking hold again during a snap starts from where the cube is shown, without a jump', () => {
      const let_ = release(heldAt(-35), 1000);
      const midway = shownCube(let_, 1075, 150);
      const again = stepView(let_, { holding: true, steady: true, hands: handsRotation(heldFrame(aboutZ(20)))!, camera: IDENTITY, t: 1075 }, snapping);
      expect(angleBetween(again.cube, midway)).toBeLessThan(1e-12);
      expect(again.snap ?? null).toBeNull();
      expect(angleBetween(again.hold!.startCube, midway)).toBeLessThan(1e-12);
    });

    it('does nothing with snap off, and never while holding', () => {
      const held = heldAt(-35);
      const kept = release(held, 1000, settingsWith({ snap: false }));
      expect(kept.cube).toBe(held.cube);
      expect(kept.snap ?? null).toBeNull();
      expect(held.snap ?? null).toBeNull();
      expect(angleOf(held.cube)).toBeGreaterThan(0.5);
    });
  });
});
