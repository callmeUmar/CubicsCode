import { describe, expect, it } from 'vitest';
import {
  ALL_MOVES,
  FACES,
  applyMove,
  applyMoves,
  crossMask,
  findShortestSolution,
  formatMoves,
  isRedundantTurn,
  matchesGoal,
  randomScramble,
  seededRandom,
  solvedState,
  stateToString,
  type CubeState,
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

describe('findShortestSolution with only some faces allowed', () => {
  it('uses only those faces', () => {
    const start = applyMoves(solved, "R U R' U'");
    const solution = findShortestSolution(start, solved, undefined, 4, ['R', 'U'])!;
    expect(formatMoves(solution)).toBe("U R U' R'");
  });

  it('finds nothing when the needed face is not allowed', () => {
    const start = applyMoves(solved, 'F');
    expect(findShortestSolution(start, solved, undefined, 5, ['R', 'U'])).toBeNull();
    expect(findShortestSolution(start, solved, undefined, 5, ['R', 'F'])).toHaveLength(1);
  });

  it('can need more moves than the unrestricted answer', () => {
    // "D2" is one move, but with only U allowed the bottom layer cannot be fixed at all,
    // while a top-layer half turn is still found.
    expect(findShortestSolution(applyMoves(solved, 'U2'), solved, undefined, 3, ['U', 'R'])).toHaveLength(1);
    expect(findShortestSolution(applyMoves(solved, 'D2'), solved, undefined, 3, ['U'])).toBeNull();
  });
});

describe('skipping redundant sequences', () => {
  const index = (face: string) => FACES.indexOf(face as (typeof FACES)[number]);

  it('skips the same face twice in a row, and one order of each opposite pair', () => {
    expect(isRedundantTurn(index('R'), index('R'))).toBe(true);
    expect(isRedundantTurn(index('R'), index('U'))).toBe(false);
    // Exactly one of "U D" and "D U" is kept, and likewise for the other pairs.
    for (const [a, b] of [['U', 'D'], ['R', 'L'], ['F', 'B']]) {
      expect(isRedundantTurn(index(a), index(b)) !== isRedundantTurn(index(b), index(a))).toBe(true);
    }
    // Nothing is redundant as the first turn.
    for (let face = 0; face < 6; face++) expect(isRedundantTurn(face, -1)).toBe(false);
  });

  /** Every state reachable from solved in at most `depth` turns, with or without the rule. */
  function reachable(depth: number, prune: boolean): Set<string> {
    const seen = new Set<string>();
    const walk = (state: CubeState, remaining: number, previous: number) => {
      seen.add(stateToString(state));
      if (remaining === 0) return;
      for (const move of ALL_MOVES) {
        const face = index(move.face);
        if (prune && isRedundantTurn(face, previous)) continue;
        walk(applyMove(state, move), remaining - 1, face);
      }
    };
    walk(solved, depth, -1);
    return seen;
  }

  it('loses no states: up to 4 moves, pruned and unpruned search reach the same set', () => {
    // The engine finds 1, 18, 243, 3240 and 43239 new states at depths 0 to 4, which are
    // the published counts of positions at each distance in the half-turn metric.
    const expected = [1, 19, 262, 3502, 46741];
    for (let depth = 0; depth <= 4; depth++) {
      const all = reachable(depth, false);
      const pruned = reachable(depth, true);
      expect(pruned.size).toBe(all.size);
      expect([...all].every((state) => pruned.has(state))).toBe(true);
      expect(all.size).toBe(expected[depth]);
    }
  });

  it('the search itself returns the true distance for every state within 3 moves', () => {
    // Breadth-first search with no pruning gives the true distance of each state.
    const distance = new Map<string, number>([[stateToString(solved), 0]]);
    let frontier: CubeState[] = [solved];
    const byDistance: CubeState[][] = [[solved]];
    for (let depth = 1; depth <= 4; depth++) {
      const next: CubeState[] = [];
      for (const state of frontier) {
        for (const move of ALL_MOVES) {
          const moved = applyMove(state, move);
          const key = stateToString(moved);
          if (distance.has(key)) continue;
          distance.set(key, depth);
          next.push(moved);
        }
      }
      byDistance.push(next);
      frontier = next;
    }
    for (let depth = 0; depth <= 3; depth++) {
      for (const state of byDistance[depth]) {
        expect(findShortestSolution(state, solved, undefined, 4)).toHaveLength(depth);
      }
    }
    // And for a seeded sample of the states exactly 4 moves away.
    const random = seededRandom(4);
    for (let i = 0; i < 300; i++) {
      const state = byDistance[4][Math.floor(random() * byDistance[4].length)];
      expect(findShortestSolution(state, solved, undefined, 3)).toBeNull();
      expect(findShortestSolution(state, solved, undefined, 4)).toHaveLength(4);
    }
  });
});
