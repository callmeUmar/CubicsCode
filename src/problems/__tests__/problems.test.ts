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
  pieceKind,
  randomScramble,
  solvedState,
  stateToString,
} from '../../engine';
import {
  CUBE_SIZES,
  PROBLEMS,
  difficultyForMoves,
  getProblem,
  resolveProblem,
  validateProblem,
  validateProblems,
  type Problem,
} from '..';

const solved = solvedState();
const byId = (id: string) => resolveProblem(getProblem(id)!);

describe('every problem', () => {
  it('there are 10, numbered 1 to 10', () => {
    expect(PROBLEMS).toHaveLength(10);
    expect(PROBLEMS.map((p) => p.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  // The same checks as `npm run validate`.
  it('passes validation', () => {
    expect(validateProblems(PROBLEMS)).toEqual([]);
  });

  it.each(PROBLEMS.map((p) => [p.id, p] as const))('%s: reference solves it, and no prefix already does', (_id, problem) => {
    const { start, goal, mask, reference } = resolveProblem(problem);
    expect(matchesGoal(applyMoves(start, reference), goal, mask)).toBe(true);
    for (let n = 0; n < reference.length; n++) {
      expect(matchesGoal(applyMoves(start, reference.slice(0, n)), goal, mask)).toBe(false);
    }
    expect(CUBE_SIZES).toContain(problem.cubeSize);
  });
});

describe('validation catches broken problems', () => {
  const good = getProblem('undo-the-trigger')!;
  const reasonsFor = (changes: Partial<Problem>) => validateProblem({ ...good, ...changes });

  it('accepts a good problem', () => {
    expect(validateProblem(good)).toEqual([]);
  });

  it('a reference solution that does not reach the goal', () => {
    expect(reasonsFor({ referenceSolution: "U R U' R" })).toContain(
      'the reference solution does not take the start to the goal',
    );
  });

  it('a move count that does not match the reference', () => {
    expect(reasonsFor({ bestKnownMoves: 5 })).toContain(
      'bestKnownMoves is 5 but the reference solution has 4 moves',
    );
  });

  it('a start that already matches the goal', () => {
    const reasons = reasonsFor({ start: '', referenceSolution: '', bestKnownMoves: 0 });
    expect(reasons).toContain('the start already matches the goal, so there is nothing to solve');
    // Also under a mask: a bottom turn leaves the white cross intact.
    const cross = getProblem('white-cross')!;
    expect(validateProblem({ ...cross, start: 'D', referenceSolution: "D'", bestKnownMoves: 1 })).toContain(
      'the start already matches the goal, so there is nothing to solve',
    );
  });

  it('missing title, tags, description or hints', () => {
    const reasons = reasonsFor({
      title: ' ',
      tags: [],
      description: '',
      hints: { nudge: 'x', firstSteps: '', explanation: 'x' },
    });
    expect(reasons).toEqual(
      expect.arrayContaining([
        'title is missing',
        'needs at least one tag',
        'description is missing',
        'hint tier "firstSteps" is missing',
      ]),
    );
  });

  it('an unknown difficulty', () => {
    expect(reasonsFor({ difficulty: 'Tricky' as Problem['difficulty'] })[0]).toMatch(/^difficulty must be one of/);
  });

  it('moves that cannot be parsed', () => {
    expect(reasonsFor({ start: 'R X' })[0]).toMatch(/cannot be read: Invalid move "X"/);
    expect(reasonsFor({ goal: { kind: 'state', stickers: 'UUU' } })[0]).toMatch(/cannot be read/);
  });

  it('a short reference that is not the shortest, with the better one named', () => {
    // "R U R' U'" is undone by "U R U' R'"; padding it with "D D'" makes 6 moves.
    const reasons = reasonsFor({ referenceSolution: "D D' U R U' R'", bestKnownMoves: 6 });
    expect(reasons.some((r) => /not the shortest: .+ \(4 moves\) also reaches the goal/.test(r))).toBe(true);
  });

  it('a short optimal reference that is not marked provenOptimal', () => {
    expect(reasonsFor({ provenOptimal: undefined })).toContain(
      'the search shows no shorter solution exists, so this should be marked provenOptimal: true',
    );
  });

  it('a long reference that claims provenOptimal', () => {
    const tPerm = getProblem('the-t-perm')!;
    expect(validateProblem({ ...tPerm, provenOptimal: true })[0]).toMatch(/provenOptimal can only be claimed up to 6 moves/);
  });

  it('a difficulty that breaks the rule without a written reason', () => {
    expect(reasonsFor({ difficulty: 'Hard' })[0]).toMatch(/difficulty is Hard but 4 moves means Easy by the rule/);
    expect(reasonsFor({ difficulty: 'Hard', difficultyNote: 'Because.' })).toEqual([]);
    expect([1, 8, 9, 14, 15, 22].map(difficultyForMoves)).toEqual(['Easy', 'Easy', 'Medium', 'Medium', 'Hard', 'Hard']);
  });

  it('duplicate ids and numbers, reported with the problem id', () => {
    const failures = validateProblems([good, { ...good }, { ...good, id: 'another', number: good.number }]);
    expect(failures).toContainEqual({ problemId: good.id, reason: 'id is used by 2 problems; ids must be unique' });
    expect(failures.some((f) => f.reason.startsWith(`number ${good.number} is shared by`))).toBe(true);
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
