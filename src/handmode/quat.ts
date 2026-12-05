/**
 * Rotations as unit quaternions, in our own few lines, so that hand mode's
 * math needs no 3D library. Pure.
 *
 * A quaternion { x, y, z, w } is the rotation by angle θ about the unit axis
 * (ax, ay, az) when x, y, z = sin(θ/2)·(ax, ay, az) and w = cos(θ/2). Positive
 * angles turn counterclockwise when the axis points at the viewer (the
 * right-hand rule), as in three.js, whose quaternions have the same layout.
 */
import { unit } from './palm';
import type { Point } from './types';

export interface Quat {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
}

export const IDENTITY: Quat = { x: 0, y: 0, z: 0, w: 1 };

/** The rotation by `radians` about `axis` (any length but zero). */
export function fromAxisAngle(axis: Point, radians: number): Quat {
  const a = unit(axis);
  if (!a) return IDENTITY;
  const s = Math.sin(radians / 2);
  return { x: a.x * s, y: a.y * s, z: a.z * s, w: Math.cos(radians / 2) };
}

/** `a` after `b`: first turn by `b`, then by `a`. */
export function mul(a: Quat, b: Quat): Quat {
  return {
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
  };
}

/** The opposite turn (for a unit quaternion). */
export const inverse = (q: Quat): Quat => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });

/** The same rotation with length exactly 1, so that small rounding errors do not build up. */
export function normalize(q: Quat): Quat {
  const n = Math.hypot(q.x, q.y, q.z, q.w);
  return n < 1e-12 ? IDENTITY : { x: q.x / n, y: q.y / n, z: q.z / n, w: q.w / n };
}

/** The point `p` turned by `q`. */
export function rotate(q: Quat, p: Point): Point {
  const r = mul(mul(q, { x: p.x, y: p.y, z: p.z, w: 0 }), inverse(q));
  return { x: r.x, y: r.y, z: r.z };
}

/** How far `q` turns, in radians, from 0 to π. */
export function angleOf(q: Quat): number {
  return 2 * Math.acos(Math.min(1, Math.abs(q.w) / Math.hypot(q.x, q.y, q.z, q.w)));
}

/** The angle, in radians, of the turn that takes `a` to `b`. */
export const angleBetween = (a: Quat, b: Quat): number => angleOf(mul(b, inverse(a)));

/**
 * Part of the way from `a` to `b`: `share` 0 gives `a`, 1 gives `b`, and in
 * between the turn from `a` to `b` is made in proportion, about its one axis,
 * the short way round.
 */
export function slerp(a: Quat, b: Quat, share: number): Quat {
  const change = mul(b, inverse(a));
  // q and -q are the same turn: take the one that goes the short way.
  const short = change.w < 0 ? { x: -change.x, y: -change.y, z: -change.z, w: -change.w } : change;
  const angle = angleOf(short);
  const axis = unit(short);
  if (!axis) return a;
  return normalize(mul(fromAxisAngle(axis, angle * share), a));
}

/** The axis `q` turns about (unit length), or null for no turn. */
export function axisOf(q: Quat): Point | null {
  return unit(q.w < 0 ? { x: -q.x, y: -q.y, z: -q.z } : q);
}

/**
 * The rotation that takes the axes x, y and z to the three given directions,
 * which must be at right angles to each other, of length 1, and right-handed
 * (third = first × second). That is the rotation matrix with these columns,
 * turned into a quaternion by the usual method (choosing the largest of the
 * four terms to divide by, for accuracy).
 */
export function fromAxes(xAxis: Point, yAxis: Point, zAxis: Point): Quat {
  const [m00, m01, m02] = [xAxis.x, yAxis.x, zAxis.x];
  const [m10, m11, m12] = [xAxis.y, yAxis.y, zAxis.y];
  const [m20, m21, m22] = [xAxis.z, yAxis.z, zAxis.z];
  const trace = m00 + m11 + m22;
  let q: Quat;
  if (trace > 0) {
    const s = 2 * Math.sqrt(trace + 1);
    q = { w: s / 4, x: (m21 - m12) / s, y: (m02 - m20) / s, z: (m10 - m01) / s };
  } else if (m00 > m11 && m00 > m22) {
    const s = 2 * Math.sqrt(1 + m00 - m11 - m22);
    q = { w: (m21 - m12) / s, x: s / 4, y: (m01 + m10) / s, z: (m02 + m20) / s };
  } else if (m11 > m22) {
    const s = 2 * Math.sqrt(1 + m11 - m00 - m22);
    q = { w: (m02 - m20) / s, x: (m01 + m10) / s, y: s / 4, z: (m12 + m21) / s };
  } else {
    const s = 2 * Math.sqrt(1 + m22 - m00 - m11);
    q = { w: (m10 - m01) / s, x: (m02 + m20) / s, y: (m12 + m21) / s, z: s / 4 };
  }
  return normalize(q);
}

/**
 * The same turn made `gain` times as far, about the same axis: gain 2 turns
 * twice as far, 0.5 half as far. The turn is taken the short way round first.
 */
export function scaleTurn(q: Quat, gain: number): Quat {
  if (gain === 1) return q;
  const short = q.w < 0 ? { x: -q.x, y: -q.y, z: -q.z, w: -q.w } : q;
  const axis = unit(short);
  if (!axis) return IDENTITY;
  return fromAxisAngle(axis, angleOf(short) * gain);
}

/**
 * The 24 ways a cube can sit with its faces lined up with the axes: each
 * takes x, y and z to three of ±x, ±y, ±z, at right angles and right-handed.
 */
export const STRAIGHT_TURNS: readonly Quat[] = (() => {
  const axes: Point[] = [
    { x: 1, y: 0, z: 0 },
    { x: -1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
    { x: 0, y: -1, z: 0 },
    { x: 0, y: 0, z: 1 },
    { x: 0, y: 0, z: -1 },
  ];
  const turns: Quat[] = [];
  for (const a of axes) {
    for (const b of axes) {
      if (a.x * b.x + a.y * b.y + a.z * b.z !== 0) continue;
      const c = { x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x };
      turns.push(fromAxes(a, b, c));
    }
  }
  return turns;
})();

/** The straight orientation (one of STRAIGHT_TURNS) closest to `q`. */
export function nearestStraight(q: Quat): Quat {
  let best = STRAIGHT_TURNS[0];
  let closest = -1;
  for (const turn of STRAIGHT_TURNS) {
    const d = Math.abs(q.x * turn.x + q.y * turn.y + q.z * turn.z + q.w * turn.w);
    if (d > closest) {
      closest = d;
      best = turn;
    }
  }
  return best;
}

/**
 * A turn split into its twist about `axis` (signed, in radians, by the
 * right-hand rule) and the rest of it (the swing, the turn left once the
 * twist is taken out, as an angle from 0 to π): the swing-twist split.
 */
export function twistAbout(q: Quat, axis: Point): { readonly twist: number; readonly swing: number } {
  const a = unit(axis);
  if (!a) return { twist: 0, swing: angleOf(q) };
  const along = q.x * a.x + q.y * a.y + q.z * a.z;
  // The twist part keeps the scalar and the vector's part along the axis.
  let twist = 2 * Math.atan2(along, q.w);
  if (twist > Math.PI) twist -= 2 * Math.PI;
  if (twist < -Math.PI) twist += 2 * Math.PI;
  const swing = mul(q, inverse(fromAxisAngle(a, twist)));
  return { twist, swing: angleOf(swing) };
}
