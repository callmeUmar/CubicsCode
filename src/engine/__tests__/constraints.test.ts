import { describe, expect, it } from 'vitest';
import { constraintViolations, isFaceAllowed, judgeMove, parseMoves, type Constraints } from '..';

const moves = (text: string) => parseMoves(text);
const one = (text: string) => parseMoves(text)[0];

describe('judgeMove', () => {
  it('accepts everything when there are no constraints', () => {
    expect(judgeMove([], one('F'), undefined)).toEqual({ accepted: true, moveCount: 1, overLimit: false });
    expect(judgeMove(moves('R U'), one("B'"), {})).toEqual({ accepted: true, moveCount: 3, overLimit: false });
  });

  it('rejects a turn of a face that is not allowed, in any direction', () => {
    const constraints: Constraints = { allowedMoves: ['R', 'U'] };
    for (const turn of ['F', "F'", 'F2', 'L', 'D2', "B'"]) {
      expect(judgeMove(moves('R U'), one(turn), constraints)).toEqual({
        accepted: false,
        reason: 'face-not-allowed',
        face: turn[0],
      });
    }
  });

  it('accepts every turn of an allowed face', () => {
    const constraints: Constraints = { allowedMoves: ['R', 'U'] };
    for (const turn of ['R', "R'", 'R2', 'U', "U'", 'U2']) {
      expect(judgeMove([], one(turn), constraints)).toMatchObject({ accepted: true, moveCount: 1 });
    }
    expect(isFaceAllowed('R', constraints)).toBe(true);
    expect(isFaceAllowed('F', constraints)).toBe(false);
    expect(isFaceAllowed('F', undefined)).toBe(true);
  });

  it('reports when the count passes maxMoves, and not before', () => {
    const constraints: Constraints = { maxMoves: 3 };
    expect(judgeMove(moves('R U'), one('F'), constraints)).toEqual({ accepted: true, moveCount: 3, overLimit: false });
    expect(judgeMove(moves('R U F'), one('L'), constraints)).toEqual({ accepted: true, moveCount: 4, overLimit: true });
  });

  it('turning the same face again does not add to the count, so it cannot pass the limit', () => {
    const constraints: Constraints = { maxMoves: 3 };
    expect(judgeMove(moves('R U F'), one('F'), constraints)).toEqual({ accepted: true, moveCount: 3, overLimit: false });
    expect(judgeMove(moves('R U F F'), one("F'"), constraints)).toEqual({ accepted: true, moveCount: 3, overLimit: false });
  });

  it('checks the face before the limit', () => {
    const constraints: Constraints = { allowedMoves: ['R'], maxMoves: 1 };
    expect(judgeMove(moves('R'), one('U'), constraints)).toMatchObject({ accepted: false });
  });
});

describe('constraintViolations', () => {
  it('is empty for a sequence that fits', () => {
    expect(constraintViolations(moves("R U R' U'"), { allowedMoves: ['R', 'U'], maxMoves: 4 })).toEqual([]);
    expect(constraintViolations(moves('F B'), undefined)).toEqual([]);
  });

  it('names each turn of a face that is not allowed, once', () => {
    expect(constraintViolations(moves("R F R' F F2"), { allowedMoves: ['R', 'U'] })).toEqual([
      'uses F, F2, but only turns of R, U are allowed',
    ]);
  });

  it('says when the sequence is over the limit', () => {
    expect(constraintViolations(moves('R U F L'), { maxMoves: 3 })).toEqual(['takes 4 moves, but the limit is 3']);
    // Counted as moves, not as turns: R R is one move.
    expect(constraintViolations(moves('R R U F'), { maxMoves: 3 })).toEqual([]);
  });

  it('reports both problems together', () => {
    expect(constraintViolations(moves('R U F'), { allowedMoves: ['R'], maxMoves: 2 })).toHaveLength(2);
  });
});
