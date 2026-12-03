import { describe, expect, it } from 'vitest';
import type { Point } from './types';
import { IDENTITY, angleBetween, angleOf, axisOf, fromAxes, fromAxisAngle, inverse, mul, normalize, rotate, slerp, type Quat } from './quat';

const X = { x: 1, y: 0, z: 0 };
const Y = { x: 0, y: 1, z: 0 };
const Z = { x: 0, y: 0, z: 1 };
const deg = (d: number) => (d * Math.PI) / 180;

function expectPoint(actual: Point, expected: Point) {
  expect(actual.x).toBeCloseTo(expected.x, 9);
  expect(actual.y).toBeCloseTo(expected.y, 9);
  expect(actual.z).toBeCloseTo(expected.z, 9);
}

/** Two quaternions for the same rotation (q and -q are the same turn). */
function expectSameTurn(actual: Quat, expected: Quat) {
  expect(angleBetween(actual, expected)).toBeLessThan(1e-7);
}

/** A seeded run of rotations, to try many without depending on Math.random. */
function rotations(count: number): Quat[] {
  let seed = 12345;
  const next = () => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed / 2 ** 31;
  };
  return Array.from({ length: count }, () => fromAxisAngle({ x: next() - 0.5, y: next() - 0.5, z: next() - 0.5 }, (next() * 2 - 1) * Math.PI));
}

describe('quaternions', () => {
  it('turn points by the right-hand rule, like three.js', () => {
    // A quarter turn about z takes x to y; about x takes y to z; about y takes z to x.
    expectPoint(rotate(fromAxisAngle(Z, deg(90)), X), Y);
    expectPoint(rotate(fromAxisAngle(X, deg(90)), Y), Z);
    expectPoint(rotate(fromAxisAngle(Y, deg(90)), Z), X);
    expectPoint(rotate(IDENTITY, { x: 1, y: 2, z: 3 }), { x: 1, y: 2, z: 3 });
  });

  it('mul(a, b) turns by b first, then by a', () => {
    const a = fromAxisAngle(Z, deg(90));
    const b = fromAxisAngle(X, deg(90));
    // b takes y to z, then a leaves z where it is.
    expectPoint(rotate(mul(a, b), Y), Z);
    // The other order: a takes y to -x, then b leaves x where it is.
    expectPoint(rotate(mul(b, a), Y), { x: -1, y: 0, z: 0 });
    for (const q of rotations(20)) {
      const p = { x: 0.3, y: -1.2, z: 0.7 };
      expectPoint(rotate(mul(q, b), p), rotate(q, rotate(b, p)));
    }
  });

  it('an inverse undoes the turn', () => {
    for (const q of rotations(20)) {
      expectSameTurn(mul(q, inverse(q)), IDENTITY);
      expectPoint(rotate(inverse(q), rotate(q, { x: 1, y: 2, z: 3 })), { x: 1, y: 2, z: 3 });
    }
  });

  it('give the angle and the axis they turn by', () => {
    expect(angleOf(fromAxisAngle(Y, deg(90)))).toBeCloseTo(deg(90), 9);
    expect(angleOf(fromAxisAngle(Y, deg(-90)))).toBeCloseTo(deg(90), 9);
    expect(angleOf(fromAxisAngle(Y, deg(270)))).toBeCloseTo(deg(90), 9);
    expect(angleOf(IDENTITY)).toBe(0);
    expectPoint(axisOf(fromAxisAngle({ x: 0, y: 2, z: 0 }, deg(30)))!, Y);
    expectPoint(axisOf(fromAxisAngle(Y, deg(-30)))!, { x: 0, y: -1, z: 0 });
    expect(axisOf(IDENTITY)).toBeNull();
    expect(angleBetween(fromAxisAngle(Z, deg(10)), fromAxisAngle(Z, deg(70)))).toBeCloseTo(deg(60), 9);
  });

  it('fromAxes gives the rotation that takes x, y and z to the three directions', () => {
    // Each of the four branches of the method: no turn, and half turns about x, y and z.
    expectSameTurn(fromAxes(X, Y, Z), IDENTITY);
    expectSameTurn(fromAxes(X, { x: 0, y: -1, z: 0 }, { x: 0, y: 0, z: -1 }), fromAxisAngle(X, deg(180)));
    expectSameTurn(fromAxes({ x: -1, y: 0, z: 0 }, Y, { x: 0, y: 0, z: -1 }), fromAxisAngle(Y, deg(180)));
    expectSameTurn(fromAxes({ x: -1, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }, Z), fromAxisAngle(Z, deg(180)));
    for (const q of rotations(200)) {
      const made = fromAxes(rotate(q, X), rotate(q, Y), rotate(q, Z));
      expectSameTurn(made, q);
      expect(Math.hypot(made.x, made.y, made.z, made.w)).toBeCloseTo(1, 12);
    }
  });

  it('normalize gives length 1 and leaves the turn alone', () => {
    const q = fromAxisAngle({ x: 1, y: 1, z: 0 }, deg(40));
    const long = { x: q.x * 3, y: q.y * 3, z: q.z * 3, w: q.w * 3 };
    const n = normalize(long);
    expect(Math.hypot(n.x, n.y, n.z, n.w)).toBeCloseTo(1, 12);
    expectSameTurn(n, q);
    expect(normalize({ x: 0, y: 0, z: 0, w: 0 })).toEqual(IDENTITY);
  });

  it('slerp goes part of the way, about the one axis, the short way round', () => {
    const a = fromAxisAngle(X, deg(30));
    const b = mul(fromAxisAngle(Z, deg(90)), a);
    expectSameTurn(slerp(a, b, 0), a);
    expectSameTurn(slerp(a, b, 1), b);
    expectSameTurn(slerp(a, b, 0.5), mul(fromAxisAngle(Z, deg(45)), a));
    expectSameTurn(slerp(a, b, 0.25), mul(fromAxisAngle(Z, deg(22.5)), a));
    // 270 one way is 90 the other: halfway is 45 back, not 135 on.
    expectSameTurn(slerp(IDENTITY, fromAxisAngle(Z, deg(270)), 0.5), fromAxisAngle(Z, deg(-45)));
    // The same turn written as -q.
    const negated = { x: -b.x, y: -b.y, z: -b.z, w: -b.w };
    expectSameTurn(slerp(a, negated, 0.5), mul(fromAxisAngle(Z, deg(45)), a));
    expectSameTurn(slerp(a, a, 0.5), a);
  });
});
