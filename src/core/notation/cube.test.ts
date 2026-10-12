import { describe, expect, it } from 'vitest';
import { applyMoves, cubeNotation, cubePuzzle, isSolved, sameState, solvedState, type PuzzleMove } from '..';

/** The state after a sequence on a solved cube. */
const after = (size: number, text: string) => applyMoves(cubePuzzle(size), solvedState(cubePuzzle(size)), cubeNotation(size).parse(text));
const sameAfter = (size: number, a: string, b: string) => sameState(after(size, a), after(size, b));

describe('cube notation: face turns (WCA 12a1)', () => {
  const n = cubeNotation(3);

  it('reads the six faces, with nothing, a prime or a 2', () => {
    // R, U and F are the positive ends of x, y and z; a face turn is clockwise seen from outside that face.
    const right: PuzzleMove = { axis: 0, from: 2, to: 2, turns: 1 };
    expect(n.parse('R')).toEqual([right]);
    expect(n.parse("R'")).toEqual([{ ...right, turns: 3 }]);
    expect(n.parse('R2')).toEqual([{ ...right, turns: 2 }]);
    expect(n.parse('U F')).toEqual([
      { axis: 1, from: 2, to: 2, turns: 1 },
      { axis: 2, from: 2, to: 2, turns: 1 },
    ]);
    // L, D and B are the negative ends: clockwise seen from their own side is the other way round the axis.
    expect(n.parse("L D B'")).toEqual([
      { axis: 0, from: 0, to: 0, turns: 3 },
      { axis: 1, from: 0, to: 0, turns: 3 },
      { axis: 2, from: 0, to: 0, turns: 1 },
    ]);
  });

  it('separates moves by any white space and accepts the curly apostrophe', () => {
    expect(n.format(n.parse("  R\tU’\n F2 "))).toBe("R U' F2");
    expect(n.parse('')).toEqual([]);
  });

  it('prints each face turn the way it is written', () => {
    for (const text of ['R', "R'", 'R2', 'L', "L'", 'L2', 'U', "D'", 'F2', 'B']) expect(n.format(n.parse(text))).toBe(text);
  });
});

describe('cube notation: outer blocks (WCA 12a2)', () => {
  it('Rw is two layers; nRw is n layers, with 1 < n < N', () => {
    const n = cubeNotation(5);
    expect(n.parse('Rw')).toEqual([{ axis: 0, from: 3, to: 4, turns: 1 }]);
    expect(n.parse('3Rw')).toEqual([{ axis: 0, from: 2, to: 4, turns: 1 }]);
    expect(n.parse('4Rw2')).toEqual([{ axis: 0, from: 1, to: 4, turns: 2 }]);
    expect(n.parse("3Lw'")).toEqual([{ axis: 0, from: 0, to: 2, turns: 1 }]);
    expect(n.parse('Dw')).toEqual([{ axis: 1, from: 0, to: 1, turns: 3 }]);
  });

  it('2Rw and Rw are the same move, printed as Rw (the Regulations give this very example)', () => {
    for (const size of [3, 4, 5, 6, 7]) {
      const n = cubeNotation(size);
      expect(n.parse('2Rw')).toEqual(n.parse('Rw'));
      expect(n.format(n.parse("2Rw 2Uw' 2Fw2"))).toBe("Rw Uw' Fw2");
    }
  });

  it('refuses the examples the Regulations call invalid', () => {
    // "1Rw is not valid notation for any NxNxN Cube, and 3Rw is not valid notation for the 2x2x2 Cube or the
    // 3x3x3 Cube (but 3Rw is valid notation for the 4x4x4 Cube and larger NxNxN Cubes)."
    for (const size of [2, 3, 4, 5, 6, 7]) expect(() => cubeNotation(size).parse('1Rw')).toThrow(/Invalid move "1Rw"/);
    expect(() => cubeNotation(2).parse('3Rw')).toThrow(/Invalid move "3Rw" on the 2x2/);
    expect(() => cubeNotation(3).parse('3Rw')).toThrow(/Invalid move "3Rw" on the 3x3/);
    for (const size of [4, 5, 6, 7]) expect(cubeNotation(size).parse('3Rw')).toHaveLength(1);
  });

  it('the 2x2 has no wide turns at all', () => {
    expect(() => cubeNotation(2).parse('Rw')).toThrow(/the 2x2 has none/);
    expect(() => cubeNotation(2).parse('2Rw')).toThrow(/Invalid move/);
  });

  it('a wide turn is its layers turned one after another', () => {
    expect(sameAfter(4, 'Rw', 'R 2R')).toBe(true);
    expect(sameAfter(7, "3Uw'", "U' 2U' 3U'")).toBe(true);
    expect(sameAfter(6, '3Lw2', 'L2 2L2 3L2')).toBe(true);
  });

  it('a block of all layers but one is the far face turned the other way, seen with the cube turned over', () => {
    // 3Rw on a 4x4 turns everything except the left face: the same as turning the whole cube (x) and then
    // turning the left face back (L).
    expect(sameAfter(4, '3Rw', 'x L')).toBe(true);
    expect(sameAfter(3, 'Rw', 'x L')).toBe(true);
    expect(sameAfter(5, "4Uw'", "y' D'")).toBe(true);
  });
});

describe('cube notation: rotations (WCA 12a4)', () => {
  it('x, y and z turn the whole cube the same way as R, U and F', () => {
    for (const size of [2, 3, 4, 5, 6, 7]) {
      const n = cubeNotation(size);
      expect(n.parse("x y' z2")).toEqual([
        { axis: 0, from: 0, to: size - 1, turns: 1 },
        { axis: 1, from: 0, to: size - 1, turns: 3 },
        { axis: 2, from: 0, to: size - 1, turns: 2 },
      ]);
      expect(n.format(n.parse("x y' z2"))).toBe("x y' z2");
    }
    // "x (same direction as R or L')": on a 2x2, R and L' together are x.
    expect(sameAfter(2, 'x', "R L'")).toBe(true);
    expect(sameAfter(2, 'y', "U D'")).toBe(true);
    expect(sameAfter(2, 'z', "F B'")).toBe(true);
    expect(sameAfter(3, 'x', "R 2R L'")).toBe(true);
  });

  it('a rotation leaves the cube solved', () => {
    const puzzle = cubePuzzle(5);
    expect(isSolved(puzzle, after(5, "x y z' x2"))).toBe(true);
  });
});

describe('cube notation: single inner layers and inner blocks (the extension)', () => {
  it('2R is the second layer from the right, alone', () => {
    const n = cubeNotation(4);
    expect(n.parse('2R')).toEqual([{ axis: 0, from: 2, to: 2, turns: 1 }]);
    expect(n.parse("2L'")).toEqual([{ axis: 0, from: 1, to: 1, turns: 1 }]);
    expect(sameAfter(4, '2R', "Rw R'")).toBe(true);
    expect(sameAfter(4, '2L', "Lw L'")).toBe(true);
    expect(sameAfter(7, '3F2', '3Fw2 Fw2')).toBe(true);
  });

  it('2-3Rw is the block of layers 2 to 3 from the right', () => {
    const n = cubeNotation(5);
    expect(n.parse('2-3Rw')).toEqual([{ axis: 0, from: 2, to: 3, turns: 1 }]);
    expect(sameAfter(5, '2-3Rw', "3Rw R'")).toBe(true);
    expect(sameAfter(7, "2-4Dw'", "4Dw' D")).toBe(true);
  });

  it('an inner layer is printed from the face it is nearer to, and from R, U or F in the exact middle', () => {
    const four = cubeNotation(4);
    // The third layer from the right of a 4x4 is the second from the left, turning the other way.
    expect(four.parse('3R')).toEqual(four.parse("2L'"));
    expect(four.format(four.parse('3R'))).toBe("2L'");
    expect(four.format(four.parse("3U' 3F2 2B"))).toBe('2D 2B2 2B');
    const five = cubeNotation(5);
    expect(five.format(five.parse("3L 3D' 3B2"))).toBe("3R' 3U 3F2");
    expect(five.format(five.parse('4R'))).toBe("2L'");
    const three = cubeNotation(3);
    expect(three.format(three.parse("2L 2D 2B"))).toBe("2R' 2U' 2F'");
    const seven = cubeNotation(7);
    expect(seven.format(seven.parse('5-6Rw'))).toBe("2-3Lw'");
    expect(seven.format(seven.parse('3-5Uw'))).toBe('3-5Uw');
    expect(seven.format(seven.parse('2-5Uw'))).toBe('2-5Uw');
    expect(seven.format(seven.parse('3-6Uw'))).toBe("2-5Dw'");
  });

  it('refuses layer numbers the cube does not have', () => {
    expect(() => cubeNotation(4).parse('1R')).toThrow(/numbered from 2 to 3/);
    expect(() => cubeNotation(4).parse('4R')).toThrow(/numbered from 2 to 3/);
    expect(() => cubeNotation(2).parse('2R')).toThrow(/Invalid move "2R" on the 2x2/);
    expect(() => cubeNotation(5).parse('1-3Rw')).toThrow(/range of inner layers/);
    expect(() => cubeNotation(5).parse('2-5Rw')).toThrow(/range of inner layers/);
    expect(() => cubeNotation(5).parse('3-3Rw')).toThrow(/range of inner layers/);
    expect(() => cubeNotation(5).parse('3-2Rw')).toThrow(/range of inner layers/);
    expect(() => cubeNotation(5).parse('2-3R')).toThrow(/written with w/);
    expect(() => cubeNotation(5).parse('02R')).toThrow(/Invalid move/);
  });
});

describe('cube notation: what it refuses', () => {
  it('names the move and the cube in the message', () => {
    expect(() => cubeNotation(4).parse('R U Q')).toThrow('Invalid move "Q" on the 4x4');
  });

  it('refuses slice letters, lower-case letters and anything else', () => {
    for (const token of ['M', 'E', 'S', 'r', 'u', 'Rw3', "R''", 'R2\'', 'RU', 'X', '[r]', 'w', '2', "'"]) {
      expect(() => cubeNotation(5).parse(token), token).toThrow(/Invalid move/);
    }
  });

  it('refuses to print something that is not a move of the cube', () => {
    const n = cubeNotation(3);
    expect(() => n.formatMove({ axis: 0, from: 0, to: 3, turns: 1 })).toThrow(/Not a move of the 3x3/);
    expect(() => n.formatMove({ axis: 0, from: 0, to: 0, turns: 4 })).toThrow(/Not a move of the 3x3/);
    expect(() => n.formatMove({ axis: 5, from: 0, to: 0, turns: 1 })).toThrow(/Not a move of the 3x3/);
  });
});
