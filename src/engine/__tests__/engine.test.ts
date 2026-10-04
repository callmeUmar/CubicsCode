import { describe, expect, it } from 'vitest';
import Cube from 'cubejs';
import {
  ALL_MOVES,
  FACES,
  STICKERS,
  applyMoves,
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
  solvedState,
  stateFromString,
  stateToString,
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
