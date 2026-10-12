/**
 * The arithmetic of drag-to-turn, kept apart from three.js so that it can be
 * tested on its own.
 *
 * When the pointer goes down on a piece, each layer that holds the piece and
 * could turn under it is a CANDIDATE. Turning a layer carries the touched point
 * across the face it is on; seen on the screen, that direction is an arrow. The
 * candidate whose arrow the drag follows best is the layer that turns, and the
 * length of the drag along the arrow says how far.
 *
 * Nothing here knows what shape the puzzle is: the candidates come from the
 * puzzle's axes and layers.
 */

export type Vec2 = readonly [number, number];
export type Vec3 = readonly [number, number, number];

export interface TurnCandidate {
  readonly axis: number;
  readonly layer: number;
  /**
   * Where the touched point moves across its face, as seen on the screen, in
   * pixels, for one radian of turn about the axis (counter-clockwise seen from
   * the axis's positive end).
   */
  readonly screen: Vec2;
}

/** How far the pointer must travel before a drag is taken to mean a turn, in pixels. */
export const DRAG_THRESHOLD = 8;

/** The direction a point moves, per radian, when turned about an axis through the centre (right-hand rule). */
export function tangent(axisDirection: Vec3, point: Vec3): Vec3 {
  const [ax, ay, az] = axisDirection;
  const [px, py, pz] = point;
  // "+ 0" turns a minus zero into a plain zero.
  return [ay * pz - az * py + 0, az * px - ax * pz + 0, ax * py - ay * px + 0];
}

/**
 * The part of a direction that runs along a flat face, given the face's outward
 * direction (of length 1).
 *
 * A point near the edge of a face starts to move partly out of the face when
 * its layer turns, because the layer's corners swing outwards. A person
 * dragging on the face does not mean that part: they drag along the face. So
 * the arrow a drag is compared with is the turn's direction along the face.
 */
export function alongFace(direction: Vec3, faceNormal: Vec3): Vec3 {
  const out = direction[0] * faceNormal[0] + direction[1] * faceNormal[1] + direction[2] * faceNormal[2];
  return [direction[0] - out * faceNormal[0] + 0, direction[1] - out * faceNormal[1] + 0, direction[2] - out * faceNormal[2] + 0];
}

const length = ([x, y]: Vec2) => Math.hypot(x, y);

/**
 * Which candidate a drag means, or -1 while the drag is still too short to
 * tell or follows none of them. A candidate seen almost edge-on (its arrow
 * shorter than `minArrow` pixels per radian) cannot be dragged and is skipped.
 */
export function chooseCandidate(candidates: readonly TurnCandidate[], drag: Vec2, threshold = DRAG_THRESHOLD, minArrow = 4): number {
  if (length(drag) < threshold) return -1;
  let best = -1;
  let bestAlong = 0;
  candidates.forEach((candidate, index) => {
    const arrow = length(candidate.screen);
    if (arrow < minArrow) return;
    const along = Math.abs(drag[0] * candidate.screen[0] + drag[1] * candidate.screen[1]) / arrow;
    if (along > bestAlong) {
      bestAlong = along;
      best = index;
    }
  });
  return best;
}

/** The angle, in radians, that a drag turns its candidate's layer through. Never more than half a turn either way. */
export function dragAngle(candidate: TurnCandidate, drag: Vec2): number {
  const arrow = length(candidate.screen);
  if (arrow === 0) return 0;
  const angle = (drag[0] * candidate.screen[0] + drag[1] * candidate.screen[1]) / (arrow * arrow);
  return Math.max(-Math.PI, Math.min(Math.PI, angle));
}

export interface Snapped {
  /** The whole number of steps nearest the angle, counter-clockwise positive. */
  readonly steps: number;
  /** The angle those steps make, in radians: where the layer comes to rest. */
  readonly restAngle: number;
  /**
   * The same as a move's `turns`: steps clockwise as seen from the positive
   * end, from 1 to order - 1, or 0 if the layer is back where it started.
   */
  readonly turns: number;
}

/** Bring a dragged angle to rest on the nearest whole step of a layer whose full turn is `order` steps. */
export function snapAngle(angle: number, order: number): Snapped {
  const step = (2 * Math.PI) / order;
  // "+ 0" turns a minus zero into a plain zero.
  const steps = Math.round(angle / step) + 0;
  // Counter-clockwise steps are clockwise steps the other way round.
  const turns = (((-steps % order) + order) % order) + 0;
  return { steps, restAngle: steps * step, turns };
}
