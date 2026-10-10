import { describe, expect, it } from 'vitest';
import { applyMoves, isSolved, orderByRepeating, solvedState } from '../engine';
import { OPTION_LETTERS, judgeCount, parseCount, wrongAnswersText } from './answers';

describe('parseCount', () => {
  it('reads a whole number of at least 1', () => {
    expect(parseCount('6')).toBe(6);
    expect(parseCount(' 105 ')).toBe(105);
    expect(parseCount('1260')).toBe(1260);
    expect(parseCount('007')).toBe(7);
  });

  it('refuses everything else', () => {
    for (const text of ['', '  ', '0', '-3', '6.0', '6,5', '1e3', 'six', '6 times', '+6', '1234567890']) {
      expect(parseCount(text), JSON.stringify(text)).toBeNull();
    }
  });
});

describe('small texts', () => {
  it('counts wrong answers in words', () => {
    expect(wrongAnswersText(1)).toBe('1 wrong answer');
    expect(wrongAnswersText(0)).toBe('0 wrong answers');
    expect(wrongAnswersText(4)).toBe('4 wrong answers');
  });

  it('there is a letter for each of the four options', () => {
    expect(OPTION_LETTERS).toEqual(['A', 'B', 'C', 'D']);
  });
});

describe('judgeCount', () => {
  it('tells the first return from a later one and from no return at all', () => {
    expect(judgeCount(6, 6)).toBe('right');
    expect(judgeCount(12, 6)).toBe('multiple');
    expect(judgeCount(18, 6)).toBe('multiple');
    expect(judgeCount(3, 6)).toBe('wrong');
    expect(judgeCount(7, 6)).toBe('wrong');
    expect(judgeCount(1, 6)).toBe('wrong');
  });

  it('says what the cube really does: solved after a count exactly when the verdict is not "wrong"', () => {
    for (const sequence of ['R2 U2', "R U R' U'", 'R U', "R L'"]) {
      const order = orderByRepeating(sequence);
      let state = solvedState();
      for (let count = 1; count <= 3 * order; count++) {
        state = applyMoves(state, sequence);
        expect(judgeCount(count, order) !== 'wrong', `${sequence} x ${count}`).toBe(isSolved(state));
      }
    }
  });
});
