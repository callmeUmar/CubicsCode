/**
 * The palm: where it is and which way it faces. Pure functions of landmarks.
 *
 * Coordinates are the camera's, not mirrored: x to the right of the image, y
 * down, z away from the camera. (So a palm turned towards the camera faces -z.)
 * That is a right-handed system: x cross y is z.
 */
import { PALM_SOURCE } from './config';
import { LANDMARK, PALM_POINTS, type Point, type Side, type TrackedHand } from './types';

export const sub = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const dot = (a: Point, b: Point): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a: Point, b: Point): Point => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
export const norm = (a: Point): number => Math.sqrt(dot(a, a));

/** The vector scaled to length 1, or null if it is too short to have a direction. */
export function unit(a: Point): Point | null {
  const n = norm(a);
  return n < 1e-9 ? null : { x: a.x / n, y: a.y / n, z: a.z / n };
}

/** An image landmark in pixels. The tracker's z is on about the same scale as x, so it is scaled by the width too. */
export function inPixels(p: Point, width: number, height: number): Point {
  return { x: p.x * width, y: p.y * height, z: p.z * width };
}

/**
 * The direction out of the palm, as a unit vector, or null if the three points
 * are in a line.
 *
 * It comes from the wrist and the index and pinky knuckles. Going from the
 * wrist to the index knuckle and then to the pinky knuckle, the cross product
 * points out of the palm of a right hand, and out of the back of a left hand
 * (a left hand is a right hand's mirror image), so for a left hand it is
 * reversed. This is the one place the hand's side matters, and the lab page
 * draws the result on each hand so that it can be checked by eye.
 */
export function palmNormal(points: readonly Point[], side: Side): Point | null {
  const wrist = points[LANDMARK.WRIST];
  const n = cross(sub(points[LANDMARK.INDEX_KNUCKLE], wrist), sub(points[LANDMARK.PINKY_KNUCKLE], wrist));
  const out = unit(n);
  if (!out) return null;
  return side === 'Right' ? out : { x: -out.x, y: -out.y, z: -out.z };
}

/** A hand's palm direction, from its world landmarks (or the image ones, scaled to pixels, if so configured or if there are none). */
export function handNormal(hand: TrackedHand, width: number, height: number, source: 'world' | 'image' = PALM_SOURCE): Point | null {
  if (source === 'world' && hand.world.length > LANDMARK.PINKY_KNUCKLE) return palmNormal(hand.world, hand.side);
  return palmNormal(hand.image.map((p) => inPixels(p, width, height)), hand.side);
}

/** The middle of the palm in the image, in pixels (z left at 0: depth from one camera is not reliable). */
export function palmCentre(hand: TrackedHand, width: number, height: number): Point {
  let x = 0;
  let y = 0;
  for (const i of PALM_POINTS) {
    x += hand.image[i].x;
    y += hand.image[i].y;
  }
  return { x: (x / PALM_POINTS.length) * width, y: (y / PALM_POINTS.length) * height, z: 0 };
}

/** The hand's size in the image: wrist to middle knuckle, in pixels. A ruler that grows and shrinks with distance from the camera. */
export function handLength(hand: TrackedHand, width: number, height: number): number {
  const wrist = hand.image[LANDMARK.WRIST];
  const knuckle = hand.image[LANDMARK.MIDDLE_KNUCKLE];
  return Math.hypot((knuckle.x - wrist.x) * width, (knuckle.y - wrist.y) * height);
}
