import { describe, expect, it } from 'vitest';
import Cube from 'cubejs';
import {
  FACES,
  FACE_NORMAL,
  OPPOSITE_FACE,
  STICKERS,
  Z2_RELABEL,
  applyMoves,
  countMoves,
  crossMask,
  findShortestSolution,
  flipAllEdges,
  formatMoves,
  invert,
  isSolved,
  layerMask,
  matchesGoal,
  parseMoves,
  pieceKind,
  randomScramble,
  relabelMoves,
  simplify,
  solvedState,
  stateToString,
  type CubeState,
  type Face,
} from '../../engine';
import {
  CORNER_NAMES,
  EDGE_NAMES,
  INVARIANT_RULE,
  PATTERN_CHECKS,
  buildEffect,
  checkReachable,
  cornerIndex,
  describeEffect,
  edgeIndex,
  piecesMask,
  stickersOfPiece,
  toCubies,
} from '../../cube3x3';
import { getSolver } from '../../cube3x3/solverNode';
import { RECIPES, buildStart, buildY, goalOf, movesOf } from '../../../scripts/decompose-recipes';
import { COLOR_NAMES } from '../../render/colors';
import {
  MATCH_PROBLEMS,
  PROBLEMS,
  PROVABLE_MOVES,
  PUZZLES,
  SKILL_TAGS,
  difficultyForMoves,
  expectedDifficulty,
  getMatchProblem,
  resolveProblem,
  summaryRow,
  validateProblem,
  validateProblems,
  validateSet,
  type MatchProblem,
  type Problem,
  type Puzzle,
  type SkillTag,
} from '..';

const solved = solvedState();
const byId = (id: string) => resolveProblem(getMatchProblem(id)!);

/** The scramble a problem starts from, for problems whose start is written as moves. */
function scrambleOf(problem: MatchProblem): string {
  if (problem.start.kind !== 'scramble') throw new Error(`${problem.id} does not start from a scramble`);
  return problem.start.moves;
}

describe('every problem', () => {
  it('there are 33, numbered 1 to 33, all of kind "match"', () => {
    expect(PROBLEMS).toHaveLength(33);
    expect(PROBLEMS.map((p) => p.number)).toEqual(Array.from({ length: 33 }, (_, i) => i + 1));
    expect(MATCH_PROBLEMS).toHaveLength(33);
  });

  // The same checks as `npm run validate`.
  it('passes validation', () => {
    expect(validateProblems(PROBLEMS)).toEqual([]);
  });

  it.each(MATCH_PROBLEMS.map((p) => [p.id, p] as const))(
    '%s: reference solves it, and no prefix already does',
    (_id, problem) => {
      const { start, goal, mask, reference } = resolveProblem(problem);
      expect(matchesGoal(applyMoves(start, reference), goal, mask)).toBe(true);
      for (let n = 0; n < reference.length; n++) {
        expect(matchesGoal(applyMoves(start, reference.slice(0, n)), goal, mask)).toBe(false);
      }
      expect(PUZZLES).toContain(problem.puzzle);
    },
  );

  it('the first 10 carry the skill tags they were given', () => {
    const tags = Object.fromEntries(PROBLEMS.filter((p) => p.number <= 10).map((p) => [p.id, p.tags]));
    expect(tags).toEqual({
      'one-twist-away': ['Warm-up'],
      'undo-the-trigger': ['Warm-up'],
      checkerboard: ['Patterns'],
      superflip: ['Patterns'],
      'white-cross': ['Decompose'],
      'first-layer': ['Decompose'],
      'the-full-solve': ['Decompose'],
      'the-sune': ['Build a tool'],
      'corner-cycle': ['Build a tool'],
      'the-t-perm': ['Build a tool'],
    });
  });

  it('the three algorithm problems say their starts are not yet independently checked', () => {
    for (const id of ['the-sune', 'corner-cycle', 'the-t-perm']) {
      expect(getMatchProblem(id)!.provenance.start.note).toBe(
        'start built from the algorithm itself; independent check pending Step 8',
      );
    }
  });
});

describe('validation catches broken problems', () => {
  const good = getMatchProblem('undo-the-trigger')!;
  const reasonsFor = (changes: Partial<MatchProblem>) => validateProblem({ ...good, ...changes });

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
    const reasons = reasonsFor({ start: { kind: 'scramble', moves: '' }, referenceSolution: '', bestKnownMoves: 0 });
    expect(reasons).toContain('the start already matches the goal, so there is nothing to solve');
    // Also under a mask: a top turn leaves the white cross on the bottom intact.
    const cross = getMatchProblem('white-cross')!;
    expect(
      validateProblem({ ...cross, start: { kind: 'scramble', moves: 'U' }, referenceSolution: "U'", bestKnownMoves: 1 }),
    ).toContain('the start already matches the goal, so there is nothing to solve');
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
    expect(reasonsFor({ start: { kind: 'scramble', moves: 'R X' } })[0]).toMatch(/cannot be read: Invalid move "X"/);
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
    const tPerm = getMatchProblem('the-t-perm')!;
    expect(validateProblem({ ...tPerm, provenOptimal: true })[0]).toMatch(/provenOptimal can only be claimed up to 7 moves/);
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

describe('validation: data model v2 checks', () => {
  const good = getMatchProblem('undo-the-trigger')!;
  const reasonsFor = (changes: Partial<MatchProblem>) => validateProblem({ ...good, ...changes });

  it('a puzzle that does not exist', () => {
    expect(reasonsFor({ puzzle: '4x4' as Puzzle })).toEqual(['puzzle must be one of 3x3 (got "4x4")']);
  });

  it('a tag from outside the closed set', () => {
    expect(reasonsFor({ tags: ['Warm-up', 'First layer' as SkillTag] })).toEqual([
      `tag "First layer" is not a skill tag (allowed: ${SKILL_TAGS.join(', ')})`,
    ]);
    for (const tag of SKILL_TAGS) {
      // A Patterns problem must also say how its picture is verified (tested further down).
      const pattern = tag === 'Patterns' ? { visualOnly: 'Compare with a picture.' } : undefined;
      expect(reasonsFor({ tags: [tag], pattern })).toEqual([]);
    }
  });

  it('a kind that is declared but not implemented yet', () => {
    const { id, number, title, puzzle, difficulty, tags, description, hints, provenance } = good;
    const common = { id, number, title, puzzle, difficulty, tags, description, hints, provenance };
    const start = { kind: 'scramble', moves: '' } as const;
    const goal = { kind: 'solved' } as const;
    const others: Problem[] = [
      { ...common, kind: 'predict', start, sequence: 'R U', options: ['R U', "U' R'", "L' U'", 'R'] },
      { ...common, kind: 'possible', position: stateToString(solved), answer: 'possible', explanation: 'x' },
      { ...common, kind: 'cycle', sequence: 'R U' },
      { ...common, kind: 'multi', cubes: [{ start, goal }], moveMode: 'shared', referenceSolutions: ['R'] },
      { ...common, kind: 'chain', start, stages: [{ title: 'One', goal }], referenceSolutions: ['R'] },
    ];
    for (const problem of others) {
      expect(validateProblem(problem)).toEqual([`kind "${problem.kind}" is not implemented yet`]);
    }
  });

  it('a kind that does not exist at all', () => {
    expect(validateProblem({ ...good, kind: 'riddle' } as unknown as Problem)).toEqual([
      'kind must be one of match, predict, possible, cycle, multi, chain (got "riddle")',
    ]);
  });

  it('a reference that turns the same face twice in a row', () => {
    // Still solves it, since R R' R is just R.
    const reasons = reasonsFor({ referenceSolution: "U R R' R U' R'", bestKnownMoves: 6 });
    expect(reasons).toContain("the reference solution turns the same face twice in a row (R R')");
  });

  it('a reference that uses a face the constraints do not allow', () => {
    expect(reasonsFor({ constraints: { allowedMoves: ['R', 'F'] } })).toContain(
      "the reference solution uses U, U', but only turns of R, F are allowed",
    );
    expect(reasonsFor({ constraints: { allowedMoves: ['R', 'U'] } })).toEqual([]);
  });

  it('a reference that is longer than maxMoves', () => {
    const reasons = reasonsFor({ constraints: { maxMoves: 3 } });
    expect(reasons).toContain('the reference solution takes 4 moves, but the limit is 3');
    expect(reasonsFor({ constraints: { maxMoves: 4 } })).toEqual([]);
  });

  it('a maxMoves below bestKnownMoves', () => {
    const reasons = reasonsFor({ bestKnownMoves: 5, constraints: { maxMoves: 4 } });
    expect(reasons).toContain('maxMoves is 4 but bestKnownMoves is 5, so no known solution fits the limit');
  });

  it('constraints that make no sense', () => {
    expect(reasonsFor({ constraints: { allowedMoves: [] } })).toContain(
      'constraints: allowedMoves must list at least one face',
    );
    expect(reasonsFor({ constraints: { allowedMoves: ['R', 'M' as 'R'] } })).toContain(
      'constraints: allowedMoves contains "M", which is not a face',
    );
    for (const maxMoves of [0, -2, 2.5]) {
      expect(reasonsFor({ constraints: { maxMoves } })).toContain(
        `constraints: maxMoves must be a whole number of at least 1 (got ${maxMoves})`,
      );
    }
  });

  it('with allowed faces, "shortest" means shortest using those faces', () => {
    expect(reasonsFor({ constraints: { allowedMoves: ['R', 'U'], maxMoves: 4 } })).toEqual([]);
  });

  it('the same puzzle twice: same start, goal and mask', () => {
    const copy = { ...good, id: 'copy', number: 99 };
    expect(validateSet([good, copy])).toEqual([
      { problemId: 'copy', reason: 'has the same start, goal and mask as "undo-the-trigger" (number 2)' },
    ]);
    // The same start written a different way is still the same puzzle.
    const rewritten = { ...copy, start: { kind: 'state', stickers: stateToString(applyMoves(solved, "R U R' U'")) } as const };
    expect(validateSet([good, rewritten])).toHaveLength(1);
    // A different start is a different puzzle.
    expect(validateSet([good, { ...copy, start: { kind: 'scramble', moves: 'R U' } as const }])).toEqual([]);
  });

  it('duplicates are judged on the stickers that count', () => {
    const cross = getMatchProblem('white-cross')!;
    const other = { ...cross, id: 'cross-2', number: 98 };
    // Same mask, and a goal that differs only where the mask does not look: the same puzzle.
    const goalElsewhere = { kind: 'moves', moves: 'U' } as const;
    expect(validateSet([cross, { ...other, goal: goalElsewhere }])).toHaveLength(1);
    // A different mask asks for something else: not a duplicate.
    expect(validateSet([cross, { ...other, mask: layerMask('D') }])).toEqual([]);
  });

  it('provenance that is missing or incomplete', () => {
    const { start, goal, reference } = good.provenance;
    expect(reasonsFor({ provenance: { goal, reference } })).toEqual(['provenance is missing for "start"']);
    expect(reasonsFor({ provenance: { start, goal, reference: { source: 'guess' as 'memory' } } })).toEqual([
      'provenance for "reference" has an unknown source "guess" (allowed: memory, solver, search, constructed, computed, legacy)',
    ]);
    expect(reasonsFor({ provenance: { start, goal, reference: { source: 'memory' } } })).toEqual([
      'provenance for "reference" says it came from memory but not how it was verified',
    ]);
    expect(reasonsFor({ provenance: { start: { source: 'constructed' }, goal, reference } })).toEqual([
      'provenance for "start" says it was constructed but does not name the script and seed',
    ]);
    expect(reasonsFor({ provenance: { start: { source: 'legacy' }, goal, reference } })).toEqual([]);
  });

  it('a start can be a scramble or a sticker state, and nothing else', () => {
    const stickers = stateToString(applyMoves(solved, "R U R' U'"));
    expect(reasonsFor({ start: { kind: 'state', stickers } })).toEqual([]);
    expect(reasonsFor({ start: { kind: 'state', stickers: stickers.slice(1) } })[0]).toMatch(/cannot be read: A state needs 54/);
    expect(reasonsFor({ start: { kind: 'moves', moves: 'R' } as unknown as MatchProblem['start'] })[0]).toMatch(
      /cannot be read: Unknown kind of start: "moves"/,
    );
    expect(reasonsFor({ start: "R U R' U'" as unknown as MatchProblem['start'] })[0]).toMatch(/cannot be read/);
  });

  it('a 7-move reference is proven by searching every sequence up to 6 moves', () => {
    expect(PROVABLE_MOVES).toBe(7);
    const sune = getMatchProblem('the-sune')!;
    expect(sune.bestKnownMoves).toBe(7);
    expect(sune.provenOptimal).toBe(true);
    expect(validateProblem({ ...sune, provenOptimal: undefined })).toEqual([
      'the search shows no shorter solution exists, so this should be marked provenOptimal: true',
    ]);
  });

  it('the difficulty table, for every kind', () => {
    const base = { ...good, difficultyNote: undefined };
    const start = { kind: 'scramble', moves: '' } as const;
    const goal = { kind: 'solved' } as const;
    const moves = (n: number) => Array.from({ length: n }, (_, i) => (i % 2 === 0 ? 'R' : 'U')).join(' ');

    expect([8, 9, 14, 15].map((n) => expectedDifficulty({ ...base, bestKnownMoves: n }))).toEqual([
      'Easy', 'Medium', 'Medium', 'Hard',
    ]);
    const predict = (n: number): Problem => ({ ...base, kind: 'predict', start, sequence: moves(n), options: ['R', 'U', 'F', 'B'] });
    expect([3, 4, 6, 7].map((n) => expectedDifficulty(predict(n)))).toEqual(['Easy', 'Medium', 'Medium', 'Hard']);

    const multi = (moveMode: 'shared' | 'independent', lengths: number[]): Problem => ({
      ...base, kind: 'multi', moveMode, cubes: lengths.map(() => ({ start, goal })), referenceSolutions: lengths.map(moves),
    });
    // Shared: one list turns every cube, so its length is the measure.
    expect(expectedDifficulty(multi('shared', [8]))).toBe('Easy');
    expect(expectedDifficulty(multi('shared', [9]))).toBe('Medium');
    // Independent: the lengths add up.
    expect(expectedDifficulty(multi('independent', [4, 4]))).toBe('Easy');
    expect(expectedDifficulty(multi('independent', [8, 7]))).toBe('Hard');

    const chain = (lengths: number[]): Problem => ({
      ...base, kind: 'chain', start, stages: lengths.map((_, i) => ({ title: `Stage ${i + 1}`, goal })), referenceSolutions: lengths.map(moves),
    });
    expect(expectedDifficulty(chain([3, 5]))).toBe('Easy');
    expect(expectedDifficulty(chain([5, 5, 5]))).toBe('Hard');

    // No rule for these two: the difficulty is set by hand.
    expect(expectedDifficulty({ ...base, kind: 'cycle', sequence: 'R U' })).toBeNull();
    expect(
      expectedDifficulty({ ...base, kind: 'possible', position: stateToString(solved), answer: 'possible', explanation: 'x' }),
    ).toBeNull();
  });

  it('a description that does not show the scramble it is said to show', () => {
    // The good problem's description contains "R U R' U'", its scramble.
    expect(reasonsFor({ scrambleShown: 'plain' })).toEqual([]);
    expect(reasonsFor({ scrambleShown: 'plain', description: "The moves R U R' U were applied." })).toEqual([
      `the description does not show the scramble "R U R' U'"`,
    ]);
    expect(reasonsFor({ scrambleShown: 'plain', description: 'Undo the trigger.' })).toHaveLength(1);
  });

  it('a promised shortcut that is not one', () => {
    // The trigger takes 4 moves to undo, exactly as many as it has: no shortcut.
    expect(reasonsFor({ scrambleShown: 'shortcut' })).toEqual([
      'the description promises a shortcut, but the reference solution (4 moves) is not shorter than the scramble it shows (4 moves)',
    ]);
    // A scramble with a real cancellation in it passes.
    const padded = "R U D D' R' U'";
    expect(
      reasonsFor({
        scrambleShown: 'shortcut',
        start: { kind: 'scramble', moves: padded },
        description: `Undo ${padded} in fewer moves.`,
      }),
    ).toEqual([]);
  });

  it('scrambleShown on a start that is not a scramble, or with an unknown value', () => {
    const stickers = stateToString(applyMoves(solved, "R U R' U'"));
    expect(reasonsFor({ scrambleShown: 'plain', start: { kind: 'state', stickers } })).toEqual([
      'scrambleShown is set, but the start is not written as a scramble',
    ]);
    expect(reasonsFor({ scrambleShown: 'yes' as 'plain' })).toEqual([
      'scrambleShown must be "plain" or "shortcut" (got "yes")',
    ]);
  });

  it('a start that no real cube can reach', () => {
    // The solved cube with one corner twisted where it sits: a physical cube, but unreachable.
    const twisted = stateToString(buildEffect({ cornerTwists: { URF: 'clockwise' } }, { allowUnreachable: true }));
    expect(reasonsFor({ start: { kind: 'state', stickers: twisted } })).toContain(
      `the start cannot be reached by turning a real cube: ${INVARIANT_RULE['corner-twist']}`,
    );
    const swapped = stateToString(buildEffect({ edgeCycles: [['UF', 'UR']] }, { allowUnreachable: true }));
    expect(reasonsFor({ start: { kind: 'state', stickers: swapped } })).toContain(
      `the start cannot be reached by turning a real cube: ${INVARIANT_RULE['permutation-parity']}`,
    );
  });

  it('a start that is not a physical cube at all', () => {
    // Two stickers of one corner exchanged: every colour still appears nine times, but the corner is a mirror image.
    const stickers = stateToString(solved).split('');
    [stickers[9], stickers[20]] = [stickers[20], stickers[9]];
    expect(reasonsFor({ start: { kind: 'state', stickers: stickers.join('') } })).toContain(
      'the start is not a physical cube: the corner at URF shows U, F, R: the colours of the URF piece, but in mirror-image order',
    );
  });

  it('a goal where every sticker counts must be a real, reachable cube', () => {
    const flipped = stateToString(buildEffect({ edgeFlips: ['UF'] }, { allowUnreachable: true }));
    expect(reasonsFor({ goal: { kind: 'state', stickers: flipped } })).toContain(
      `the goal cannot be reached by turning a real cube: ${INVARIANT_RULE['edge-flip']}`,
    );
  });

  it('a masked goal is not held to that: only its counted stickers matter', () => {
    // The white cross with a goal whose top layer has a twisted corner. The mask does not look there.
    const cross = getMatchProblem('white-cross')!;
    const oddGoal = stateToString(buildEffect({ cornerTwists: { URF: 'clockwise' } }, { allowUnreachable: true }));
    expect(validateProblem({ ...cross, goal: { kind: 'state', stickers: oddGoal } })).toEqual([]);
    // Without the mask the same goal is rejected.
    expect(validateProblem({ ...cross, goal: { kind: 'state', stickers: oddGoal }, mask: undefined })).toContain(
      `the goal cannot be reached by turning a real cube: ${INVARIANT_RULE['corner-twist']}`,
    );
  });

  it('a promise about the start that is not true', () => {
    // The white cross starts with nothing solved, so promising the cross is solved is false.
    const cross = getMatchProblem('white-cross')!;
    const withPromise = (what: string, description = cross.description) =>
      validateProblem({ ...cross, description, alreadySolved: [{ what, mask: crossMask('D') }] });
    expect(withPromise('the white cross')).toEqual([
      'the description promises "the white cross" already solved at the start, but the start does not have it solved',
    ]);
    // A promise that holds: the six centres are always solved (an empty piece list leaves just them).
    expect(
      validateProblem({ ...cross, alreadySolved: [{ what: 'the white cross', mask: piecesMask([]) }] }),
    ).toEqual([]);
  });

  it('a promise about the start that the description never makes', () => {
    const cross = getMatchProblem('white-cross')!;
    expect(
      validateProblem({ ...cross, alreadySolved: [{ what: 'the middle layer', mask: piecesMask([]) }] }),
    ).toEqual(['the description does not mention "the middle layer", which the problem promises already solved at the start']);
  });

  it('a malformed promise about the start', () => {
    const cross = getMatchProblem('white-cross')!;
    expect(validateProblem({ ...cross, alreadySolved: [{ what: ' ', mask: piecesMask([]) }] })).toEqual([
      'alreadySolved: each entry needs a "what" in words and a mask of the right size',
    ]);
    expect(validateProblem({ ...cross, alreadySolved: [{ what: 'the white cross', mask: [true] }] })).toEqual([
      'alreadySolved: each entry needs a "what" in words and a mask of the right size',
    ]);
  });

  it('a Patterns problem that does not say how its picture is verified', () => {
    const board = getMatchProblem('checkerboard')!;
    expect(validateProblem({ ...board, pattern: undefined })).toEqual([
      'tagged Patterns, so it must say how its goal picture is verified: pattern: { check } or pattern: { visualOnly }',
    ]);
    // Either form is accepted.
    expect(validateProblem({ ...board, pattern: { visualOnly: 'Compare with a picture of a checkerboard cube.' } })).toEqual([]);
  });

  it('a pattern whose remembered sequence is wrong fails its check', () => {
    // One turn short of the checkerboard.
    const board = getMatchProblem('checkerboard')!;
    const short = 'R2 L2 U2 D2 F2';
    const reasons = validateProblem({
      ...board,
      goal: { kind: 'moves', moves: short },
      referenceSolution: short,
      bestKnownMoves: 5,
    });
    expect(reasons).toEqual([
      `the goal is not the pattern "checkerboard". It should be: ${PATTERN_CHECKS.checkerboard.says}`,
    ]);
    // Six Spots with its last turn the wrong way round.
    const spots = getMatchProblem('six-spots')!;
    const typo = "U D' R L' F B' U D";
    expect(
      validateProblem({ ...spots, goal: { kind: 'moves', moves: typo }, referenceSolution: typo }),
    ).toContain(`the goal is not the pattern "six-spots". It should be: ${PATTERN_CHECKS['six-spots'].says}`);
  });

  it('a pattern verification that is malformed', () => {
    const board = getMatchProblem('checkerboard')!;
    expect(validateProblem({ ...board, pattern: { check: 'chequers' as 'checkerboard' } })[0]).toMatch(
      /^pattern check "chequers" does not exist \(known: checkerboard, superflip, /,
    );
    expect(validateProblem({ ...board, pattern: { visualOnly: ' ' } })).toEqual([
      'pattern.visualOnly must say why there is no check and what to look for',
    ]);
    const neither = {} as unknown as MatchProblem['pattern'];
    const both = { check: 'checkerboard', visualOnly: 'x' } as unknown as MatchProblem['pattern'];
    for (const pattern of [neither, both]) {
      expect(validateProblem({ ...board, pattern })).toEqual(['pattern must have exactly one of check and visualOnly']);
    }
  });

  it('the summary row lists what the validate table shows', () => {
    expect(summaryRow(good)).toEqual({
      number: 2,
      id: 'undo-the-trigger',
      kind: 'match',
      difficulty: 'Easy',
      tags: 'Warm-up',
      bestKnownMoves: '4',
      provenOptimal: 'yes',
      constraints: '-',
    });
    expect(summaryRow({ ...good, constraints: { allowedMoves: ['R', 'U'], maxMoves: 4 } }).constraints).toBe(
      'only R U, max 4',
    );
    expect(summaryRow(getMatchProblem('the-t-perm')!).provenOptimal).toBe('no');
  });
});

describe('specific problems', () => {
  it('3. Checkerboard: each face alternates with its opposite colour', () => {
    const { goal } = byId('checkerboard');
    expect(stateToString(goal)).toBe('UDUDUDUDURLRLRLRLRFBFBFBFBFDUDUDUDUDLRLRLRLRLBFBFBFBFB');
  });

  it('4. White Cross: on the bottom, where white is; a seeded scramble relabelled through z2', () => {
    const { problem, mask, goal } = byId('white-cross');
    expect(scrambleOf(problem)).toBe(relabelMoves(randomScramble(8, 3), Z2_RELABEL));
    expect(mask).toEqual(crossMask('D'));
    expect(mask.filter(Boolean)).toHaveLength(14);
    // The cross is on the D face, and D is the white face.
    const crossOnBottom = STICKERS.filter((s) => s.face === 'D' && mask[s.index]);
    expect(crossOnBottom).toHaveLength(5);
    expect(crossOnBottom.every((s) => COLOR_NAMES[goal[s.index]] === 'white')).toBe(true);
    // Its reference is the old top-layer reference with the same relabelling.
    expect(problem.referenceSolution).toBe(relabelMoves("D B' R2 F2 L'", Z2_RELABEL));
  });

  it('5. First Layer: on the bottom; scramble and reference relabelled through z2', () => {
    const { problem, mask, goal } = byId('first-layer');
    expect(scrambleOf(problem)).toBe(relabelMoves(randomScramble(10, 5), Z2_RELABEL));
    expect(mask).toEqual(layerMask('D'));
    expect(mask.filter(Boolean)).toHaveLength(26);
    expect(STICKERS.filter((s) => s.face === 'D').every((s) => mask[s.index] && COLOR_NAMES[goal[s.index]] === 'white')).toBe(true);
    expect(problem.referenceSolution).toBe(relabelMoves("U' R D' R' F' U2 R F L", Z2_RELABEL));
  });

  it('6. The Sune: start is the inverse of the Sune', () => {
    expect(scrambleOf(getMatchProblem('the-sune')!)).toBe("R U2 R' U' R U' R'");
  });

  it('7. Corner Cycle: the rotation-free A-perm moves exactly three top corners', () => {
    const { problem, start } = byId('corner-cycle');
    const scramble = scrambleOf(problem);
    expect(problem.referenceSolution).toBe("R' F R' B2 R F' R' B2 R2");
    expect(scramble).toBe(invert(problem.referenceSolution));
    const changed = STICKERS.filter((s) => start[s.index] !== solved[s.index]);
    const cubies = new Set(changed.map((s) => s.cubie.join(',')));
    expect(cubies.size).toBe(3);
    expect(changed.every((s) => pieceKind(s.cubie) === 'corner' && s.cubie[1] === 1)).toBe(true);
    // A three-cycle: doing it three times is the identity, once or twice is not.
    const twice = applyMoves(start, scramble);
    expect(isSolved(twice)).toBe(false);
    expect(isSolved(applyMoves(twice, scramble))).toBe(true);
  });

  it('8. The T-Perm: is its own inverse and swaps two edges and two corners of the top', () => {
    const { problem, start } = byId('the-t-perm');
    const scramble = scrambleOf(problem);
    expect(scramble).toBe("R U R' U' R' F R2 U' R' U' R U R' F'");
    expect(isSolved(applyMoves(start, scramble))).toBe(true);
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
    const scramble = scrambleOf(problem);
    expect(scramble).toBe(randomScramble(20, 2026));
    expect(countMoves(scramble)).toBe(20);
    const cube = new Cube();
    cube.move(scramble);
    cube.move(problem.referenceSolution);
    expect(cube.isSolved()).toBe(true);
  });
});

describe('Warm-up batch (problems 11 to 16)', () => {
  const batch = MATCH_PROBLEMS.filter((p) => p.number >= 11 && p.number <= 16);
  const byNumber = (n: number) => batch.find((p) => p.number === n)!;
  const turnsIn = (moves: string) => parseMoves(moves).length;

  it('has six problems: Warm-up, Easy, goal solved', () => {
    expect(batch.map((p) => p.id)).toEqual([
      'a-half-turn',
      'opposite-faces',
      'three-faces',
      'play-it-backwards',
      'hidden-cancellation',
      'fewer-than-it-took',
    ]);
    for (const p of batch) {
      expect(p.tags).toContain('Warm-up');
      expect(p.difficulty).toBe('Easy');
      expect(p.goal).toEqual({ kind: 'solved' });
      expect(p.mask).toBeUndefined();
    }
  });

  it('every reference is proven optimal and is exactly what the search returns', () => {
    for (const p of batch) {
      expect(p.provenOptimal).toBe(true);
      expect(p.provenance.reference.source).toBe('search');
      const { start, goal } = resolveProblem(p);
      expect(formatMoves(findShortestSolution(start, goal, undefined, 6)!)).toBe(p.referenceSolution);
    }
  });

  it('11. A Half Turn: the start is a single half turn, undone by the same half turn', () => {
    const scramble = scrambleOf(byNumber(11));
    expect(parseMoves(scramble)).toEqual([{ face: 'F', turns: 2 }]);
    expect(byNumber(11).referenceSolution).toBe(scramble);
  });

  it("12. Opposite Faces: the start is R L', and the two undo moves work in either order", () => {
    const p = byNumber(12);
    expect(scrambleOf(p)).toBe("R L'");
    const { start } = resolveProblem(p);
    expect(isSolved(applyMoves(start, "R' L"))).toBe(true);
    expect(isSolved(applyMoves(start, "L R'"))).toBe(true);
  });

  it('13. Three Faces: the start is R U F; undoing in the original order fails', () => {
    const p = byNumber(13);
    expect(scrambleOf(p)).toBe('R U F');
    expect(p.referenceSolution).toBe(invert('R U F'));
    expect(isSolved(applyMoves(resolveProblem(p).start, "R' U' F'"))).toBe(false);
  });

  it('14. Play It Backwards: four moves with no cancellation, undone by the inverse', () => {
    const p = byNumber(14);
    const scramble = scrambleOf(p);
    expect(turnsIn(scramble)).toBe(4);
    expect(simplify(scramble)).toBe(scramble);
    expect(p.referenceSolution).toBe(invert(scramble));
    expect(p.bestKnownMoves).toBe(4);
  });

  it('the problems about a scramble show it in their description', () => {
    for (const n of [12, 13, 14, 15, 16]) {
      const p = byNumber(n);
      expect(p.scrambleShown).toBeDefined();
      expect(p.description).toContain(scrambleOf(p));
    }
  });

  it('15 and 16 can be undone in fewer moves than their scrambles have', () => {
    for (const n of [15, 16]) {
      const p = byNumber(n);
      expect(p.scrambleShown).toBe('shortcut');
      expect(p.bestKnownMoves).toBeLessThan(turnsIn(scrambleOf(p)));
    }
  });

  it('15. Hidden Cancellation: five moves, one cancelling pair across the opposite face', () => {
    const p = byNumber(15);
    const scramble = scrambleOf(p);
    expect(turnsIn(scramble)).toBe(5);
    // What the hints say: U D U' does what D does, leaving R D F.
    expect(applyMoves(solved, "U D U'")).toEqual(applyMoves(solved, 'D'));
    expect(simplify(scramble)).toBe('R D F');
    expect(p.referenceSolution).toBe(invert('R D F'));
  });

  it('16. Fewer Than It Took: the limit is the proven optimum, at least 2 below the scramble', () => {
    const p = byNumber(16);
    const scramble = scrambleOf(p);
    expect(p.tags).toEqual(['Warm-up', 'Shortest path']);
    expect(p.provenOptimal).toBe(true);
    expect(p.constraints).toEqual({ maxMoves: p.bestKnownMoves });
    expect(turnsIn(scramble)).toBeGreaterThanOrEqual(p.bestKnownMoves + 2);
    // What the hints say: U D U D' is U U D D', which is U2, leaving B U2 L.
    expect(applyMoves(solved, "U D U D'")).toEqual(applyMoves(solved, "U U D D'"));
    expect(simplify(scramble)).toBe('B U2 L');
    expect(p.referenceSolution).toBe(invert('B U2 L'));
  });
});

describe('Patterns batch (problems 17 to 25)', () => {
  const batch = MATCH_PROBLEMS.filter((p) => p.number >= 17 && p.number <= 25);
  const goalOf = (id: string) => byId(id).goal;
  const repeated = (moves: string, times: number) => Array(times).fill(moves).join(' ');

  // --- Reading pictures ---
  type Sticker = (typeof STICKERS)[number];
  const kindOf = (s: Sticker) => pieceKind(s.cubie);
  const at = (state: CubeState, face: Face, row: number, col: number) =>
    state[STICKERS.find((s) => s.face === face && s.row === row && s.col === col)!.index];
  /** The stickers of the piece sitting where the named faces meet, e.g. "UF" or "URF". */
  const piece = (faces: string) => {
    const want = [0, 0, 0];
    for (const f of faces) FACE_NORMAL[f as Face].forEach((n, k) => (want[k] += n));
    return STICKERS.filter((s) => s.cubie.every((x, k) => x === want[k]));
  };
  const isHome = (state: CubeState, faces: string) => piece(faces).every((s) => state[s.index] === s.face);
  const outerOf = (state: CubeState, face: Face) =>
    STICKERS.filter((s) => s.face === face && kindOf(s) !== 'center').map((s) => state[s.index]);
  /** True if a recolouring of the faces is what turning the whole cube does (and not a mirror image). */
  const isWholeCubeTurn = (shown: Record<Face, Face>) => {
    const cross = (a: readonly number[], b: readonly number[]) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ];
    const n = (f: Face) => FACE_NORMAL[shown[f]];
    return (
      FACES.every((f) => shown[OPPOSITE_FACE[f]] === OPPOSITE_FACE[shown[f]]) &&
      cross(n('U'), n('R')).every((x, k) => x === n('B')[k])
    );
  };
  /** The colour each face shows on its stickers outside `except`, if that is one colour per face. */
  const shellColours = (state: CubeState, except: readonly Sticker[] = []) => {
    const shown = {} as Record<Face, Face>;
    for (const face of FACES) {
      const colours = STICKERS.filter((s) => s.face === face && kindOf(s) !== 'center' && !except.includes(s)).map(
        (s) => state[s.index],
      );
      expect(new Set(colours).size, `face ${face}`).toBe(1);
      shown[face] = colours[0];
    }
    return shown;
  };

  it('has nine problems: Patterns, starting solved, the goal made by the reference sequence', () => {
    expect(batch.map((p) => p.id)).toEqual([
      'six-spots',
      'four-spots',
      'cross-on-every-face',
      'cube-in-a-cube',
      'cube-in-a-cube-in-a-cube',
      'vertical-stripes',
      'tetris',
      'anaconda',
      'python',
    ]);
    for (const p of batch) {
      expect(p.tags).toEqual(['Patterns']);
      expect(p.start).toEqual({ kind: 'scramble', moves: '' });
      expect(p.goal).toEqual({ kind: 'moves', moves: p.referenceSolution });
      expect(p.mask).toBeUndefined();
      expect(p.pattern).toBeDefined();
      expect(p.difficulty).toBe(difficultyForMoves(p.bestKnownMoves));
      expect(p.provenOptimal).toBeUndefined();
    }
  });

  it('six have a check and three are visual only', () => {
    const checked = batch.filter((p) => p.pattern && 'check' in p.pattern).map((p) => p.id);
    expect(checked).toEqual([
      'six-spots',
      'four-spots',
      'cross-on-every-face',
      'cube-in-a-cube',
      'cube-in-a-cube-in-a-cube',
      'vertical-stripes',
    ]);
    for (const p of batch) {
      if (p.pattern && 'check' in p.pattern) expect(PATTERN_CHECKS[p.pattern.check].test(byId(p.id).goal)).toBe(true);
    }
  });

  it("the reference is the shorter way: the cubejs solver's way to the same state is not shorter", { timeout: 60_000 }, async () => {
    const solver = await getSolver();
    for (const p of batch) {
      const goal = byId(p.id).goal;
      const solverWay = await solver.solveBetween(solved, goal);
      expect(applyMoves(solved, solverWay)).toEqual(goal);
      expect(countMoves(solverWay), p.id).toBeGreaterThanOrEqual(p.bestKnownMoves);
    }
  });

  it('the sequences repeat back to solved as often as the hints say', () => {
    const order: Record<string, number> = {
      'six-spots': 3,
      'four-spots': 2,
      'cross-on-every-face': 2,
      'cube-in-a-cube': 3,
      'cube-in-a-cube-in-a-cube': 3,
      'vertical-stripes': 2,
      anaconda: 3,
      python: 2,
    };
    for (const [id, times] of Object.entries(order)) {
      const sequence = getMatchProblem(id)!.referenceSolution;
      for (let n = 1; n < times; n++) expect(isSolved(applyMoves(solved, repeated(sequence, n))), id).toBe(false);
      expect(isSolved(applyMoves(solved, repeated(sequence, times))), id).toBe(true);
    }
  });

  it('the pieces of a sequence quoted in the hints really are its pieces', () => {
    const parts: Record<string, string[]> = {
      'six-spots': ["U D'", "R L'", "F B'", "U D'"],
      'four-spots': ["F2 B2 U D'", "R2 L2 U D'"],
      'cross-on-every-face': ['U', "F B'", 'L2 U2 L2', "F' B", 'U2 L2 U'],
      tetris: ['L R', 'F B', "U' D'", "L' R'"],
    };
    for (const [id, pieces] of Object.entries(parts)) {
      expect(pieces.join(' '), id).toBe(getMatchProblem(id)!.referenceSolution);
    }
    const beginnings: Record<string, string> = {
      'cube-in-a-cube': "F L F U' R U F2 L2",
      'cube-in-a-cube-in-a-cube': "U' L' U' F' R2 B' R F U",
      'vertical-stripes': "F U F R L2 B D' R D2",
      anaconda: "L U B' U' R L' B",
      python: "F2 R' B' U R' L F'",
    };
    for (const [id, beginning] of Object.entries(beginnings)) {
      expect(getMatchProblem(id)!.referenceSolution.startsWith(`${beginning} `), id).toBe(true);
    }
  });

  it("U D' leaves top and bottom whole and slips the middle layer against them", () => {
    const state = applyMoves(solved, "U D'");
    expect(outerOf(state, 'U').every((c) => c === 'U') && outerOf(state, 'D').every((c) => c === 'D')).toBe(true);
    for (const face of ['F', 'R', 'B', 'L'] as const) {
      const rows = [0, 1, 2].map((r) => [0, 1, 2].map((c) => at(state, face, r, c)));
      expect(rows[1].every((c) => c === face)).toBe(true);
      expect(new Set([...rows[0], ...rows[2]]).size).toBe(1);
      expect(rows[0][0]).not.toBe(face);
    }
  });

  it('17. Six Spots: one solid shell of corners and edges, turned around the centres', () => {
    const shown = shellColours(goalOf('six-spots'));
    expect(FACES.every((f) => shown[f] !== f)).toBe(true);
    expect(isWholeCubeTurn(shown)).toBe(true);
  });

  it('18. Four Spots: side faces wear the opposite colour, top and bottom are solved', () => {
    const shown = shellColours(goalOf('four-spots'));
    expect(shown).toEqual({ U: 'U', D: 'D', F: 'B', B: 'F', R: 'L', L: 'R' });
  });

  it('19. Cross on Every Face: all twelve edges home, all eight corners somewhere else', () => {
    const goal = goalOf('cross-on-every-face');
    const edges = ['UF', 'UR', 'UB', 'UL', 'DF', 'DR', 'DB', 'DL', 'FR', 'FL', 'BR', 'BL'];
    const corners = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
    expect(edges.every((e) => isHome(goal, e))).toBe(true);
    for (const corner of corners) {
      // Not just twisted where it sits: the piece there has a different set of colours.
      const colours = piece(corner).map((s) => goal[s.index]).sort().join('');
      expect(colours, corner).not.toBe([...corner].sort().join(''));
    }
  });

  const BLOCK_EDGES = ['UR', 'UF', 'RF', 'DL', 'DB', 'LB'];
  const BELT = ['UB', 'UL', 'RB', 'RD', 'FD', 'FL', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DRB'];

  it('20. Cube in a Cube: two opposite corners with their edges stay solved, the belt all moves', () => {
    const goal = goalOf('cube-in-a-cube');
    expect(['URF', 'DLB', ...BLOCK_EDGES].every((p) => isHome(goal, p))).toBe(true);
    for (const p of BELT) expect(isHome(goal, p), p).toBe(false);
    // The same picture at the opposite corner: on D, L and B, own colour where the block is, one other colour elsewhere.
    for (const face of ['D', 'L', 'B'] as const) {
      const far = STICKERS.filter((s) => s.face === face && s.cubie.some((x, k) => s.normal[k] === 0 && x === 1));
      const near = STICKERS.filter((s) => s.face === face && !far.includes(s));
      expect(near.every((s) => goal[s.index] === face)).toBe(true);
      expect(new Set(far.map((s) => goal[s.index])).size).toBe(1);
      expect(goal[far[0].index]).not.toBe(face);
    }
  });

  it('21. Cube in a Cube in a Cube: the two tip corners are twisted in place, the belt all moves', () => {
    const goal = goalOf('cube-in-a-cube-in-a-cube');
    for (const corner of ['URF', 'DLB']) {
      const colours = piece(corner).map((s) => goal[s.index]);
      // The right piece (same three colours), but no sticker on its own face.
      expect([...colours].sort().join('')).toBe([...corner].sort().join(''));
      expect(piece(corner).every((s) => goal[s.index] !== s.face)).toBe(true);
    }
    expect(BLOCK_EDGES.every((e) => isHome(goal, e))).toBe(true);
    for (const p of BELT) expect(isHome(goal, p), p).toBe(false);
  });

  it('22. Vertical Stripes: only the four upright columns move, and they swap front with back', () => {
    const goal = goalOf('vertical-stripes');
    const inColumn = (s: Sticker) => s.cubie[0] !== 0 && s.cubie[2] !== 0;
    // Top and bottom whole; everything outside the four columns at home.
    expect(STICKERS.filter((s) => s.face === 'U' || s.face === 'D').every((s) => goal[s.index] === s.face)).toBe(true);
    expect(STICKERS.filter((s) => !inColumn(s)).every((s) => goal[s.index] === s.face)).toBe(true);
    // What each column shows on its two side faces, top to bottom.
    const shows = (face: Face, col: number) => [0, 1, 2].map((row) => at(goal, face, row, col)).join('');
    // Front-left column holds the back-left pieces, and the other way round.
    expect([shows('F', 0), shows('L', 2)]).toEqual(['LLL', 'BBB']);
    expect([shows('L', 0), shows('B', 2)]).toEqual(['FFF', 'LLL']);
    // Front-right column holds the back-right pieces, and the other way round.
    expect([shows('F', 2), shows('R', 0)]).toEqual(['RRR', 'BBB']);
    expect([shows('R', 2), shows('B', 0)]).toEqual(['FFF', 'RRR']);
  });

  it('23. Tetris: every face is split four and four between an opposite pair of colours, in L shapes', () => {
    const goal = goalOf('tetris');
    for (const face of FACES) {
      const cells = STICKERS.filter((s) => s.face === face && kindOf(s) !== 'center');
      const colours = [...new Set(cells.map((s) => goal[s.index]))];
      expect(colours).toHaveLength(2);
      expect(OPPOSITE_FACE[colours[0]]).toBe(colours[1]);
      expect(colours).not.toContain(face);
      for (const colour of colours) {
        const group = cells.filter((s) => goal[s.index] === colour);
        expect(group).toHaveLength(4);
        // An L: one whole side of the face (corner, edge, corner) plus the edge sticker next to one of its ends.
        const corners = group.filter((s) => kindOf(s) === 'corner');
        const edges = group.filter((s) => kindOf(s) === 'edge');
        expect([corners.length, edges.length]).toEqual([2, 2]);
        const touching = (a: Sticker, b: Sticker) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
        const between = edges.filter((e) => corners.every((c) => touching(e, c)));
        const atEnd = edges.filter((e) => corners.filter((c) => touching(e, c)).length === 1);
        expect([between.length, atEnd.length]).toEqual([1, 1]);
      }
    }
    // The last two turns take back the first two.
    expect(applyMoves(solved, "L R L' R'")).toEqual(solved);
  });

  it('24. Anaconda: Six Spots with a ring of six edges left at home', () => {
    const goal = goalOf('anaconda');
    const sixSpots = goalOf('six-spots');
    const ring = ['UB', 'UL', 'FL', 'FD', 'DR', 'RB'];
    const ringStickers = ring.flatMap(piece);
    expect(ring.every((e) => isHome(goal, e))).toBe(true);
    // Everywhere else it is exactly Six Spots.
    for (const s of STICKERS) {
      if (!ringStickers.includes(s)) expect(goal[s.index]).toBe(sixSpots[s.index]);
    }
    // The ring is a closed loop: it visits every face, and on every face it bends (the two edges are neighbours).
    for (const face of FACES) {
      const onFace = ringStickers.filter((s) => s.face === face);
      expect(onFace).toHaveLength(2);
      expect(onFace[0].row !== onFace[1].row && onFace[0].col !== onFace[1].col).toBe(true);
    }
  });

  it('25. Python: a ring of six edges at home, everything else half a turn away', () => {
    const goal = goalOf('python');
    const ring = ['UF', 'UB', 'BR', 'RD', 'DL', 'LF'];
    const ringStickers = ring.flatMap(piece);
    expect(ring.every((e) => isHome(goal, e))).toBe(true);
    // Away from the snake, faces swap colours in pairs, as one whole turn of everything else would do.
    const shown = shellColours(goal, ringStickers);
    expect(shown).toEqual({ U: 'D', D: 'U', F: 'R', R: 'F', L: 'B', B: 'L' });
    expect(isWholeCubeTurn(shown)).toBe(true);
    // The snake runs straight across the top and bottom and bends on the four sides.
    const straight = (face: Face) => {
      const [a, b] = ringStickers.filter((s) => s.face === face);
      return a.row === b.row || a.col === b.col;
    };
    expect((['U', 'D'] as const).every(straight)).toBe(true);
    expect((['F', 'R', 'B', 'L'] as const).some(straight)).toBe(false);
    expect(FACES.every((face) => ringStickers.filter((s) => s.face === face).length === 2)).toBe(true);
  });
});

describe('Decompose batch (problems 26 to 33)', () => {
  const batch = MATCH_PROBLEMS.filter((p) => p.number >= 26 && p.number <= 33);
  const recipeOf = (id: string) => RECIPES.find((r) => r.id === id)!;

  // --- Following pieces around ---
  /** Where a piece is now: the position it sits in, named by that position's faces. */
  const positionOf = (state: CubeState, piece: string): string => {
    const cubies = toCubies(state);
    return piece.length === 3
      ? CORNER_NAMES[cubies.corners.findIndex((c) => c.piece === cornerIndex(piece))]
      : EDGE_NAMES[cubies.edges.findIndex((e) => e.piece === edgeIndex(piece))];
  };
  /** The face on which a piece shows one of its colours (colours are named by their home face). */
  const faceShowing = (state: CubeState, piece: string, colour: Face): Face =>
    STICKERS[stickersOfPiece(positionOf(state, piece)).find((i) => state[i] === colour)!].face;
  /** Whether a piece is in its own place, the right way round. */
  const home = (state: CubeState, piece: string) => stickersOfPiece(piece).every((i) => state[i] === STICKERS[i].face);
  /** The states after each move of a problem's reference solution; index 0 is the start. */
  const steps = (id: string): CubeState[] => {
    const { start, reference } = byId(id);
    return reference.reduce<CubeState[]>((states, move) => [...states, applyMoves(states[states.length - 1], [move])], [start]);
  };
  const colourNames = (piece: string) => [...piece].map((f) => COLOR_NAMES[f as Face]).join(', ');

  it('has eight problems: Decompose, each with a masked goal and a proven-optimal reference', () => {
    expect(batch.map((p) => p.id)).toEqual([
      'daisy',
      'cross-plus-one-corner',
      'block-2x2x2',
      'block-2x2x3',
      'first-two-layers',
      'middle-layer-edge-insertion',
      'yellow-cross',
      'yellow-face',
    ]);
    for (const p of batch) {
      expect(p.tags).toEqual(['Decompose']);
      expect(p.mask!.some((counts) => !counts), p.id).toBe(true);
      expect(p.provenOptimal, p.id).toBe(true);
      expect(p.start.kind).toBe('state');
      // Easy by the rule (all are 8 moves or fewer), or Medium with a written reason.
      expect(difficultyForMoves(p.bestKnownMoves)).toBe('Easy');
      if (p.difficulty !== 'Easy') expect(p.difficultyNote, p.id).toBeTruthy();
    }
    expect(batch.filter((p) => p.difficulty === 'Medium').map((p) => p.id)).toEqual(['yellow-cross', 'yellow-face']);
  });

  it('every start is exactly what its recipe builds: a goal state Y with the intended solution M undone', () => {
    expect(RECIPES.map((r) => r.id)).toEqual(batch.map((p) => p.id));
    for (const p of batch) {
      const recipe = recipeOf(p.id);
      const { start, goal, mask } = resolveProblem(p);
      const y = buildY(recipe);
      // Y satisfies the goal and is a real cube; undoing M from it gives the stored start; M takes it back.
      expect(matchesGoal(y, goal, mask), p.id).toBe(true);
      expect(checkReachable(y).reachable, p.id).toBe(true);
      expect(start, p.id).toEqual(buildStart(recipe));
      expect(start, p.id).toEqual(applyMoves(y, invert(movesOf(recipe))));
      expect(applyMoves(start, movesOf(recipe)), p.id).toEqual(y);
      // The recipe and the problem agree on the goal, the mask and the promises.
      expect(goal).toEqual(goalOf(recipe));
      expect(mask).toEqual(recipe.mask);
      expect(p.alreadySolved ?? []).toEqual(recipe.promises);
    }
  });

  it('the reference is M, unless the search found something shorter, and then it is the search output', { timeout: 60_000 }, () => {
    for (const p of batch) {
      const recipe = recipeOf(p.id);
      const { start, goal, mask } = resolveProblem(p);
      const m = movesOf(recipe);
      const shortest = formatMoves(findShortestSolution(start, goal, mask, countMoves(m))!);
      expect(countMoves(shortest), p.id).toBe(p.bestKnownMoves);
      if (p.provenance.reference.source === 'search') {
        expect(p.referenceSolution, p.id).toBe(shortest);
        expect(p.bestKnownMoves).toBeLessThan(countMoves(m));
      } else {
        expect(p.provenance.reference.source).toBe('constructed');
        expect(p.referenceSolution, p.id).toBe(m);
      }
    }
  });

  it('a seeded M uses the first seed whose start needs exactly the target number of moves', { timeout: 60_000 }, () => {
    for (const recipe of RECIPES) {
      if (typeof recipe.m === 'string') continue;
      const optimum = (seed: number) =>
        findShortestSolution(buildStart(recipe, seed), goalOf(recipe), recipe.mask, recipe.targetOptimum!)?.length;
      expect(getMatchProblem(recipe.id)!.bestKnownMoves).toBe(recipe.targetOptimum);
      expect(optimum(recipe.m.seed), recipe.id).toBe(recipe.targetOptimum);
      for (let seed = 1; seed < recipe.m.seed; seed++) expect(optimum(seed), `${recipe.id} seed ${seed}`).not.toBe(recipe.targetOptimum);
    }
  });

  it('26. Daisy: the goal is four white stickers around the yellow centre', () => {
    const { goal, mask } = byId('daisy');
    const petals = STICKERS.filter((s) => mask[s.index] && pieceKind(s.cubie) === 'edge');
    expect(petals).toHaveLength(4);
    expect(petals.every((s) => s.face === 'U' && COLOR_NAMES[goal[s.index]] === 'white')).toBe(true);
    expect(COLOR_NAMES.U).toBe('yellow');
  });

  it('26. Daisy: what the hints say about the start and about each move', () => {
    const states = steps('daisy');
    const whiteEdges = ['DF', 'DR', 'DB', 'DL'];
    const petals = (state: CubeState) =>
      whiteEdges.filter((e) => positionOf(state, e).startsWith('U') && faceShowing(state, e, 'D') === 'U').map((e) => positionOf(state, e)).sort();
    // One petal already up; the other three stand in the middle layer with white on a side face.
    expect(petals(states[0])).toEqual(['UL']);
    const others = whiteEdges.filter((e) => !positionOf(states[0], e).startsWith('U'));
    expect(others.map((e) => positionOf(states[0], e)).sort()).toEqual(['BL', 'BR', 'FL']);
    expect(others.every((e) => 'FRBL'.includes(faceShowing(states[0], e, 'D')))).toBe(true);
    // U: the petal goes round to the back. R': one comes up at the right. L: one comes up at the left...
    expect(petals(states[1])).toEqual(['UB']);
    expect(petals(states[2])).toEqual(['UB', 'UR']);
    expect(petals(states[3])).toEqual(['UB', 'UL', 'UR']);
    // ...and the last white edge is now on the bottom left, white facing down.
    const last = whiteEdges.find((e) => !positionOf(states[3], e).startsWith('U'))!;
    expect([positionOf(states[3], last), faceShowing(states[3], last, 'D')]).toEqual(['DL', 'D']);
    // U: the left spot is empty again. L2: the last edge comes up into it.
    expect(petals(states[4])).toEqual(['UB', 'UF', 'UR']);
    expect(petals(states[5])).toEqual(['UB', 'UF', 'UL', 'UR']);
  });

  it('27. Cross Plus One Corner: the corner goes above its place, then down in three moves', () => {
    const states = steps('cross-plus-one-corner');
    expect(colourNames('DFR')).toBe('white, green, orange');
    expect(['DF', 'DR', 'DB', 'DL'].every((e) => home(states[0], e))).toBe(true);
    expect(positionOf(states[0], 'DFR')).toBe('UFL');
    // After U' it is directly above its place, white facing right.
    expect([positionOf(states[1], 'DFR'), faceShowing(states[1], 'DFR', 'D')]).toEqual(['URF', 'R']);
    // R carries it to the back, U slides it forward again, R' takes it down.
    expect(positionOf(states[2], 'DFR')).toBe('UBR');
    expect(positionOf(states[3], 'DFR')).toBe('URF');
    expect(home(states[4], 'DFR')).toBe(true);
    // The cross is broken only between R and R'.
    expect(['DF', 'DR', 'DB', 'DL'].every((e) => home(states[2], e))).toBe(false);
    expect(['DF', 'DR', 'DB', 'DL'].every((e) => home(states[4], e))).toBe(true);
  });

  it('28. 2x2x2 Block: the corner and two white edges are joined on top, then swung home', () => {
    const states = steps('block-2x2x2');
    expect(colourNames('DBL')).toBe('white, blue, red');
    expect(colourNames('BL')).toBe('blue, red');
    expect(['DL', 'DB'].every((e) => colourNames(e).startsWith('white'))).toBe(true);
    // F2 puts one white edge on the bottom, white down.
    const onBottom = ['DL', 'DB'].filter((e) => positionOf(states[1], e).startsWith('D') && faceShowing(states[1], e, 'D') === 'D');
    expect(onBottom).toEqual(['DL']);
    // After R U2 B the corner and the other white edge are side by side on top, on the left, matching.
    expect([positionOf(states[4], 'DBL'), positionOf(states[4], 'DB')]).toEqual(['ULB', 'UL']);
    expect([faceShowing(states[4], 'DBL', 'D'), faceShowing(states[4], 'DB', 'D')]).toEqual(['U', 'U']);
    expect([faceShowing(states[4], 'DBL', 'B'), faceShowing(states[4], 'DB', 'B')]).toEqual(['L', 'L']);
    // L2 takes those two to the bottom and brings the blue-red edge home; D' finishes.
    expect(home(states[4], 'BL')).toBe(false);
    expect(home(states[5], 'BL')).toBe(true);
    expect(['DBL', 'DL', 'DB'].every((p) => positionOf(states[5], p).startsWith('D'))).toBe(true);
    expect(['DBL', 'DL', 'DB', 'BL'].every((p) => home(states[6], p))).toBe(true);
  });

  it('29. 2x2x3 Block: only U, R and F are turned, the small block is never touched, and F\' finishes', () => {
    const { reference } = byId('block-2x2x3');
    const states = steps('block-2x2x3');
    expect(colourNames('DLF')).toBe('white, red, green');
    expect(reference.every((move) => 'URF'.includes(move.face))).toBe(true);
    for (const state of states) expect(['DBL', 'DL', 'DB', 'BL'].every((p) => home(state, p))).toBe(true);
    // The three missing pieces all belong in the front layer.
    expect(['DLF', 'DF', 'FL'].every((p) => p.includes('F'))).toBe(true);
    // Just before the last move they sit together on the front face, a quarter turn from home.
    const before = states[states.length - 2];
    expect(['DLF', 'DF', 'FL'].map((p) => positionOf(before, p))).toEqual(['UFL', 'FL', 'UF']);
    expect(['DLF', 'DF', 'FL'].some((p) => home(before, p))).toBe(false);
    expect(formatMoves(reference.slice(-1))).toBe("F'");
    expect(['DLF', 'DF', 'FL'].every((p) => home(states[states.length - 1], p))).toBe(true);
  });

  it('30. First Two Layers: the corner is turned onto its side, paired with the edge, and put in', () => {
    const states = steps('first-two-layers');
    expect(colourNames('FR')).toBe('green, orange');
    // Both missing pieces are on top, next to each other, the corner with white facing up.
    expect([positionOf(states[0], 'DFR'), positionOf(states[0], 'FR')]).toEqual(['URF', 'UR']);
    expect(faceShowing(states[0], 'DFR', 'D')).toBe('U');
    // After R U2 R' white no longer faces up.
    expect(faceShowing(states[3], 'DFR', 'D')).not.toBe('U');
    // After U' R they are side by side with matching colours on both faces they share: a pair.
    expect([positionOf(states[5], 'DFR'), positionOf(states[5], 'FR')]).toEqual(['UBR', 'UB']);
    for (const colour of ['F', 'R'] as const) {
      expect(faceShowing(states[5], 'DFR', colour)).toBe(faceShowing(states[5], 'FR', colour));
    }
    expect(home(states[7], 'DFR') && home(states[7], 'FR')).toBe(true);
  });

  it('31. Middle-Layer Edge Insertion: the corner is taken out, paired with the edge, and both go back', () => {
    const states = steps('middle-layer-edge-insertion');
    // The edge starts on top, on the left; its corner is at home.
    expect(positionOf(states[0], 'FR')).toBe('UL');
    expect(home(states[0], 'DFR')).toBe(true);
    // After R U' R' the corner is on top beside the edge, colours matching: a pair.
    expect([positionOf(states[3], 'DFR'), positionOf(states[3], 'FR')]).toEqual(['URF', 'UF']);
    for (const colour of ['F', 'R'] as const) {
      expect(faceShowing(states[3], 'DFR', colour)).toBe(faceShowing(states[3], 'FR', colour));
    }
    // U' moves the pair aside; U brings it back; F takes it down.
    expect([positionOf(states[4], 'DFR'), positionOf(states[4], 'FR')]).toEqual(['UBR', 'UR']);
    expect([positionOf(states[6], 'DFR'), positionOf(states[6], 'FR')]).toEqual(['URF', 'UF']);
    expect(home(states[7], 'DFR') && home(states[7], 'FR')).toBe(true);
  });

  it('32. Yellow Cross: a left-to-right bar becomes a cross, and the two layers below come back', () => {
    const states = steps('yellow-cross');
    const yellowUp = (state: CubeState, position: string) => state[stickersOfPiece(position)[0]] === 'U';
    expect(['UL', 'UR'].every((p) => yellowUp(states[0], p))).toBe(true);
    expect(['UF', 'UB'].some((p) => yellowUp(states[0], p))).toBe(false);
    // F brings the front top edge round to the right-hand side.
    const frontTop = EDGE_NAMES[toCubies(states[0]).edges[edgeIndex('UF')].piece];
    expect(positionOf(states[1], frontTop)).toBe('FR');
    // The sandwich: F, then the trigger of problem 2, then F'.
    expect(getMatchProblem('yellow-cross')!.referenceSolution).toBe(`F ${scrambleOf(getMatchProblem('undo-the-trigger')!)} F'`);
    const end = states[states.length - 1];
    expect(['UF', 'UR', 'UB', 'UL'].every((p) => yellowUp(end, p))).toBe(true);
    const twoLayers = ['DF', 'DR', 'DB', 'DL', 'DFR', 'DLF', 'DBL', 'DRB', 'FR', 'FL', 'BL', 'BR'];
    expect(twoLayers.every((p) => home(states[0], p)) && twoLayers.every((p) => home(end, p))).toBe(true);
  });

  it('33. Yellow Face: one corner is already yellow on top; the Sune turns the other three the same way', () => {
    const states = steps('yellow-face');
    const sune = getMatchProblem('the-sune')!.referenceSolution;
    expect(getMatchProblem('yellow-face')!.referenceSolution).toBe(sune);
    // At the start only the front-left corner shows yellow on top, and the cross is there.
    const top = toCubies(states[0]).corners.slice(0, 4).map((c, i) => [CORNER_NAMES[i], c.twist]);
    expect(top).toEqual([['URF', 2], ['UFL', 0], ['ULB', 2], ['UBR', 2]]);
    expect(['UF', 'UR', 'UB', 'UL'].every((p) => states[0][stickersOfPiece(p)[0]] === 'U')).toBe(true);
    // What the Sune does to a solved cube: the front-left corner is carried to the back right
    // without being turned; the other three each get a third of a turn, all the same way; no edge is flipped.
    const suneCubies = toCubies(applyMoves(solved, sune));
    expect(suneCubies.corners[cornerIndex('UBR')]).toEqual({ piece: cornerIndex('UFL'), twist: 0 });
    const effect = describeEffect(applyMoves(solved, sune));
    expect(Object.values(effect.cornerTwists!)).toEqual(['clockwise', 'clockwise', 'clockwise']);
    expect(Object.keys(effect.cornerTwists!)).not.toContain('UBR');
    expect(effect.edgeFlips).toEqual([]);
    // In this problem: the corner that starts yellow side up at the front left ends at the back right, still yellow side up.
    const alreadyRight = CORNER_NAMES[toCubies(states[0]).corners[cornerIndex('UFL')].piece];
    expect(positionOf(states[states.length - 1], alreadyRight)).toBe('UBR');
    expect(faceShowing(states[states.length - 1], alreadyRight, 'U')).toBe('U');
    // Afterwards all nine top stickers are yellow and the two layers below are as they were.
    const end = states[states.length - 1];
    expect(STICKERS.filter((s) => s.face === 'U').every((s) => end[s.index] === 'U')).toBe(true);
    expect(STICKERS.filter((s) => s.cubie[1] !== 1).every((s) => end[s.index] === s.face)).toBe(true);
  });
});
