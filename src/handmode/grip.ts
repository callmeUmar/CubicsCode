/**
 * Each hand's grip (M1.6; hand roles since M2.5). The rotating hand grips when
 * its fingers are curled as if round a cube; the layer hand is "on the cube"
 * when its middle, ring and little fingers are, the thumb and index left free
 * (LAYER_TIPS). Pure.
 *
 * The curl is coarse on purpose: fingertips are the least precisely tracked
 * points, so only their mean distance from the middle of the palm is used, in
 * the hand's own length and in 3D (the world landmarks), so that it does not
 * change as the hand turns.
 */
import { GRIP, type GripSettings } from './config';
import { cross, dot, handNormal, inPixels, unit } from './palm';
import { fromAxes, type Quat } from './quat';
import { FINGERTIPS, LANDMARK, PALM_POINTS, type Point, type TrackedHand } from './types';

/** The layer hand's grip is read from these: the middle, ring and little fingertips. */
export const LAYER_TIPS: readonly number[] = [LANDMARK.MIDDLE_TIP, LANDMARK.RING_TIP, LANDMARK.PINKY_TIP];

/** The landmarks in 3D: the world ones, or those of the image in pixels where there are none. */
function points3d(hand: TrackedHand, width: number, height: number): readonly Point[] {
  return hand.world.length > LANDMARK.PINKY_TIP ? hand.world : hand.image.map((p) => inPixels(p, width, height));
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** The fingertips' mean distance from the middle of the palm, in hand lengths (wrist to middle knuckle), or null if the hand has no length. */
export function fingertipReach(hand: TrackedHand, width: number, height: number, tips: readonly number[] = FINGERTIPS): number | null {
  const p = points3d(hand, width, height);
  const length = distance(p[LANDMARK.WRIST], p[LANDMARK.MIDDLE_KNUCKLE]);
  if (!(length > 0)) return null;
  const centre = PALM_POINTS.reduce((sum, i) => ({ x: sum.x + p[i].x / PALM_POINTS.length, y: sum.y + p[i].y / PALM_POINTS.length, z: sum.z + p[i].z / PALM_POINTS.length }), { x: 0, y: 0, z: 0 });
  return tips.reduce((sum, i) => sum + distance(p[i], centre), 0) / tips.length / length;
}

/** How curled the fingers are: 0 a flat open hand, 1 a tight fist (and beyond either end, kept at the end). */
export function curlOf(hand: TrackedHand, width: number, height: number, settings: GripSettings = GRIP, tips: readonly number[] = FINGERTIPS): number | null {
  const reach = fingertipReach(hand, width, height, tips);
  if (reach === null) return null;
  return Math.min(1, Math.max(0, (settings.openReach - reach) / (settings.openReach - settings.fistReach)));
}

export interface HandGrip {
  readonly gripping: boolean;
  /** When the evidence for the other state began, or null if there is none. */
  readonly changingSince: number | null;
  /** The last curl seen, or null if the hand is not in view. */
  readonly curl: number | null;
}

export const OPEN: HandGrip = { gripping: false, changingSince: null, curl: null };

/**
 * The grip after one more frame at time `t` (ms), given the hand's curl, or
 * null if the hand is not in view. Starting to grip needs a curl of at least
 * enterCurl kept for enterMs; stopping needs exitCurl or less (or the hand
 * gone) kept for exitMs. The gap between the two curls, and the times, keep
 * the state from flickering.
 */
export function stepGrip(state: HandGrip, curl: number | null, t: number, settings: GripSettings = GRIP): HandGrip {
  const evidence = state.gripping ? curl === null || curl <= settings.exitCurl : curl !== null && curl >= settings.enterCurl;
  if (!evidence) return { gripping: state.gripping, changingSince: null, curl };
  const since = state.changingSince ?? t;
  if (t - since >= (state.gripping ? settings.exitMs : settings.enterMs)) return { gripping: !state.gripping, changingSince: null, curl };
  return { gripping: state.gripping, changingSince: since, curl };
}

/** Gripping with no sign of letting go: only then does a hand turn the cube. */
export const gripsSteadily = (grip: HandGrip) => grip.gripping && grip.changingSince === null;

/**
 * One hand's own frame, as a rotation: the palm's direction, the fingers'
 * (wrist to middle knuckle, which curling does not move) at right angles to
 * it, and the third. Null if it cannot be read.
 */
export function handRotation(hand: TrackedHand, width: number, height: number): Quat | null {
  const n = handNormal(hand, width, height);
  if (!n) return null;
  const p = points3d(hand, width, height);
  const f = { x: p[LANDMARK.MIDDLE_KNUCKLE].x - p[LANDMARK.WRIST].x, y: p[LANDMARK.MIDDLE_KNUCKLE].y - p[LANDMARK.WRIST].y, z: p[LANDMARK.MIDDLE_KNUCKLE].z - p[LANDMARK.WRIST].z };
  const along = dot(f, n);
  const up = unit({ x: f.x - along * n.x, y: f.y - along * n.y, z: f.z - along * n.z });
  if (!up) return null;
  return fromAxes(n, up, cross(n, up));
}
