/**
 * Whole-number vectors and rotation matrices.
 *
 * Every puzzle built so far sits on a grid of whole numbers, and every one of
 * its rotations only swaps coordinates and flips signs. So all the geometry in
 * the core is exact: there is no rounding and no tolerance anywhere.
 *
 * Axes: +x = right, +y = up, +z = front (the same as src/engine/layout.ts).
 */

export type Vec3 = readonly [number, number, number];

/** A 3x3 matrix, as three rows. */
export type Mat3 = readonly [Vec3, Vec3, Vec3];

export const IDENTITY: Mat3 = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

/** The matrix applied to a vector. */
export function rotate(m: Mat3, [x, y, z]: Vec3): Vec3 {
  return [
    m[0][0] * x + m[0][1] * y + m[0][2] * z,
    m[1][0] * x + m[1][1] * y + m[1][2] * z,
    m[2][0] * x + m[2][1] * y + m[2][2] * z,
  ];
}

/** `a` after `b`: the single matrix that does `b` first and then `a`. */
export function multiply(a: Mat3, b: Mat3): Mat3 {
  const column = (j: number): Vec3 => rotate(a, [b[0][j], b[1][j], b[2][j]]);
  const [c0, c1, c2] = [column(0), column(1), column(2)];
  return [
    [c0[0], c1[0], c2[0]],
    [c0[1], c1[1], c2[1]],
    [c0[2], c1[2], c2[2]],
  ];
}

export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function sameVec(a: Vec3, b: Vec3): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

/** A text key for a vector, for use in a Map. */
export function vecKey(v: Vec3): string {
  return `${v[0]},${v[1]},${v[2]}`;
}

/** A text key for a matrix, for use in a Map. */
export function matKey(m: Mat3): string {
  return `${vecKey(m[0])};${vecKey(m[1])};${vecKey(m[2])}`;
}

/**
 * A quarter turn about a coordinate axis (0 = x, 1 = y, 2 = z), clockwise as
 * seen from the positive end of the axis: the direction of R, U and F.
 *
 * Where it comes from: a rotation by an angle t about the x axis sends
 * (x, y, z) to (x, y cos t - z sin t, y sin t + z cos t), and the same holds
 * for the other axes with the coordinates taken in the cyclic order x, y, z.
 * Clockwise seen from the positive end is t = -90 degrees, where cos t = 0 and
 * sin t = -1. So with j and k the two coordinates after the axis, the new j is
 * the old k and the new k is minus the old j.
 */
export function quarterTurn(axis: 0 | 1 | 2): Mat3 {
  const j = (axis + 1) % 3;
  const k = (axis + 2) % 3;
  const rows = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  rows[axis][axis] = 1;
  rows[j][k] = 1;
  rows[k][j] = -1;
  return rows as unknown as Mat3;
}
