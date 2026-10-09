import { describe, expect, it } from 'vitest';
import {
  applyMoves,
  invert,
  matchingOptions,
  mirror,
  orderByRepeating,
  parseMoves,
  predictCandidates,
  predictOptions,
  randomScramble,
  solvedState,
  stateToString,
} from '..';

const solved = solvedState();
const picture = (moves: string, start = solved) => stateToString(applyMoves(start, moves));

describe('mirror', () => {
  it("the mirror of R U R' U' is L' U' L U", () => {
    expect(mirror("R U R' U'")).toBe("L' U' L U");
  });

  it('R and L trade places, every turn reverses, and half turns stay half turns', () => {
    expect(mirror('R')).toBe("L'");
    expect(mirror('L')).toBe("R'");
    expect(mirror("U D' F B'")).toBe("U' D F' B");
    expect(mirror('R2 L2 U2 D2 F2 B2')).toBe('L2 R2 U2 D2 F2 B2');
    expect(mirror('')).toBe('');
  });

  it('mirroring twice gives the sequence back', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const sequence = randomScramble(12, seed);
      expect(mirror(mirror(sequence))).toBe(sequence);
    }
  });

  it('the mirrored sequence makes the mirror-image picture', () => {
    // Mirror a picture: swap the left and right faces, flip every face left to right,
    // and swap the two colours L and R.
    const FACE_ORDER = 'URFDLB';
    const mirrorPicture = (state: string) => {
      const faces = FACE_ORDER.split('').map((_, f) => state.slice(f * 9, f * 9 + 9));
      const flipped = (face: string) => [0, 1, 2].map((row) => face.slice(row * 3, row * 3 + 3).split('').reverse().join('')).join('');
      const swapColours = (text: string) => text.replace(/[LR]/g, (c) => (c === 'L' ? 'R' : 'L'));
      const [u, r, f, d, l, b] = faces.map(flipped);
      return swapColours([u, l, f, d, r, b].join(''));
    };
    expect(mirrorPicture(picture(''))).toBe(picture(''));
    for (let seed = 1; seed <= 20; seed++) {
      const sequence = randomScramble(10, seed);
      expect(picture(mirror(sequence)), sequence).toBe(mirrorPicture(picture(sequence)));
    }
  });
});

describe('predictCandidates', () => {
  it('lists the mistakes in a fixed order: backwards, mirrored, last move left out, then one move changed', () => {
    expect(predictCandidates("R U F'")).toEqual([
      { what: 'the sequence played backwards', moves: "F U' R'" },
      { what: 'the mirror image of the sequence', moves: "L' U' F" },
      { what: 'the sequence without its last move', moves: 'R U' },
      { what: 'the sequence with move 3 turned the other way', moves: 'R U F' },
      { what: 'the sequence with move 2 turned the other way', moves: "R U' F'" },
      { what: 'the sequence with move 1 turned the other way', moves: "R' U F'" },
      { what: 'the sequence without move 1', moves: "U F'" },
      { what: 'the sequence without move 2', moves: "R F'" },
      { what: 'the sequence with move 3 made a half turn', moves: 'R U F2' },
      { what: 'the sequence with move 2 made a half turn', moves: "R U2 F'" },
      { what: 'the sequence with move 1 made a half turn', moves: "R2 U F'" },
    ]);
  });

  it('a half turn has no other direction, so it is only offered as a quarter turn', () => {
    const candidates = predictCandidates('R2 L2');
    expect(candidates.map((c) => c.what)).toEqual([
      'the sequence played backwards',
      'the mirror image of the sequence',
      'the sequence without its last move',
      'the sequence without move 1',
      'the sequence with move 2 made a quarter turn',
      'the sequence with move 2 made a quarter turn the other way',
      'the sequence with move 1 made a quarter turn',
      'the sequence with move 1 made a quarter turn the other way',
    ]);
    expect(candidates.map((c) => c.moves)).toEqual(['L2 R2', 'L2 R2', 'R2', 'L2', 'R2 L', "R2 L'", 'R L2', "R' L2"]);
  });

  it('even a single turn has three different wrong pictures', () => {
    // F2 is its own inverse and its own mirror image; what is left is nothing at all, F and F'.
    expect([...predictOptions('F2', 1)].sort()).toEqual(['', 'F', "F'", 'F2']);
    // F: backwards and mirrored are both F'.
    expect([...predictOptions('F', 1)].sort()).toEqual(['', 'F', "F'", 'F2']);
    for (const face of 'URFDLB') {
      for (const suffix of ['', "'", '2']) expect(predictOptions(face + suffix, 1)).toHaveLength(4);
    }
  });

  it('every candidate is readable notation', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const candidate of predictCandidates(randomScramble(1 + (seed % 7), seed))) {
        expect(() => parseMoves(candidate.moves)).not.toThrow();
      }
    }
  });
});

describe('predictOptions', () => {
  it('gives the sequence and the three preferred mistakes when their pictures all differ', () => {
    const options = predictOptions("R U R' U'", 1);
    expect([...options].sort()).toEqual(["R U R' U'", invert("R U R' U'"), mirror("R U R' U'"), "R U R'"].sort());
  });

  it('when candidates collide it falls back to the next ones: R2 L2 is its own inverse and its own mirror image', () => {
    expect(picture(invert('R2 L2'))).toBe(picture('R2 L2'));
    expect(picture(mirror('R2 L2'))).toBe(picture('R2 L2'));
    // So the wrong answers are the next three candidates with new pictures.
    expect([...predictOptions('R2 L2', 1)].sort()).toEqual(['L2', 'R2', 'R2 L', 'R2 L2']);
    // A single half turn: backwards is the same, the mirror image is not.
    expect([...predictOptions('R2', 1)].sort()).toEqual(['', 'L2', 'R', 'R2']);
  });

  it('two candidates with the same picture as each other count once', () => {
    // For U D', leaving out the last move gives U, and so would no other candidate; but the
    // mirror image U' D and the sequence backwards D U' are the same picture.
    expect(picture(invert("U D'"))).toBe(picture(mirror("U D'")));
    const options = predictOptions("U D'", 1);
    expect(new Set(options.map((o) => picture(o))).size).toBe(4);
    expect([...options].sort()).toEqual(["D U'", 'U', "U D'", 'U D'].sort());
  });

  it('always gives four different pictures, exactly one of them the right one', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const sequence = randomScramble(1 + (seed % 9), seed);
      const options = predictOptions(sequence, seed);
      expect(options).toHaveLength(4);
      expect(new Set(options.map((o) => picture(o))).size, sequence).toBe(4);
      expect(matchingOptions(solved, sequence, options), sequence).toHaveLength(1);
    }
  });

  it('the order depends only on the seed: the same seed gives the same order every time', () => {
    for (const seed of [1, 7, 2026]) {
      expect(predictOptions("F R U' B2 D", seed)).toEqual(predictOptions("F R U' B2 D", seed));
    }
    // Different seeds give the same four options in different orders, and the right answer moves about.
    const places = new Map<number, number>();
    for (let seed = 1; seed <= 200; seed++) {
      const options = predictOptions('R U', seed);
      expect([...options].sort()).toEqual([...predictOptions('R U', 1)].sort());
      const [place] = matchingOptions(solved, 'R U', options);
      places.set(place, (places.get(place) ?? 0) + 1);
    }
    expect([...places.keys()].sort()).toEqual([0, 1, 2, 3]);
    for (const count of places.values()) expect(count).toBeGreaterThan(25);
  });

  it('works from a start that is not the solved cube', () => {
    const start = applyMoves(solved, "F2 D' L");
    const options = predictOptions('R U', 3, start);
    expect(new Set(options.map((o) => picture(o, start))).size).toBe(4);
    expect(matchingOptions(start, 'R U', options)).toHaveLength(1);
  });

  it('refuses a sequence with no moves', () => {
    expect(() => predictOptions('', 1)).toThrow('A sequence with no moves has nothing to predict.');
    expect(() => predictOptions('R X', 1)).toThrow('Invalid move "X"');
  });
});

describe('matchingOptions', () => {
  it('finds the options whose picture is the result, however they are written', () => {
    expect(matchingOptions(solved, 'R U', ['R', 'R U', "U' R'", "L' U'"])).toEqual([1]);
    // A different sequence with the same result also matches.
    expect(matchingOptions(solved, 'R2 L2', ['L2 R2', 'R2', 'L2', 'R2 L2'])).toEqual([0, 3]);
    expect(matchingOptions(solved, 'R U', ['R', 'U', 'F', 'B'])).toEqual([]);
  });
});

describe('orderByRepeating', () => {
  it('counts the repeats until the cube is solved again', () => {
    expect(orderByRepeating('R')).toBe(4);
    expect(orderByRepeating("R'")).toBe(4);
    expect(orderByRepeating('R2')).toBe(2);
    expect(orderByRepeating("R L'")).toBe(4);
    expect(orderByRepeating('R2 L2')).toBe(2);
  });

  it('a sequence that does nothing has order 1', () => {
    expect(orderByRepeating('')).toBe(1);
    expect(orderByRepeating("R R'")).toBe(1);
    expect(orderByRepeating("R U U' R'")).toBe(1);
  });

  it('really is the first return: the cube is solved after that many repeats and not before', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const sequence = randomScramble(1 + (seed % 6), seed);
      const order = orderByRepeating(sequence);
      let state = solved;
      for (let n = 1; n <= order; n++) {
        state = applyMoves(state, sequence);
        expect(stateToString(state) === stateToString(solved), `${sequence} after ${n}`).toBe(n === order);
      }
    }
  });

  it('a sequence and its inverse, and a sequence and its mirror image, have the same order', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const sequence = randomScramble(2 + (seed % 8), seed);
      expect(orderByRepeating(invert(sequence))).toBe(orderByRepeating(sequence));
      expect(orderByRepeating(mirror(sequence))).toBe(orderByRepeating(sequence));
    }
  });
});
