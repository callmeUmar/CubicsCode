import { describe, expect, it } from 'vitest';
import Cube from 'cubejs';
import {
  ALL_MOVES,
  FACES,
  FACE_NORMAL,
  OPPOSITE_FACE,
  STICKERS,
  Z2_RELABEL,
  applyMoves,
  commutator,
  countMoves,
  crossMask,
  flipAllEdges,
  formatMove,
  formatMoves,
  fullMask,
  invert,
  isSolved,
  layerMask,
  maskFromString,
  matchesGoal,
  parseMoves,
  pieceKind,
  randomScramble,
  relabelMoves,
  rotateQuarter,
  seededRandom,
  simplify,
  simplifyMoves,
  solvedState,
  stateFromString,
  stateToString,
  type CubeState,
  type Vec3,
} from '..';

const solved = solvedState();
const repeat = (moves: string, times: number) => Array(times).fill(moves).join(' ');

describe('state', () => {
  it('has 54 stickers, nine of each colour, and starts solved', () => {
    expect(solved).toHaveLength(54);
    for (const face of FACES) expect(solved.filter((c) => c === face)).toHaveLength(9);
    expect(isSolved(solved)).toBe(true);
    expect(stateToString(solved)).toBe('UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB');
  });

  it('round-trips through a state description and rejects bad ones', () => {
    const state = applyMoves(solved, "R U2 F' L D B2");
    expect(stateFromString(stateToString(state))).toEqual(state);
    expect(() => stateFromString('UUU')).toThrow();
    expect(() => stateFromString('X'.repeat(54))).toThrow();
    // Centers swapped: U and D centres exchanged.
    const swapped = stateToString(solved).split('');
    [swapped[4], swapped[31]] = [swapped[31], swapped[4]];
    expect(() => stateFromString(swapped.join(''))).toThrow();
  });

  it('does not mutate the state it is given', () => {
    const before = [...solved];
    applyMoves(solved, 'R U F');
    expect(solved).toEqual(before);
  });
});

describe('notation', () => {
  it('parses and formats all 18 moves', () => {
    expect(ALL_MOVES).toHaveLength(18);
    for (const move of ALL_MOVES) expect(parseMoves(formatMove(move))).toEqual([move]);
    expect(formatMoves(parseMoves("  R U  R' U2 "))).toBe("R U R' U2");
    expect(parseMoves('')).toEqual([]);
  });

  it('rejects unknown moves', () => {
    for (const bad of ['X', 'R3', "R2'", 'r', 'x', 'RU']) expect(() => parseMoves(bad)).toThrow();
  });

  it('inverts sequences', () => {
    expect(invert("R U R' U'")).toBe("U R U' R'");
    expect(invert("R U R' U R U2 R'")).toBe("R U2 R' U' R U' R'");
    expect(invert('')).toBe('');
  });

  it('counts moves in the half-turn metric', () => {
    expect(countMoves('R2 L2 U2 D2 F2 B2')).toBe(6);
    expect(countMoves('')).toBe(0);
  });

  it('counts a run of turns of the same face as one move', () => {
    expect(countMoves('R R')).toBe(1);
    expect(countMoves('R U R')).toBe(3);
    expect(countMoves('R2 R')).toBe(1);
    // Even when the run cancels out, and however long it is.
    expect(countMoves("R R'")).toBe(1);
    expect(countMoves("R R R R U U' R")).toBe(3);
    // Opposite faces are different faces: no merging across them when counting.
    expect(countMoves("R L R'")).toBe(3);
    expect(countMoves(parseMoves('F F2 B'))).toBe(2);
  });

  it('a sequence with no repeated face counts as its length', () => {
    for (let seed = 0; seed < 20; seed++) expect(countMoves(randomScramble(15, seed))).toBe(15);
  });
});

describe('simplify', () => {
  it('merges consecutive turns of the same face', () => {
    expect(simplify('R R')).toBe('R2');
    expect(simplify('R R2')).toBe("R'");
    expect(simplify("R R'")).toBe('');
    expect(simplify('R R R R')).toBe('');
    expect(simplify("U' U'")).toBe('U2');
    expect(simplify('F2 F2')).toBe('');
  });

  it('merges across turns of the opposite face', () => {
    expect(simplify("R L R'")).toBe('L');
    expect(simplify('R L R')).toBe('R2 L');
    expect(simplify("U D2 U' D2")).toBe('');
    expect(simplify('R L R2 L2 R')).toBe("L'");
  });

  it('does not merge across any other face', () => {
    expect(simplify("R U R'")).toBe("R U R'");
    expect(simplify("R U R' U'")).toBe("R U R' U'");
  });

  it('keeps going until nothing changes', () => {
    // Each cancellation exposes the next one.
    expect(simplify("R U F F' U' R'")).toBe('');
    expect(simplify("U R L R' L' U'")).toBe('');
    expect(simplify("R U U' L R'")).toBe('L');
    expect(simplify("F R U2 U2 R' B")).toBe('F B');
  });

  it('leaves an empty or already simple sequence alone', () => {
    expect(simplify('')).toBe('');
    expect(simplifyMoves([])).toEqual([]);
    expect(simplify("R U R' U R U2 R'")).toBe("R U R' U R U2 R'");
  });

  it('does not change the moves it is given', () => {
    const moves = parseMoves("R R' U");
    const copy = [...moves];
    simplifyMoves(moves);
    expect(moves).toEqual(copy);
  });

  it('on 500 random sequences: same cube state, never longer, and idempotent', () => {
    const turnsOf = [1, 2, 3] as const;
    for (let seed = 1; seed <= 500; seed++) {
      const random = seededRandom(seed);
      // Few faces and a random length, so repeats and opposite-face sandwiches are common.
      const faces = seed % 3 === 0 ? FACES : seed % 3 === 1 ? (['R', 'L', 'U'] as const) : (['F', 'B'] as const);
      const length = Math.floor(random() * 30);
      const moves = Array.from({ length }, () => ({
        face: faces[Math.floor(random() * faces.length)],
        turns: turnsOf[Math.floor(random() * 3)],
      }));
      const simple = simplifyMoves(moves);

      expect(applyMoves(solved, simple)).toEqual(applyMoves(solved, moves));
      expect(simple.length).toBeLessThanOrEqual(moves.length);
      expect(countMoves(simple)).toBeLessThanOrEqual(countMoves(moves));
      expect(simplifyMoves(simple)).toEqual(simple);
      // Fully merged: no face twice in a row, and none repeated across its opposite.
      expect(countMoves(simple)).toBe(simple.length);
      for (let i = 2; i < simple.length; i++) {
        const sandwich = simple[i].face === simple[i - 2].face && simple[i - 1].face === OPPOSITE_FACE[simple[i].face];
        expect(sandwich).toBe(false);
      }
    }
  });
});

describe('commutator', () => {
  it("is A B A' B', with a setup wrapped round it if there is one", () => {
    expect(commutator("R U R'", 'D')).toBe("R U R' D R U' R' D'");
    expect(commutator('R', 'U')).toBe("R U R' U'");
    expect(commutator("R U R'", 'D', 'F2')).toBe("F2 R U R' D R U' R' D' F2");
    expect(commutator("R U R'", 'D', "L' B")).toBe("L' B R U R' D R U' R' D' B' L");
  });

  it('does nothing when the two parts do not touch the same pieces', () => {
    expect(isSolved(applyMoves(solved, commutator('U', 'D2')))).toBe(true);
    expect(isSolved(applyMoves(solved, commutator('R2', "L'")))).toBe(true);
  });

  it('undone by the commutator of the same parts the other way round', () => {
    const forward = commutator("R U R'", 'D');
    const back = commutator('D', "R U R'");
    expect(isSolved(applyMoves(solved, `${forward} ${back}`))).toBe(true);
    expect(invert(forward)).toBe(back);
  });

  it('with a setup, does the same thing to different pieces: the setup is undone at the end', () => {
    const plain = applyMoves(solved, commutator("R U R'", 'D'));
    const withSetup = applyMoves(solved, commutator("R U R'", 'D', 'F'));
    const changed = (state: CubeState) => state.filter((color, i) => color !== solved[i]).length;
    expect(changed(withSetup)).toBe(changed(plain));
    expect(withSetup).not.toEqual(plain);
  });
});

describe('relabelling moves for a turned cube', () => {
  /** The cube as it looks after turning the whole thing by z2: stickers move, and so do the colours' names. */
  function turnedByZ2(state: CubeState): CubeState {
    const halfTurnAboutFront = (v: Vec3) => rotateQuarter(rotateQuarter(v, 'F'), 'F');
    const same = (a: Vec3, b: Vec3) => a.every((x, i) => x === b[i]);
    const turned = [...state];
    for (const from of STICKERS) {
      const to = STICKERS.find(
        (s) => same(s.cubie, halfTurnAboutFront(from.cubie)) && same(s.normal, halfTurnAboutFront(from.normal)),
      )!;
      turned[to.index] = Z2_RELABEL[state[from.index]];
    }
    return turned;
  }

  it('Z2_RELABEL is where a half turn about the front-back axis really sends each face', () => {
    for (const face of FACES) {
      const normal = rotateQuarter(rotateQuarter(FACE_NORMAL[face], 'F'), 'F');
      const lands = FACES.find((f) => FACE_NORMAL[f].every((x, i) => x === normal[i]));
      expect(Z2_RELABEL[face]).toBe(lands);
    }
  });

  it('changes only the face letters', () => {
    expect(relabelMoves("U D' R2 L F B'", Z2_RELABEL)).toBe("D U' L2 R F B'");
    expect(relabelMoves('', Z2_RELABEL)).toBe('');
    expect(relabelMoves(relabelMoves("R U R' U'", Z2_RELABEL), Z2_RELABEL)).toBe("R U R' U'");
  });

  it('gives exactly the turned cube: relabelled moves on solved = the original result turned by z2', () => {
    expect(turnedByZ2(solved)).toEqual(solved);
    for (let seed = 1; seed <= 40; seed++) {
      const scramble = randomScramble(25, seed);
      expect(applyMoves(solved, relabelMoves(scramble, Z2_RELABEL))).toEqual(turnedByZ2(applyMoves(solved, scramble)));
    }
  });
});

describe('moves', () => {
  it('each move changes the cube and keeps the centers', () => {
    for (const move of ALL_MOVES) {
      const state = applyMoves(solved, [move]);
      expect(isSolved(state)).toBe(false);
      for (const s of STICKERS) if (pieceKind(s.cubie) === 'center') expect(state[s.index]).toBe(s.face);
    }
  });

  it('every move applied 4 times returns to solved', () => {
    for (const move of ALL_MOVES) {
      expect(isSolved(applyMoves(solved, repeat(formatMove(move), 4)))).toBe(true);
    }
  });

  it('a quarter turn has order exactly 4 and a half turn order 2', () => {
    for (const face of FACES) {
      expect(isSolved(applyMoves(solved, repeat(face, 2)))).toBe(false);
      expect(isSolved(applyMoves(solved, repeat(`${face}2`, 2)))).toBe(true);
      expect(applyMoves(solved, `${face} ${face}`)).toEqual(applyMoves(solved, `${face}2`));
      expect(applyMoves(solved, `${face} ${face} ${face}`)).toEqual(applyMoves(solved, `${face}'`));
    }
  });

  it('a move followed by its inverse returns to solved', () => {
    for (const move of ALL_MOVES) {
      const notation = formatMove(move);
      expect(isSolved(applyMoves(solved, `${notation} ${invert(notation)}`))).toBe(true);
    }
  });

  it('a sequence followed by its inverse returns to solved', () => {
    const scramble = randomScramble(40, 7);
    expect(isSolved(applyMoves(solved, scramble))).toBe(false);
    expect(isSolved(applyMoves(solved, `${scramble} ${invert(scramble)}`))).toBe(true);
  });

  it('"R U" repeated 105 times returns to solved, and not sooner', () => {
    expect(isSolved(applyMoves(solved, repeat('R U', 105)))).toBe(true);
    for (let n = 1; n < 105; n++) expect(isSolved(applyMoves(solved, repeat('R U', n)))).toBe(false);
  });

  it(`"R U R' U'" repeated 6 times returns to solved, and not sooner`, () => {
    expect(isSolved(applyMoves(solved, repeat("R U R' U'", 6)))).toBe(true);
    for (let n = 1; n < 6; n++) expect(isSolved(applyMoves(solved, repeat("R U R' U'", n)))).toBe(false);
  });

  it('turns the right stickers: R brings the front column up to the top face', () => {
    const state = applyMoves(solved, 'R');
    // Right column of U (indices 2, 5, 8) now shows green (F).
    expect([state[2], state[5], state[8]]).toEqual(['F', 'F', 'F']);
    // Right column of F (20, 23, 26) now shows yellow (D).
    expect([state[20], state[23], state[26]]).toEqual(['D', 'D', 'D']);
  });

  it('agrees with the cubejs reference implementation on random scrambles', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const scramble = randomScramble(30, seed);
      const reference = new Cube();
      reference.move(scramble);
      expect(stateToString(applyMoves(solved, scramble))).toBe(reference.asString());
    }
  });
});

describe('goals and masks', () => {
  it('matches without a mask only when every sticker agrees', () => {
    expect(matchesGoal(solved, solved)).toBe(true);
    expect(matchesGoal(applyMoves(solved, 'R'), solved)).toBe(false);
    expect(matchesGoal(applyMoves(solved, 'R'), solved, fullMask())).toBe(false);
  });

  it('cross mask: 8 edge stickers plus 6 centers', () => {
    const mask = crossMask('U');
    expect(mask.filter(Boolean)).toHaveLength(14);
    // D never touches the white cross; R breaks it.
    expect(matchesGoal(applyMoves(solved, 'D2'), solved, mask)).toBe(true);
    expect(matchesGoal(applyMoves(solved, 'R'), solved, mask)).toBe(false);
    // Moving only corners keeps the cross.
    expect(matchesGoal(applyMoves(solved, "R' F R' B2 R F' R' B2 R2"), solved, mask)).toBe(true);
    // Cross edges in place but flipped must not match.
    expect(matchesGoal(flipAllEdges(solved), solved, mask)).toBe(false);
  });

  it('layer mask: 21 layer stickers plus the 5 other centers', () => {
    const mask = layerMask('U');
    expect(mask.filter(Boolean)).toHaveLength(26);
    expect(matchesGoal(applyMoves(solved, "D2 "), solved, mask)).toBe(true);
    expect(matchesGoal(applyMoves(solved, "R U R' U'"), solved, mask)).toBe(false);
  });

  it('reads a hand-written mask', () => {
    const mask = maskFromString(`${'.'.repeat(9)} ${'X'.repeat(45)}`);
    expect(mask.slice(0, 9).every((m) => !m)).toBe(true);
    expect(mask.slice(9).every(Boolean)).toBe(true);
    expect(() => maskFromString('...')).toThrow();
  });

  it('flipAllEdges flips 12 edges, leaves corners alone and undoes itself', () => {
    const flipped = flipAllEdges(solved);
    const changed = STICKERS.filter((s) => flipped[s.index] !== solved[s.index]);
    expect(changed).toHaveLength(24);
    expect(changed.every((s) => pieceKind(s.cubie) === 'edge')).toBe(true);
    expect(flipAllEdges(flipped)).toEqual(solved);
  });
});

describe('randomScramble', () => {
  it('is deterministic for a seed and differs between seeds', () => {
    expect(randomScramble(20, 42)).toBe(randomScramble(20, 42));
    expect(randomScramble(20, 42)).not.toBe(randomScramble(20, 43));
  });

  it('can be limited to some faces, and is unchanged when it is not', () => {
    for (let seed = 0; seed < 30; seed++) {
      const moves = parseMoves(randomScramble(15, seed, ['U', 'R', 'F']));
      expect(moves).toHaveLength(15);
      expect(moves.every((m) => 'URF'.includes(m.face))).toBe(true);
      for (let i = 1; i < moves.length; i++) expect(moves[i].face).not.toBe(moves[i - 1].face);
      // Naming all six faces is the same as naming none.
      expect(randomScramble(20, seed, FACES)).toBe(randomScramble(20, seed));
    }
    // The seeded scrambles existing problems were built from must never change.
    expect(randomScramble(20, 2026)).toBe("F D2 U L' R U2 F R F' D R L' B' R F D' R' U F' L2");
    expect(randomScramble(8, 3)).toBe("L F L2 F R2 L2 D' B");
    expect(() => randomScramble(5, 1, ['R'])).toThrow(/at least two different faces/);
    expect(randomScramble(1, 1, ['R'])).toMatch(/^R/);
  });

  it('has the requested length and no wasted moves', () => {
    const opposite: Record<string, string> = { U: 'D', D: 'U', L: 'R', R: 'L', F: 'B', B: 'F' };
    for (let seed = 0; seed < 50; seed++) {
      const moves = parseMoves(randomScramble(25, seed));
      expect(moves).toHaveLength(25);
      for (let i = 1; i < moves.length; i++) {
        expect(moves[i].face).not.toBe(moves[i - 1].face);
        if (i >= 2 && moves[i].face === moves[i - 2].face) {
          expect(moves[i - 1].face).not.toBe(opposite[moves[i].face]);
        }
      }
    }
  });
});
