import { describe, expect, it } from 'vitest';
import { IDENTITY, closeRotations, matKey, multiply, quarterTurn, rotate, type Mat3, type Vec3 } from '.';

const QUARTERS = [quarterTurn(0), quarterTurn(1), quarterTurn(2)];

/** The determinant of a 3x3 matrix. */
const determinant = (m: Mat3) =>
  m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) -
  m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) +
  m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);

describe('quarterTurn', () => {
  it('turns clockwise as seen from the positive end of its axis', () => {
    // Looking at the right face from the right, the top (+y) goes to the back (-z), and the back to the bottom.
    expect(rotate(quarterTurn(0), [0, 1, 0])).toEqual([0, 0, -1]);
    expect(rotate(quarterTurn(0), [0, 0, -1])).toEqual([0, -1, 0]);
    // Looking down at the top face, the front (+z) goes to the left (-x).
    expect(rotate(quarterTurn(1), [0, 0, 1])).toEqual([-1, 0, 0]);
    // Looking at the front face, the top (+y) goes to the right (+x).
    expect(rotate(quarterTurn(2), [0, 1, 0])).toEqual([1, 0, 0]);
  });

  it('leaves its own axis alone and comes back after exactly four turns', () => {
    QUARTERS.forEach((quarter, axis) => {
      const along: Vec3 = [axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0];
      expect(rotate(quarter, along)).toEqual(along);
      const half = multiply(quarter, quarter);
      const three = multiply(quarter, half);
      expect([quarter, half, three].map(matKey)).not.toContain(matKey(IDENTITY));
      expect(multiply(quarter, three)).toEqual(IDENTITY);
    });
  });
});

describe('closeRotations', () => {
  const group = closeRotations(QUARTERS);

  it('finds exactly the rotations of a cube', () => {
    // Counted independently: a rotation that puts a cube back onto itself sends each axis to an axis, either way
    // round, without mirroring. So it is a matrix with one +1 or -1 in each row and column and determinant +1.
    const expected = new Set<string>();
    const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
    for (const order of orders) {
      for (let signs = 0; signs < 8; signs++) {
        const rows = [0, 1, 2].map((row) => [0, 1, 2].map((col) => (order[row] === col ? (signs & (1 << row) ? -1 : 1) : 0)));
        const m = rows as unknown as Mat3;
        if (determinant(m) === 1) expected.add(matKey(m));
      }
    }
    expect(new Set(group.elements.map(matKey))).toEqual(expected);
    expect(group.size).toBe(expected.size);
  });

  it('starts with "do nothing"', () => {
    expect(group.elements[0]).toEqual(IDENTITY);
    expect(group.indexOf(IDENTITY)).toBe(0);
  });

  it('has a product table that matches multiplying the matrices', () => {
    for (let a = 0; a < group.size; a++) {
      for (let b = 0; b < group.size; b++) {
        expect(group.elements[group.product[a][b]]).toEqual(multiply(group.elements[a], group.elements[b]));
      }
    }
  });

  it('has an inverse for every rotation', () => {
    for (let a = 0; a < group.size; a++) {
      expect(group.product[a][group.inverse[a]]).toBe(0);
      expect(group.product[group.inverse[a]][a]).toBe(0);
    }
  });

  it('does not know rotations that are not in it', () => {
    const mirror: Mat3 = [[-1, 0, 0], [0, 1, 0], [0, 0, 1]];
    expect(group.indexOf(mirror)).toBe(-1);
  });

  it('a single quarter turn gives only the four turns about that axis', () => {
    expect(closeRotations([quarterTurn(1)]).size).toBe(4);
  });

  it('refuses turns that never close up', () => {
    // A stretch is not a rotation: combining it with itself gives something new every time.
    const stretch: Mat3 = [[2, 0, 0], [0, 1, 0], [0, 0, 1]];
    expect(() => closeRotations([stretch])).toThrow(/more than \d+ rotations/);
  });
});
