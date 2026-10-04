import { describe, expect, it } from 'vitest';
import Cube from 'cubejs';
import {
  STICKERS,
  applyMoves,
  countMoves,
  flipAllEdges,
  invert,
  isSolved,
  matchesGoal,
  parseMoves,
  pieceKind,
  randomScramble,
  solvedState,
  stateToString,
} from '../../engine';
import { CUBE_SIZES, DIFFICULTIES, PROBLEMS, getProblem, resolveProblem } from '..';

const solved = solvedState();
const byId = (id: string) => resolveProblem(getProblem(id)!);

describe('every problem', () => {
  it('there are 10, with unique ids and numbers 1 to 10', () => {
    expect(PROBLEMS).toHaveLength(10);
    expect(new Set(PROBLEMS.map((p) => p.id)).size).toBe(10);
    expect(PROBLEMS.map((p) => p.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  describe.each(PROBLEMS.map((p) => [p.title, p] as const))('%s', (_title, problem) => {
    const { start, goal, mask, reference } = resolveProblem(problem);

    it('has well-formed data', () => {
      expect(problem.id).toMatch(/^[a-z0-9-]+$/);
      expect(CUBE_SIZES).toContain(problem.cubeSize);
      expect(DIFFICULTIES).toContain(problem.difficulty);
      expect(problem.tags.length).toBeGreaterThan(0);
      expect(problem.description.length).toBeGreaterThan(0);
      expect(() => parseMoves(problem.start)).not.toThrow();
      expect(mask).toHaveLength(54);
      for (const hint of Object.values(problem.hints)) expect(hint.length).toBeGreaterThan(0);
    });

    it('the reference solution takes the start to the goal under its mask', () => {
      expect(matchesGoal(applyMoves(start, reference), goal, mask)).toBe(true);
    });

    it('optimalMoves equals the length of the reference solution', () => {
      expect(problem.optimalMoves).toBe(countMoves(problem.referenceSolution));
    });

    it('does not start already at the goal', () => {
      expect(matchesGoal(start, goal, mask)).toBe(false);
    });

    it('no shorter prefix of the reference already reaches the goal', () => {
      for (let n = 0; n < reference.length; n++) {
        expect(matchesGoal(applyMoves(start, reference.slice(0, n)), goal, mask)).toBe(false);
      }
    });
  });
});

describe('specific problems', () => {
  it('3. Checkerboard: each face alternates with its opposite colour', () => {
    const { goal } = byId('checkerboard');
    expect(stateToString(goal)).toBe('UDUDUDUDURLRLRLRLRFBFBFBFBFDUDUDUDUDLRLRLRLRLBFBFBFBFB');
  });

  it('4. White Cross: an 8-move seeded scramble, 14 stickers count', () => {
    const { problem, mask } = byId('white-cross');
    expect(problem.start).toBe(randomScramble(8, 3));
    expect(mask.filter(Boolean)).toHaveLength(14);
  });

  it('5. First Layer: a seeded scramble, 26 stickers count', () => {
    const { problem, mask } = byId('first-layer');
    expect(problem.start).toBe(randomScramble(10, 5));
    expect(mask.filter(Boolean)).toHaveLength(26);
  });

  it('6. The Sune: start is the inverse of the Sune', () => {
    expect(getProblem('the-sune')!.start).toBe("R U2 R' U' R U' R'");
  });

  it('7. Corner Cycle: the rotation-free A-perm moves exactly three top corners', () => {
    const { problem, start } = byId('corner-cycle');
    expect(problem.referenceSolution).toBe("R' F R' B2 R F' R' B2 R2");
    expect(problem.start).toBe(invert(problem.referenceSolution));
    const changed = STICKERS.filter((s) => start[s.index] !== solved[s.index]);
    const cubies = new Set(changed.map((s) => s.cubie.join(',')));
    expect(cubies.size).toBe(3);
    expect(changed.every((s) => pieceKind(s.cubie) === 'corner' && s.cubie[1] === 1)).toBe(true);
    // A three-cycle: doing it three times is the identity, once or twice is not.
    const twice = applyMoves(start, problem.start);
    expect(isSolved(twice)).toBe(false);
    expect(isSolved(applyMoves(twice, problem.start))).toBe(true);
  });

  it('8. The T-Perm: is its own inverse and swaps two edges and two corners of the top', () => {
    const { problem, start } = byId('the-t-perm');
    expect(problem.start).toBe("R U R' U' R' F R2 U' R' U' R U R' F'");
    expect(isSolved(applyMoves(start, problem.start))).toBe(true);
    const changed = STICKERS.filter((s) => start[s.index] !== solved[s.index]);
    const kinds = new Map(changed.map((s) => [s.cubie.join(','), pieceKind(s.cubie)]));
    expect([...kinds.values()].sort()).toEqual(['corner', 'corner', 'edge', 'edge']);
    expect(changed.every((s) => s.cubie[1] === 1)).toBe(true);
  });

  it('9. Superflip: the goal is every edge flipped in place and the reference is 20 moves', () => {
    const { problem, goal } = byId('superflip');
    expect(goal).toEqual(flipAllEdges(solved));
    expect(countMoves(problem.referenceSolution)).toBe(20);
    expect(applyMoves(solved, problem.referenceSolution)).toEqual(goal);
  });

  it('10. The Full Solve: a seeded 20-move scramble, and cubejs agrees the reference solves it', () => {
    const { problem } = byId('the-full-solve');
    expect(problem.start).toBe(randomScramble(20, 2026));
    expect(countMoves(problem.start)).toBe(20);
    const cube = new Cube();
    cube.move(problem.start);
    cube.move(problem.referenceSolution);
    expect(cube.isSolved()).toBe(true);
  });
});
