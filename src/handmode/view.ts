/**
 * The cube follows the hold: turning both hands together turns the cube on
 * screen, as if it were held. Display only: it never makes a move. Pure.
 *
 * The hold's frame is three directions at right angles, fixed to the two hands
 * together as if to the cube between them:
 *   across  from the right palm to the left one: the right palm's direction
 *           minus the left's, since the two face each other;
 *   up      where the fingers point (wrist to middle knuckle, both hands
 *           added), less any part along `across`;
 *   out     across × up.
 * They are in the camera's coordinates (x to the right of the camera's own
 * picture, y down, z away from the camera). Only directions are used, never
 * the hands' depth.
 *
 * Relative: when the cube starts following, the hands' frame and the cube's
 * rotation are kept; from then on the cube is turned by the change in the
 * hands' frame since. Letting go freezes the cube where it is.
 *
 * From the camera to the screen: the person faces the screen, with the webcam
 * above it. Their right is the camera picture's left (-x), their up is the
 * picture's up (-y), and towards them is away from the camera (+z). On screen
 * right is +x, up is +y and out of the screen, towards them, is +z. The two are
 * a half turn about z apart, so a turn of the hands becomes the same turn on
 * screen with its x and y reversed. The cube then turns as the hands do, seen
 * from where the person sits.
 */
import { VIEW } from './config';
import { cross, dot, handNormal, inPixels, unit } from './palm';
import { IDENTITY, angleBetween, angleOf, axisOf, fromAxes, inverse, mul, nearestStraight, normalize, scaleTurn, slerp, type Quat } from './quat';
import { LANDMARK, type HandsFrame, type Point, type TrackedHand } from './types';

export interface HoldAxes {
  readonly across: Point;
  readonly up: Point;
  readonly out: Point;
}

/** Wrist to middle knuckle, from the same landmarks as the palm's direction (world ones if there are any). */
function fingers(hand: TrackedHand, width: number, height: number): Point {
  const points = hand.world.length > LANDMARK.MIDDLE_KNUCKLE ? hand.world : hand.image.map((p) => inPixels(p, width, height));
  const wrist = points[LANDMARK.WRIST];
  const knuckle = points[LANDMARK.MIDDLE_KNUCKLE];
  const along = unit({ x: knuckle.x - wrist.x, y: knuckle.y - wrist.y, z: knuckle.z - wrist.z });
  return along ?? { x: 0, y: 0, z: 0 };
}

/** The hold's frame (see above), or null if this frame does not give one. */
export function holdAxes(frame: HandsFrame, settings: { readonly minFingerSpread: number } = VIEW): HoldAxes | null {
  const right = frame.hands.find((hand) => hand.side === 'Right');
  const left = frame.hands.find((hand) => hand.side === 'Left');
  if (!right || !left) return null;
  const nRight = handNormal(right, frame.width, frame.height);
  const nLeft = handNormal(left, frame.width, frame.height);
  if (!nRight || !nLeft) return null;
  const across = unit({ x: nRight.x - nLeft.x, y: nRight.y - nLeft.y, z: nRight.z - nLeft.z });
  if (!across) return null;
  const fRight = fingers(right, frame.width, frame.height);
  const fLeft = fingers(left, frame.width, frame.height);
  const f = { x: fRight.x + fLeft.x, y: fRight.y + fLeft.y, z: fRight.z + fLeft.z };
  const along = dot(f, across);
  const square = { x: f.x - along * across.x, y: f.y - along * across.y, z: f.z - along * across.z };
  const length = Math.hypot(f.x, f.y, f.z);
  if (length === 0 || Math.hypot(square.x, square.y, square.z) < settings.minFingerSpread * length) return null;
  const up = unit(square)!;
  return { across, up, out: cross(across, up) };
}

/** The hold's frame as a rotation (from the camera's axes x, y, z to across, up, out), or null. */
export function handsRotation(frame: HandsFrame, settings: { readonly minFingerSpread: number } = VIEW): Quat | null {
  const axes = holdAxes(frame, settings);
  return axes ? fromAxes(axes.across, axes.up, axes.out) : null;
}

/** A turn in the camera's coordinates as the same turn seen on screen (see above). */
export const toScreen = (q: Quat): Quat => ({ x: -q.x, y: -q.y, z: q.z, w: q.w });

/** While the cube follows the hands. */
export interface Grip {
  /** The hands' frame in the last frame used: each frame's turn is measured from it. */
  readonly last: Quat;
  /** Where the hands put the cube (it trails this by up to the dead zone). */
  readonly target: Quat;
  /** The hands' frames over the last moment, oldest first, for their speed. */
  readonly recent: readonly { readonly t: number; readonly hands: Quat }[];
}

/** The cube easing to a straight orientation after the hold ends. */
export interface Snap {
  readonly from: Quat;
  readonly to: Quat;
  /** When it began, in milliseconds (the same clock as the frames). */
  readonly startedAt: number;
}

export interface ViewState {
  /** The cube's rotation in the 3D scene; while it snaps, where it ends up (shownCube gives where it is). */
  readonly cube: Quat;
  /** While holding: the cube's rotation when the hold began, and the 3D camera's rotation then. */
  readonly hold: { readonly startCube: Quat; readonly camera: Quat } | null;
  /** While the cube follows the hands. */
  readonly grip: Grip | null;
  readonly snap?: Snap | null;
}

export const STRAIGHT: ViewState = { cube: IDENTITY, hold: null, grip: null, snap: null };

export interface ViewInput {
  /** The clutch says the user holds the cube. */
  readonly holding: boolean;
  /** This frame keeps the hold: no sign of letting go. */
  readonly steady: boolean;
  /** The hands' frame (handsRotation), or null if this frame does not give one. */
  readonly hands: Quat | null;
  /** The 3D camera's rotation (its orientation in the scene): kept when a hold begins. */
  readonly camera: Quat;
  /** When the frame was taken, in milliseconds. Without it the hands have no speed, and every turn is 1:1. */
  readonly t?: number;
}

const DEGREE = Math.PI / 180;

export interface ViewSettings {
  /** A bigger turn of the hands from one frame to the next is a tracking glitch. */
  readonly maxStepDegrees: number;
  /** The cube trails where the hands put it by up to this much (degrees of the cube's own turn). */
  readonly deadZoneDegrees: number;
  /** How many times as far the cube turns as the hands, for hands turning at a speed in degrees per second. */
  readonly gain: (degreesPerSecond: number) => number;
  /** The hands' speed is their turn over this long. */
  readonly speedWindowMs: number;
  /** Ease to the nearest straight orientation when the hold ends. */
  readonly snap: boolean;
  readonly snapMs: number;
}

/** The cube turning exactly as the hands do (M1). */
export const ONE_TO_ONE: ViewSettings = {
  maxStepDegrees: VIEW.maxStepDegrees,
  deadZoneDegrees: VIEW.deadZoneDegrees,
  gain: () => 1,
  speedWindowMs: VIEW.speedWindowMs,
  snap: false,
  snapMs: VIEW.snapMs,
};

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** Where the cube is at time `now`: during a snap, part of the way; otherwise view.cube. */
export function shownCube(view: ViewState, now: number, snapMs: number = VIEW.snapMs): Quat {
  const snap = view.snap;
  if (!snap) return view.cube;
  const progress = (now - snap.startedAt) / snapMs;
  if (progress >= 1) return view.cube;
  return slerp(snap.from, snap.to, easeInOut(Math.max(0, progress)));
}

/** The hands' speed, in degrees per second, from the oldest frame within the window to this one; 0 without one. */
function handSpeed(recent: Grip['recent'], hands: Quat, t: number | undefined): number {
  const oldest = recent[0];
  if (t === undefined || !oldest || t <= oldest.t) return 0;
  return angleBetween(oldest.hands, hands) / DEGREE / ((t - oldest.t) / 1000);
}

/**
 * The view after one more frame. The cube follows only while the user holds
 * and the frame is steady; otherwise it stays where it is, and following picks
 * up again from wherever the hands then are. A jump of the hands larger than
 * `maxStepDegrees` between two frames is taken as a glitch: the cube stays,
 * and following goes on from the new position.
 *
 * Each frame, the hands' turn since the last frame is made `gain` times as
 * far (the gain depending on how fast the hands turn) and added to where the
 * hands put the cube. With a gain of 1 the steps add up exactly to the hands'
 * turn since the start, so shake cannot build up into drift; the gain is
 * therefore kept at 1 for hands turning no faster than shake does (feel.ts).
 *
 * The cube trails where the hands put it by up to `deadZoneDegrees`: a smaller
 * difference leaves it still, a larger one moves it just close enough.
 *
 * The camera's rotation is the one at the start of the hold, so that the cube
 * turns about the screen's own directions even when the mouse has moved the
 * camera, and does not lurch if the mouse moves it during a hold.
 *
 * When the hold ends, with `snap` on, the cube eases to the nearest straight
 * orientation over `snapMs` (shownCube says where it is on the way).
 */
export function stepView(view: ViewState, input: ViewInput, given: Partial<ViewSettings> = {}): ViewState {
  const settings = { ...ONE_TO_ONE, ...given };
  if (!input.holding) {
    if (!view.hold && !view.grip) return view;
    if (settings.snap && view.hold && input.t !== undefined) {
      return { cube: nearestStraight(view.cube), hold: null, grip: null, snap: { from: view.cube, to: nearestStraight(view.cube), startedAt: input.t } };
    }
    return { cube: view.cube, hold: null, grip: null, snap: null };
  }
  // Taking hold during a snap stops it where it is.
  const current = view.snap && input.t !== undefined ? shownCube(view, input.t, settings.snapMs) : view.cube;
  const hold = view.hold ?? { startCube: current, camera: input.camera };
  if (!input.steady || !input.hands) return { cube: current, hold, grip: null, snap: null };
  const hands = input.hands;
  const grip = view.grip;
  const t = input.t;
  if (!grip || angleBetween(grip.last, hands) > settings.maxStepDegrees * DEGREE) {
    return { cube: current, hold, grip: { last: hands, target: current, recent: t === undefined ? [] : [{ t, hands }] }, snap: null };
  }
  const gain = settings.gain(handSpeed(grip.recent, hands, t));
  const step = toScreen(scaleTurn(mul(hands, inverse(grip.last)), gain));
  const inScene = mul(mul(hold.camera, step), inverse(hold.camera));
  const target = normalize(mul(inScene, grip.target));
  const off = angleBetween(current, target);
  const dead = settings.deadZoneDegrees * DEGREE;
  const cube = off <= dead ? current : slerp(current, target, (off - dead) / off);
  const recent = t === undefined ? grip.recent : [...grip.recent.filter((r) => t - r.t <= settings.speedWindowMs), { t, hands }];
  return { cube, hold, grip: { last: hands, target, recent }, snap: null };
}

/** How the cube has turned since the hold began, on screen: degrees, and the axis in screen terms (x right, y up, z out of the screen). */
export function turnSinceHold(view: ViewState): { readonly degrees: number; readonly axis: Point | null } | null {
  if (!view.hold) return null;
  const { camera, startCube } = view.hold;
  const onScreen = mul(mul(inverse(camera), mul(view.cube, inverse(startCube))), camera);
  return { degrees: angleOf(onScreen) / DEGREE, axis: axisOf(onScreen) };
}

/** The kind of turn about an axis on screen, in words. */
export function describeAxis(axis: Point): string {
  const [x, y, z] = [Math.abs(axis.x), Math.abs(axis.y), Math.abs(axis.z)];
  if (z >= x && z >= y) return 'like a steering wheel';
  if (y >= x) return 'turning left or right';
  return 'tipping towards you or away';
}
