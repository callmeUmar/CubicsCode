import { describe, expect, it } from 'vitest';
import {
  applyMoves,
  crossMask,
  findShortestSolution,
  formatMoves,
  matchesGoal,
  randomScramble,
  solvedState,
} from '..';

const solved = solvedState();

describe('findShortestSolution', () => {
  it('returns no moves when the start already matches', () => {
    expect(findShortestSolution(solved, solved, undefined, 3)).toEqual([]);
  });

  it('finds the single move that undoes a single move', () => {
    for (const [move, undo] of [['R', "R'"], ["U'", 'U'], ['F2', 'F2']]) {
      expect(formatMoves(findShortestSolution(applyMoves(solved, move), solved, undefined, 3)!)).toBe(undo);
    }
  });

  it("solves the trigger in 4 and proves nothing shorter exists", () => {
    const start = applyMoves(solved, "R U R' U'");
    expect(findShortestSolution(start, solved, undefined, 3)).toBeNull();
    const solution = findShortestSolution(start, solved, undefined, 4)!;
    expect(solution).toHaveLength(4);
    expect(matchesGoal(applyMoves(start, solution), solved)).toBe(true);
  });

  it('finds a solution no longer than the scramble, and it works', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const length = 1 + (seed % 5);
      const start = applyMoves(solved, randomScramble(length, seed));
      const solution = findShortestSolution(start, solved, undefined, length)!;
      expect(solution).not.toBeNull();
      expect(solution.length).toBeLessThanOrEqual(length);
      expect(matchesGoal(applyMoves(start, solution), solved)).toBe(true);
    }
  });

  it('merges moves that cancel: "U D U" needs only two moves', () => {
    expect(findShortestSolution(applyMoves(solved, 'U D U'), solved, undefined, 3)).toHaveLength(2);
  });

  it('reaches a goal that is not the solved cube', () => {
    const goal = applyMoves(solved, 'R2 L2 U2 D2 F2 B2');
    const start = applyMoves(solved, 'R2 L2 U2');
    expect(findShortestSolution(start, goal, undefined, 4)).toHaveLength(3);
  });

  it('with a mask, only the counted stickers have to match', () => {
    const mask = crossMask('U');
    const start = applyMoves(solved, "L F L2 F R2 L2 D' B");
    expect(findShortestSolution(start, solved, mask, 4)).toBeNull();
    const solution = findShortestSolution(start, solved, mask, 6)!;
    expect(solution).toHaveLength(5);
    expect(matchesGoal(applyMoves(start, solution), solved, mask)).toBe(true);
    expect(matchesGoal(applyMoves(start, solution), solved)).toBe(false);
  });

  it('respects the depth cap', () => {
    expect(findShortestSolution(applyMoves(solved, randomScramble(20, 1)), solved, undefined, 4)).toBeNull();
  });
});
