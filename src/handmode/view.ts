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
import { IDENTITY, angleBetween, angleOf, axisOf, fromAxes, inverse, mul, normalize, slerp, type Quat } from './quat';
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

/** What the cube's turn is measured from, while it follows the hands. */
export interface Grip {
  /** The hands' frame when the cube was last anchored to them. */
  readonly hands: Quat;
  /** The cube's rotation then. */
  readonly cube: Quat;
  /** The hands' frame in the last frame used, to spot glitches. */
  readonly last: Quat;
}

export interface ViewState {
  /** The cube's rotation in the 3D scene, as shown. */
  readonly cube: Quat;
  /** While holding: the cube's rotation when the hold began, and the 3D camera's rotation then. */
  readonly hold: { readonly startCube: Quat; readonly camera: Quat } | null;
  /** While the cube follows the hands. */
  readonly grip: Grip | null;
}

export const STRAIGHT: ViewState = { cube: IDENTITY, hold: null, grip: null };

export interface ViewInput {
  /** The clutch says the user holds the cube. */
  readonly holding: boolean;
  /** This frame keeps the hold: no sign of letting go. */
  readonly steady: boolean;
  /** The hands' frame (handsRotation), or null if this frame does not give one. */
  readonly hands: Quat | null;
  /** The 3D camera's rotation (its orientation in the scene): kept when a hold begins. */
  readonly camera: Quat;
}

const DEGREE = Math.PI / 180;

export interface ViewSettings {
  readonly maxStepDegrees: number;
  readonly deadZoneDegrees: number;
}

/**
 * The view after one more frame. The cube follows only while the user holds
 * and the frame is steady; otherwise it stays where it is, and following picks
 * up again from wherever the hands then are. A jump of the hands larger than
 * `maxStepDegrees` between two frames is taken as a glitch: the cube stays,
 * and following goes on from the new position.
 *
 * The cube trails where the hands put it by up to `deadZoneDegrees`: a smaller
 * difference leaves it still, a larger one moves it just close enough.
 *
 * The camera's rotation is the one at the start of the hold, so that the cube
 * turns about the screen's own directions even when the mouse has moved the
 * camera, and does not lurch if the mouse moves it during a hold.
 */
export function stepView(view: ViewState, input: ViewInput, settings: ViewSettings = VIEW): ViewState {
  if (!input.holding) return view.hold || view.grip ? { cube: view.cube, hold: null, grip: null } : view;
  const hold = view.hold ?? { startCube: view.cube, camera: input.camera };
  if (!input.steady || !input.hands) return { cube: view.cube, hold, grip: null };
  const hands = input.hands;
  const grip = view.grip;
  if (!grip || angleBetween(grip.last, hands) > settings.maxStepDegrees * DEGREE) {
    return { cube: view.cube, hold, grip: { hands, cube: view.cube, last: hands } };
  }
  const change = toScreen(mul(hands, inverse(grip.hands)));
  const inScene = mul(mul(hold.camera, change), inverse(hold.camera));
  const target = normalize(mul(inScene, grip.cube));
  const off = angleBetween(view.cube, target);
  const dead = settings.deadZoneDegrees * DEGREE;
  const cube = off <= dead ? view.cube : slerp(view.cube, target, (off - dead) / off);
  return { cube, hold, grip: { ...grip, last: hands } };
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
