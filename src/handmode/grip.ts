/**
 * Each hand's grip (M1.6). A hand is gripping when its fingers are curled as
 * if round a cube, open when they are not; the cube turns with the hands that
 * grip. Pure.
 *
 * The curl is coarse on purpose: fingertips are the least precisely tracked
 * points, so only their mean distance from the middle of the palm is used, in
 * the hand's own length and in 3D (the world landmarks), so that it does not
 * change as the hand turns.
 */
import { BOTH_HANDS, GRIP, type BothHandsSettings, type GripSettings } from './config';
import { cross, dot, handNormal, inPixels, unit } from './palm';
import { angleBetween, angleOf, fromAxes, inverse, mul, type Quat } from './quat';
import { FINGERTIPS, LANDMARK, PALM_POINTS, type Point, type TrackedHand } from './types';

/** The landmarks in 3D: the world ones, or those of the image in pixels where there are none. */
function points3d(hand: TrackedHand, width: number, height: number): readonly Point[] {
  return hand.world.length > LANDMARK.PINKY_TIP ? hand.world : hand.image.map((p) => inPixels(p, width, height));
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** The fingertips' mean distance from the middle of the palm, in hand lengths (wrist to middle knuckle), or null if the hand has no length. */
export function fingertipReach(hand: TrackedHand, width: number, height: number): number | null {
  const p = points3d(hand, width, height);
  const length = distance(p[LANDMARK.WRIST], p[LANDMARK.MIDDLE_KNUCKLE]);
  if (!(length > 0)) return null;
  const centre = PALM_POINTS.reduce((sum, i) => ({ x: sum.x + p[i].x / PALM_POINTS.length, y: sum.y + p[i].y / PALM_POINTS.length, z: sum.z + p[i].z / PALM_POINTS.length }), { x: 0, y: 0, z: 0 });
  return FINGERTIPS.reduce((sum, i) => sum + distance(p[i], centre), 0) / FINGERTIPS.length / length;
}

/** How curled the fingers are: 0 a flat open hand, 1 a tight fist (and beyond either end, kept at the end). */
export function curlOf(hand: TrackedHand, width: number, height: number, settings: GripSettings = GRIP): number | null {
  const reach = fingertipReach(hand, width, height);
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

/** A hand's frames over the last moment, oldest first. */
export type Recent = readonly { readonly t: number; readonly rotation: Quat }[];

/** How far and how fast a hand turned over its recent frames: degrees, and degrees per second. */
export function recentTurn(recent: Recent): { readonly turn: Quat; readonly degrees: number; readonly speed: number } | null {
  if (recent.length < 2) return null;
  const first = recent[0];
  const last = recent[recent.length - 1];
  const turn = mul(last.rotation, inverse(first.rotation));
  const degrees = (angleOf(turn) * 180) / Math.PI;
  const seconds = (last.t - first.t) / 1000;
  return { turn, degrees, speed: seconds > 0 ? degrees / seconds : 0 };
}

/** What two gripping hands are doing. */
export type BothHands = 'together' | 'layer' | 'unclear';

/**
 * Both hands gripping. Over the same stretch of the window, each hand's turn,
 * and how fast they turn relative to each other: slowly (shake, or turning
 * the cube together), it is together; fast, with one hand still, it is a layer
 * turn (from M2); fast with both moving, it is not clear, and the cube waits.
 */
export function bothHands(left: Recent, right: Recent, settings: BothHandsSettings = BOTH_HANDS): BothHands {
  // The same stretch of time for both: from the later of their oldest frames.
  const from = Math.max(left[0]?.t ?? Infinity, right[0]?.t ?? Infinity);
  const l = recentTurn(left.filter((r) => r.t >= from));
  const r = recentTurn(right.filter((r) => r.t >= from));
  if (!l || !r) return 'together';
  const seconds = (left[left.length - 1].t - from) / 1000;
  const apart = (angleBetween(l.turn, r.turn) * 180) / Math.PI;
  if (!(seconds > 0) || apart / seconds < settings.togetherSpeed) return 'together';
  if (Math.min(l.speed, r.speed) < settings.stillSpeed) return 'layer';
  return 'unclear';
}
