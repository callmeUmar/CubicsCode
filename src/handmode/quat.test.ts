import { describe, expect, it } from 'vitest';
import type { Point } from './types';
import { IDENTITY, STRAIGHT_TURNS, angleBetween, angleOf, axisOf, fromAxes, fromAxisAngle, inverse, mul, nearestStraight, normalize, rotate, scaleTurn, slerp, twistAbout, type Quat } from './quat';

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

  it('scaleTurn makes the same turn so many times as far, about the same axis', () => {
    const q = fromAxisAngle({ x: 1, y: -2, z: 0.5 }, deg(20));
    expectSameTurn(scaleTurn(q, 3), fromAxisAngle({ x: 1, y: -2, z: 0.5 }, deg(60)));
    expectSameTurn(scaleTurn(q, 0.5), fromAxisAngle({ x: 1, y: -2, z: 0.5 }, deg(10)));
    expect(scaleTurn(q, 1)).toBe(q);
    expectSameTurn(scaleTurn(IDENTITY, 10), IDENTITY);
    // The short way round first: -q is the same 20-degree turn, not a 340-degree one.
    expectSameTurn(scaleTurn({ x: -q.x, y: -q.y, z: -q.z, w: -q.w }, 3), fromAxisAngle({ x: 1, y: -2, z: 0.5 }, deg(60)));
    // With a gain that is not a whole number, the long way round (340 degrees) would end somewhere else.
    expectSameTurn(scaleTurn({ x: -q.x, y: -q.y, z: -q.z, w: -q.w }, 2.5), fromAxisAngle({ x: 1, y: -2, z: 0.5 }, deg(50)));
    // Ten small steps scaled add up to the whole turn scaled, when they share an axis.
    let sum = IDENTITY;
    for (let i = 0; i < 10; i++) sum = mul(scaleTurn(fromAxisAngle(Z, deg(2)), 5), sum);
    expectSameTurn(sum, fromAxisAngle(Z, deg(100)));
  });

  it('there are 24 straight orientations, each taking the axes to axes, and they make a group', () => {
    expect(STRAIGHT_TURNS).toHaveLength(24);
    for (let i = 0; i < 24; i++) for (let j = i + 1; j < 24; j++) expect(angleBetween(STRAIGHT_TURNS[i], STRAIGHT_TURNS[j])).toBeGreaterThan(0.1);
    const isAxis = (p: Point) => [p.x, p.y, p.z].map((v) => Math.round(Math.abs(v) * 1e9) / 1e9).sort((a, b) => a - b).join() === '0,0,1';
    for (const q of STRAIGHT_TURNS) for (const axis of [X, Y, Z]) expect(isAxis(rotate(q, axis))).toBe(true);
    // Closed: turning one straight orientation by another gives a third.
    for (const a of STRAIGHT_TURNS) {
      for (const b of STRAIGHT_TURNS) {
        const product = mul(a, b);
        expect(STRAIGHT_TURNS.some((c) => angleBetween(c, product) < 1e-9)).toBe(true);
      }
    }
    expect(STRAIGHT_TURNS.some((q) => angleBetween(q, IDENTITY) < 1e-12)).toBe(true);
  });

  it('nearestStraight finds the closest of the 24', () => {
    expect(angleBetween(nearestStraight(fromAxisAngle(Z, deg(30))), IDENTITY)).toBeLessThan(1e-9);
    expect(angleBetween(nearestStraight(fromAxisAngle(Z, deg(60))), fromAxisAngle(Z, deg(90)))).toBeLessThan(1e-9);
    expect(angleBetween(nearestStraight(fromAxisAngle(X, deg(-100))), fromAxisAngle(X, deg(-90)))).toBeLessThan(1e-9);
    for (const q of rotations(200)) {
      const near = nearestStraight(q);
      expect(STRAIGHT_TURNS).toContain(near);
      for (const other of STRAIGHT_TURNS) expect(angleBetween(q, near)).toBeLessThanOrEqual(angleBetween(q, other) + 1e-12);
      // No orientation is more than about 63 degrees from a straight one.
      expect(angleBetween(q, near)).toBeLessThan(deg(63));
    }
  });

  it('twistAbout splits a turn into its twist about an axis (signed) and the rest', () => {
    const about = (q: Quat, axis: Point) => {
      const split = twistAbout(q, axis);
      return { twist: split.twist / (Math.PI / 180), swing: split.swing / (Math.PI / 180) };
    };
    // All twist: the turn's own angle, with its sign; nothing left over.
    expect(about(fromAxisAngle(X, deg(70)), X).twist).toBeCloseTo(70, 9);
    expect(about(fromAxisAngle(X, deg(-70)), X).twist).toBeCloseTo(-70, 9);
    expect(about(fromAxisAngle(X, deg(70)), { x: -2, y: 0, z: 0 }).twist).toBeCloseTo(-70, 9);
    expect(about(fromAxisAngle(X, deg(70)), X).swing).toBeCloseTo(0, 9);
    // All swing: a turn about a perpendicular axis has no twist.
    expect(about(fromAxisAngle(Y, deg(40)), X).twist).toBeCloseTo(0, 9);
    expect(about(fromAxisAngle(Y, deg(40)), X).swing).toBeCloseTo(40, 9);
    // Both: a swing after a twist splits back into the two.
    const both = about(mul(fromAxisAngle(Y, deg(25)), fromAxisAngle(X, deg(60))), X);
    expect(both.twist).toBeCloseTo(60, 6);
    expect(both.swing).toBeCloseTo(25, 6);
    // The same turn written as -q.
    const q = fromAxisAngle(X, deg(50));
    expect(about({ x: -q.x, y: -q.y, z: -q.z, w: -q.w }, X).twist).toBeCloseTo(50, 9);
  });
});
