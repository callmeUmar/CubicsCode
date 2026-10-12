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
  findShortestSolution,
  flipAllEdges,
  formatMoves,
  invert,
  invertMoves,
  isSolved,
  layerMask,
  matchesGoal,
  mirror,
  orderByRepeating,
  parseMoves,
  pieceKind,
  predictCandidates,
  predictOptions,
  randomScramble,
  relabelMoves,
  simplify,
  solvedState,
  stateFromString,
  stateToString,
  stickerIndex,
  type CubeState,
  type Face,
  type Move,
} from '../../engine';
import {
  CORNER_NAMES,
  CROSS,
  EDGE_NAMES,
  EFFECT_SHAPES,
  FIRST_LAYER,
  FIRST_TWO_LAYERS,
  INVARIANT_RULE,
  MIDDLE_EDGES,
  PATTERN_CHECKS,
  buildEffect,
  checkReachable,
  cornerIndex,
  describeCycles,
  cycleStructure,
  describeEffect,
  edgeIndex,
  faceRows,
  orderFromCycles,
  permutationParity,
  randomState,
  piecesMask,
  stickersOfPiece,
  toCubies,
} from '../../cube3x3';
import { getSolver } from '../../cube3x3/solverNode';
import { RECIPES, buildStart, buildY, goalOf, movesOf } from '../../../scripts/decompose-recipes';
import { CYCLE_RECIPES, POSSIBLE_RECIPES, PREDICT_RECIPES } from '../../../scripts/answer-recipes';
import { FRONT_ONLY, MOSAIC, cubeFaces, goalState, referenceFor, searchReference, solverReference } from '../../../scripts/mosaic-recipe';
import {
  FIVE_STAGES,
  HEAD_START,
  NO_SLACK,
  STAGES,
  TWINS,
  TWO_FACES,
  fiveStagesStart,
  headStartState,
  noSlackSeed,
  optimumOfScramble,
  randomCubeState,
  stageReferences,
  stageTargets,
  twoFaceReference,
  twoFaceScramble,
  twoFaceSearch,
  yellowFaceState,
} from '../../../scripts/hard-recipes';
import { TOOL_CASES, TOP_LAYER, repairsThatWork } from '../../../scripts/tool-candidates';
import {
  SAMPLE_PROBLEMS,
  sampleChain,
  sampleCycle,
  sampleMulti,
  samplePossibleNo,
  samplePossibleYes,
  samplePredict,
} from '../../dev/samples';
import { COLOR_NAMES } from '../../render/colors';
import {
  MATCH_PROBLEMS,
  PROBLEMS,
  PROVABLE_MOVES,
  PUZZLES,
  ALL_TAGS,
  IMPLEMENTED_KINDS,
  KINDS,
  SKILL_TAGS,
  computedAnswer,
  difficultyForMoves,
  expectedDifficulty,
  getMatchProblem,
  isAnswerProblem,
  referenceLines,
  resolveChain,
  resolveMulti,
  singleFaces,
  toPlayable,
  resolveCycle,
  resolvePossible,
  resolvePredict,
  resolveProblem,
  summaryRow,
  validateProblem,
  validateProblems,
  validateSet,
  type ChainProblem,
  type CycleProblem,
  type MatchProblem,
  type MultiProblem,
  type PossibleProblem,
  type PredictProblem,
  type Problem,
  type Puzzle,
  type SkillTag,
} from '..';

const solved = solvedState();
const byId = (id: string) => resolveProblem(getMatchProblem(id)!);

const resolveStartOf = (start: { readonly kind: 'state'; readonly stickers: string }) => stateFromString(start.stickers);

/** The scramble a problem starts from, for problems whose start is written as moves. */
function scrambleOf(problem: MatchProblem): string {
  if (problem.start.kind !== 'scramble') throw new Error(`${problem.id} does not start from a scramble`);
  return problem.start.moves;
}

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
/** The pieces of a list that are not at home. */
const notHome = (state: CubeState, pieces: readonly string[]) => pieces.filter((piece) => !home(state, piece));
/** A cycle list with the order inside and between cycles ignored: good for comparing swaps. */
const swaps = (cycles: readonly (readonly string[])[] | undefined) => (cycles ?? []).map((c) => [...c].sort().join('-')).sort();

describe('every problem', () => {
  it('there are 60, numbered 1 to 60: 50 that are played and 10 that are answered', () => {
    expect(PROBLEMS).toHaveLength(60);
    expect(PROBLEMS.map((p) => p.number)).toEqual(Array.from({ length: 60 }, (_, i) => i + 1));
    expect(MATCH_PROBLEMS).toHaveLength(47);
    const kinds = (kind: string) => PROBLEMS.filter((p) => p.kind === kind).length;
    expect([kinds('match'), kinds('predict'), kinds('possible'), kinds('cycle'), kinds('multi'), kinds('chain')]).toEqual([47, 4, 3, 3, 2, 1]);
  });

  it('the set by kind, tag and difficulty, as the README states it', () => {
    const counts = <K extends string>(keys: readonly K[], has: (problem: Problem, key: K) => boolean) =>
      Object.fromEntries(keys.map((key) => [key, PROBLEMS.filter((problem) => has(problem, key)).length]));
    expect(counts(KINDS, (p, kind) => p.kind === kind)).toEqual({ match: 47, predict: 4, possible: 3, cycle: 3, multi: 2, chain: 1 });
    expect(counts(SKILL_TAGS, (p, tag) => p.tags.includes(tag))).toEqual({
      'Warm-up': 8,
      Visualize: 4,
      Patterns: 12,
      Decompose: 14,
      'Build a tool': 14,
      'Impossible or not?': 3,
      Cycles: 3,
      'Work backwards': 2,
      'Shortest path': 2,
    });
    expect(counts(['Easy', 'Medium', 'Hard'] as const, (p, difficulty) => p.difficulty === difficulty)).toEqual({ Easy: 21, Medium: 23, Hard: 16 });
    // Every tag of the closed set is in use, and two problems carry two tags.
    expect(ALL_TAGS).toEqual(SKILL_TAGS);
    expect(PROBLEMS.filter((p) => p.tags.length > 1).map((p) => p.number)).toEqual([16, 60]);
    // No problem's origin is unknown any more.
    expect(PROBLEMS.flatMap((p) => Object.values(p.provenance)).some((entry) => entry.source === 'legacy')).toBe(false);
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

  it('the three algorithm problems now start from a written effect, not from their own algorithm', () => {
    for (const id of ['the-sune', 'corner-cycle', 'the-t-perm']) {
      const problem = getMatchProblem(id)!;
      expect(problem.start.kind, id).toBe('state');
      expect(problem.effect, id).toBeDefined();
      expect(problem.provenance.start.source, id).toBe('constructed');
      expect(problem.provenance.start.note, id).toContain('never from the reference solution');
      expect(problem.provenance.start.note, id).not.toContain('pending');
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

describe('validation: two older rules that had no fixture of their own', () => {
  const good = getMatchProblem('undo-the-trigger')!;

  it('an id that is not lowercase letters, digits and hyphens', () => {
    for (const id of ['Undo The Trigger', 'undo_the_trigger', 'undo--trigger', '-undo', 'undo-', '']) {
      expect(validateProblem({ ...good, id }), JSON.stringify(id)).toEqual(['id must be lowercase letters, digits and hyphens']);
    }
    for (const id of ['undo-the-trigger', 'block-2x2x2', 'a1']) expect(validateProblem({ ...good, id }), id).toEqual([]);
  });

  it('a start, goal or reference that cannot be read', () => {
    expect(validateProblem({ ...good, start: { kind: 'state', stickers: 'UUU' } })).toEqual([
      'start, goal or reference solution cannot be read: A state needs 54 stickers, got 3.',
    ]);
    expect(validateProblem({ ...good, goal: { kind: 'moves', moves: 'R Q' } })[0]).toMatch(
      /^start, goal or reference solution cannot be read: Invalid move "Q"/,
    );
    expect(validateProblem({ ...good, referenceSolution: 'R x' })[0]).toMatch(
      /^start, goal or reference solution cannot be read: Invalid move "x"/,
    );
  });
});

describe('validation: data model v2 checks', () => {
  const good = getMatchProblem('undo-the-trigger')!;
  const reasonsFor = (changes: Partial<MatchProblem>) => validateProblem({ ...good, ...changes });

  it('a puzzle that does not exist', () => {
    expect(reasonsFor({ puzzle: 'megaminx' as Puzzle })).toEqual(['puzzle must be one of 2x2, 3x3, 4x4, 5x5, 6x6, 7x7 (got "megaminx")']);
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

  it('every declared kind is implemented: none is turned away as "not implemented yet"', () => {
    // predict, possible and cycle were turned away until Step 9; multi and chain until Step 11.
    expect([...IMPLEMENTED_KINDS].sort()).toEqual([...KINDS].sort());
    expect(SAMPLE_PROBLEMS.map((sample) => sample.kind).sort()).toEqual(['chain', 'cycle', 'multi', 'possible', 'possible', 'predict']);
    for (const sample of SAMPLE_PROBLEMS) expect(validateProblem(sample).join()).not.toContain('not implemented');
    // The two that used to be the examples here are now judged on their merits.
    const { id, number, title, puzzle, difficulty, tags, description, hints, provenance } = good;
    const common = { id, number, title, puzzle, difficulty, tags, description, hints, provenance };
    const start = { kind: 'scramble', moves: '' } as const;
    const goal = { kind: 'solved' } as const;
    const multi: Problem = { ...common, kind: 'multi', cubes: [{ start, goal }], moveMode: 'shared', referenceSolutions: ['R'] };
    const chain: Problem = { ...common, kind: 'chain', start, stages: [{ title: 'One', goal }], referenceSolutions: ['R'] };
    expect(validateProblem(multi)).toContain('needs at least two cubes (got 1)');
    expect(validateProblem(chain)).toContain('needs at least two stages (got 1)');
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
      puzzle: '3x3',
      rating: 'Medium',
      kind: 'match',
      difficulty: 'Easy',
      tags: 'Warm-up',
      bestKnownMoves: '4',
      provenOptimal: 'yes',
      constraints: '-',
      answer: '-',
    });
    expect(summaryRow({ ...good, constraints: { allowedMoves: ['R', 'U'], maxMoves: 4 } }).constraints).toBe(
      'only R U, max 4',
    );
    expect(summaryRow(getMatchProblem('the-t-perm')!).provenOptimal).toBe('no');
  });
});

describe('validation: predict, possible and cycle', () => {
  const reasonsFor = <P extends Problem>(good: P, changes: Partial<P> | Record<string, unknown>) =>
    validateProblem({ ...good, ...changes } as P);
  /** A copy of a state string with two stickers exchanged. */
  const swapStickers = (state: string, a: number, b: number) => {
    const letters = state.split('');
    [letters[a], letters[b]] = [letters[b], letters[a]];
    return letters.join('');
  };

  it('accepts the samples the fixtures below are made from', () => {
    for (const sample of SAMPLE_PROBLEMS) expect(validateProblem(sample), sample.id).toEqual([]);
    expect(validateSet(SAMPLE_PROBLEMS)).toEqual([]);
  });

  // --- predict ---

  it('predict: anything other than exactly 4 options', () => {
    const three = samplePredict.options.slice(0, 3) as unknown as PredictProblem['options'];
    expect(reasonsFor(samplePredict, { options: three })).toEqual(['needs exactly 4 options (got 3)']);
    const five = [...samplePredict.options, 'U'] as unknown as PredictProblem['options'];
    expect(reasonsFor(samplePredict, { options: five })).toEqual(['needs exactly 4 options (got 5)']);
    expect(reasonsFor(samplePredict, { options: undefined })).toEqual(['needs exactly 4 options (got undefined)']);
  });

  it('predict: two options that show the same picture', () => {
    // R2 L2 and L2 R2 are written differently and look the same.
    expect(reasonsFor(samplePredict, { sequence: 'R2 L2', options: ['R2 L2', 'R2', 'L2 R2', 'L2'] })).toEqual([
      'options 1 and 3 show the same picture',
    ]);
    expect(reasonsFor(samplePredict, { options: ['R', 'R F', 'R', 'R'] })).toEqual([
      'options 1 and 3 show the same picture',
      'options 1 and 4 show the same picture',
      'options 3 and 4 show the same picture',
    ]);
  });

  it('predict: no option shows what the sequence makes', () => {
    expect(reasonsFor(samplePredict, { options: ["F' R'", 'R F2', 'R', "L' F'"] })).toEqual([
      'no option shows the result of the sequence',
    ]);
    // A sequence remembered wrongly, with the options made for the right one.
    expect(reasonsFor(samplePredict, { sequence: "R F'" })).toEqual(['no option shows the result of the sequence']);
  });

  it('predict: a stored answer', () => {
    expect(reasonsFor(samplePredict, { answer: 2 })).toEqual([
      'a predict problem must not store which option is right; the engine finds it (remove "answer")',
    ]);
    expect(reasonsFor(samplePredict, { correctOption: 'B' })).toEqual([
      'a predict problem must not store which option is right; the engine finds it (remove "correctOption")',
    ]);
  });

  it('predict: a start, sequence or option that cannot be read, and a sequence with no moves', () => {
    expect(reasonsFor(samplePredict, { sequence: 'R M' })[0]).toMatch(/^start, sequence or options cannot be read: Invalid move "M"/);
    expect(reasonsFor(samplePredict, { options: ["F' R'", 'R F', 'x', "L' F'"] })[0]).toMatch(
      /^start, sequence or options cannot be read: Invalid move "x"/,
    );
    expect(reasonsFor(samplePredict, { start: { kind: 'state', stickers: 'UUU' } })[0]).toMatch(
      /^start, sequence or options cannot be read: A state needs 54 stickers/,
    );
    expect(reasonsFor(samplePredict, { sequence: ' ' })).toEqual(['the sequence has no moves']);
  });

  it('predict: a sequence that turns the same face twice in a row', () => {
    const sequence = "R R' F";
    expect(reasonsFor(samplePredict, { sequence, options: predictOptions(sequence, 1) })).toEqual([
      "the sequence turns the same face twice in a row (R R')",
    ]);
  });

  it('predict: a start that no real cube can reach', () => {
    const start = { kind: 'state', stickers: stateToString(buildEffect({ edgeFlips: ['UF'] }, { allowUnreachable: true })) } as const;
    expect(reasonsFor(samplePredict, { start, options: predictOptions(samplePredict.sequence, 1, resolveStartOf(start)) })).toEqual([
      `the start cannot be reached by turning a real cube: ${INVARIANT_RULE['edge-flip']}`,
    ]);
  });

  it('predict: a difficulty that breaks the rule for its sequence length', () => {
    expect(reasonsFor(samplePredict, { difficulty: 'Hard' })).toEqual([
      'difficulty is Hard but a sequence of 2 moves means Easy by the rule; change it or give the reason in difficultyNote',
    ]);
    expect(reasonsFor(samplePredict, { difficulty: 'Hard', difficultyNote: 'Harder than it looks.' })).toEqual([]);
    // Four moves are Medium, seven are Hard.
    const withLength = (sequence: string, difficulty: 'Easy' | 'Medium' | 'Hard') =>
      reasonsFor(samplePredict, { sequence, difficulty, options: predictOptions(sequence, 1) });
    expect(withLength("R F U' L", 'Medium')).toEqual([]);
    expect(withLength("R F U' L D B2 R'", 'Hard')).toEqual([]);
    expect(withLength("R F U' L", 'Easy')).toEqual([
      'difficulty is Easy but a sequence of 4 moves means Medium by the rule; change it or give the reason in difficultyNote',
    ]);
  });

  it('predict: missing provenance', () => {
    expect(reasonsFor(samplePredict, { provenance: { start: samplePredict.provenance.start } })).toEqual([
      'provenance is missing for "sequence"',
      'provenance is missing for "options"',
    ]);
  });

  // --- possible ---

  it('possible: a stored answer the checker does not agree with', () => {
    expect(reasonsFor(samplePossibleNo, { answer: 'possible' })).toEqual([
      `the stored answer is "possible", but the checker says this position cannot be reached: ${INVARIANT_RULE['permutation-parity']}`,
    ]);
    // One twisted corner breaks a different rule; one flipped edge and two swapped edges break two at once.
    const oneTwist = stateToString(buildEffect({ cornerTwists: { URF: 'clockwise' } }, { allowUnreachable: true }));
    expect(reasonsFor(samplePossibleNo, { position: oneTwist, answer: 'possible' })).toEqual([
      `the stored answer is "possible", but the checker says this position cannot be reached: ${INVARIANT_RULE['corner-twist']}`,
    ]);
    const two = stateToString(buildEffect({ edgeFlips: ['UF'], edgeCycles: [['UR', 'UL']] }, { allowUnreachable: true }));
    expect(reasonsFor(samplePossibleNo, { position: two, answer: 'possible' })).toEqual([
      `the stored answer is "possible", but the checker says this position cannot be reached: ${INVARIANT_RULE['edge-flip']}; ${INVARIANT_RULE['permutation-parity']}`,
    ]);
    // The other way round: a position that can be reached, stored as impossible.
    expect(reasonsFor(samplePossibleYes, { answer: 'impossible' })).toEqual([
      'the stored answer is "impossible", but the checker says this position can be reached by turning faces',
    ]);
  });

  it('possible: an answer that is neither possible nor impossible', () => {
    expect(reasonsFor(samplePossibleNo, { answer: 'maybe' })).toEqual(['answer must be "possible" or "impossible" (got "maybe")']);
    expect(reasonsFor(samplePossibleNo, { answer: undefined })).toEqual(['answer must be "possible" or "impossible" (got undefined)']);
  });

  it('possible: a reachable position must come with a solution that works', () => {
    expect(reasonsFor(samplePossibleYes, { referenceSolution: undefined, provenance: { position: samplePossibleYes.provenance.position } })).toEqual([
      'a possible position needs a reference solution that solves it',
    ]);
    expect(reasonsFor(samplePossibleYes, { referenceSolution: 'R U' })).toEqual(['the reference solution does not solve the position']);
    expect(reasonsFor(samplePossibleYes, { referenceSolution: 'R U x' })[0]).toMatch(/^the reference solution cannot be read: Invalid move "x"/);
    expect(reasonsFor(samplePossibleYes, { referenceSolution: `R R' ${samplePossibleYes.referenceSolution}` })).toEqual([
      "the reference solution turns the same face twice in a row (R R')",
    ]);
  });

  it('possible: an unreachable position cannot have a solution', () => {
    expect(
      reasonsFor(samplePossibleNo, {
        referenceSolution: 'R U',
        provenance: { ...samplePossibleNo.provenance, reference: { source: 'solver', note: 'x' } },
      }),
    ).toEqual(['an impossible position cannot have a reference solution']);
  });

  it('possible: a position that cannot be read, or that is not made of real pieces, or that is solved', () => {
    expect(reasonsFor(samplePossibleNo, { position: samplePossibleNo.position.slice(1) })).toEqual([
      'the position cannot be read: A state needs 54 stickers, got 53.',
    ]);
    // Two stickers of one corner exchanged: the right colours in mirror-image order, which no piece has.
    const [, right, front] = stickersOfPiece('URF');
    const mirrored = swapStickers(stateToString(solved), right, front);
    expect(reasonsFor(samplePossibleNo, { position: mirrored })).toEqual([
      'the position is not a cube put together from real pieces: the corner at URF shows U, F, R: the colours of the URF piece, but in mirror-image order',
    ]);
    expect(reasonsFor(samplePossibleYes, { position: stateToString(solved), referenceSolution: undefined, provenance: { position: samplePossibleYes.provenance.position } })).toEqual([
      'the position is the solved cube, so there is nothing to decide',
      'a possible position needs a reference solution that solves it',
    ]);
  });

  it('possible: no explanation, no difficulty note, missing provenance', () => {
    expect(reasonsFor(samplePossibleNo, { explanation: ' ' })).toEqual(['explanation is missing']);
    expect(reasonsFor(samplePossibleNo, { difficultyNote: undefined })).toEqual([
      'kind "possible" has no difficulty rule, so difficultyNote must say why this one is Medium',
    ]);
    expect(reasonsFor(samplePossibleNo, { provenance: {} })).toEqual(['provenance is missing for "position"']);
    expect(reasonsFor(samplePossibleYes, { provenance: { position: samplePossibleYes.provenance.position } })).toEqual([
      'provenance is missing for "reference"',
    ]);
  });

  // --- cycle ---

  it('cycle: a stored answer', () => {
    expect(reasonsFor(sampleCycle, { answer: 6 })).toEqual([
      'a cycle problem must not store its answer; it is computed from the sequence (remove "answer")',
    ]);
    expect(reasonsFor(sampleCycle, { order: 6, repeats: 6 })).toEqual([
      'a cycle problem must not store its answer; it is computed from the sequence (remove "order")',
      'a cycle problem must not store its answer; it is computed from the sequence (remove "repeats")',
    ]);
  });

  it('cycle: a sequence that cannot be read, has no moves, repeats a face, or does nothing', () => {
    expect(reasonsFor(sampleCycle, { sequence: 'R2 E2' })[0]).toMatch(/^the sequence cannot be read: Invalid move "E2"/);
    expect(reasonsFor(sampleCycle, { sequence: '' })).toEqual(['the sequence has no moves']);
    expect(reasonsFor(sampleCycle, { sequence: 'R2 U U' })).toEqual(['the sequence turns the same face twice in a row (U U)']);
    expect(reasonsFor(sampleCycle, { sequence: "R U U' R'" })).toEqual([
      "the sequence turns the same face twice in a row (U U')",
      'the sequence leaves the cube solved after one go, so there is nothing to count',
    ]);
    expect(reasonsFor(sampleCycle, { sequence: "R L R' L'" })).toEqual([
      'the sequence leaves the cube solved after one go, so there is nothing to count',
    ]);
  });

  it('cycle: no difficulty note, missing provenance', () => {
    expect(reasonsFor(sampleCycle, { difficultyNote: undefined })).toEqual([
      'kind "cycle" has no difficulty rule, so difficultyNote must say why this one is Easy',
    ]);
    expect(reasonsFor(sampleCycle, { provenance: {} })).toEqual(['provenance is missing for "sequence"']);
  });

  // --- the set ---

  it('the same question twice, for each kind', () => {
    const twin = <P extends Problem>(problem: P, changes: Partial<P> = {}) => ({ ...problem, id: `${problem.id}-twin`, number: problem.number + 50, ...changes });
    // predict: the same start and the same resulting picture, even with other options in another order.
    expect(validateSet([samplePredict, twin(samplePredict, { options: predictOptions(samplePredict.sequence, 1) })])).toEqual([
      { problemId: 'sample-predict-twin', reason: 'asks for the same picture from the same start as "sample-predict" (number 901)' },
    ]);
    const other = "F R'";
    expect(validateSet([samplePredict, twin(samplePredict, { sequence: other, options: predictOptions(other, 1) })])).toEqual([]);
    // possible: the same position.
    expect(validateSet([samplePossibleNo, twin(samplePossibleNo)])).toEqual([
      { problemId: 'sample-possible-no-twin', reason: 'shows the same position as "sample-possible-no" (number 903)' },
    ]);
    expect(validateSet([samplePossibleNo, samplePossibleYes])).toEqual([]);
    // cycle: a sequence that does the same thing, however it is written.
    expect(validateSet([sampleCycle, twin(sampleCycle, { sequence: "R2 U' D D' U'" })])).toEqual([
      { problemId: 'sample-cycle-twin', reason: 'has a sequence that does the same to the cube as the one in "sample-cycle" (number 904)' },
    ]);
    expect(validateSet([sampleCycle, twin(sampleCycle, { sequence: 'U2 R2' })])).toEqual([]);
    // Problems of different kinds are never duplicates of each other.
    expect(validateSet([...SAMPLE_PROBLEMS, getMatchProblem('undo-the-trigger')!])).toEqual([]);
  });

  // --- answers are computed ---

  it('the answer in the summary table is computed, never read from the problem', () => {
    expect(SAMPLE_PROBLEMS.map((p) => [p.id, computedAnswer(p)])).toEqual([
      ['sample-predict', 'option 2'],
      ['sample-possible-yes', 'possible'],
      ['sample-possible-no', 'impossible'],
      ['sample-cycle', '6'],
      ['sample-multi', '-'],
      ['sample-chain', '-'],
    ]);
    expect(summaryRow(sampleCycle)).toEqual({
      number: 904,
      id: 'sample-cycle',
      puzzle: '3x3',
      rating: 'Medium',
      kind: 'cycle',
      difficulty: 'Easy',
      tags: 'Cycles',
      bestKnownMoves: '-',
      provenOptimal: '-',
      constraints: '-',
      answer: '6',
    });
    // It follows the data, not a stored value: change the sequence and the answer changes with it.
    expect(computedAnswer({ ...sampleCycle, sequence: 'R' })).toBe('4');
    expect(computedAnswer({ ...samplePossibleNo, answer: 'possible' })).toBe('impossible');
    expect(computedAnswer({ ...samplePredict, options: predictOptions(samplePredict.sequence, 7) })).toBe('option 4');
    // A problem that cannot be read has no answer, and one of another kind has none to show.
    expect(computedAnswer({ ...sampleCycle, sequence: 'R x' })).toBe('?');
    expect(computedAnswer({ ...samplePredict, options: ['R', 'F', 'U', 'D'] })).toBe('?');
    expect(computedAnswer(getMatchProblem('undo-the-trigger')!)).toBe('-');
  });
});

describe('the dev-only samples', () => {
  it('are one of each new kind, with a second "possible" one so both answers can be tried', () => {
    expect(SAMPLE_PROBLEMS.map((p) => p.kind)).toEqual(['predict', 'possible', 'possible', 'cycle', 'multi', 'chain']);
    expect(SAMPLE_PROBLEMS.every((p) => p.id.startsWith('sample-') && p.title.startsWith('Sample: '))).toBe(true);
    expect(SAMPLE_PROBLEMS.filter(isAnswerProblem)).toHaveLength(4);
    expect(PROBLEMS.filter(isAnswerProblem)).toHaveLength(10);
  });

  it('are not problems: none is in the problem list, and their ids and numbers clash with nothing', () => {
    for (const sample of SAMPLE_PROBLEMS) {
      expect(PROBLEMS.some((p) => p.id === sample.id || p.number === sample.number), sample.id).toBe(false);
    }
    expect(validateSet([...PROBLEMS, ...SAMPLE_PROBLEMS])).toEqual([]);
  });

  it('predict: the options are the sequence and its three preferred mistakes, and the hints describe the right picture', () => {
    const { result, options, correct } = resolvePredict(samplePredict);
    expect([...samplePredict.options].sort()).toEqual(['R F', invert('R F'), mirror('R F'), 'R'].sort());
    expect(correct).toEqual([1]);
    expect(samplePredict.options[1]).toBe('R F');
    // The top face afterwards: a red row along the front edge and two green stickers above it on the right.
    const top = (state: CubeState) => stateToString(state).slice(0, 9);
    expect(top(result)).toBe('UUFUUFLLL');
    expect([COLOR_NAMES.U, COLOR_NAMES.F, COLOR_NAMES.L]).toEqual(['yellow', 'green', 'red']);
    expect(options.filter((state) => top(state) === top(result))).toHaveLength(1);
    // After R alone, three stickers on top are no longer yellow: a green column on the right.
    expect(top(applyMoves(solved, 'R'))).toBe('UUFUUFUUF');
  });

  it('possible: the positions are what the descriptions say, and the checker gives the reasons the explanations give', () => {
    const yes = resolvePossible(samplePossibleYes);
    expect(describeEffect(yes.position)).toEqual({
      cornerCycles: [],
      edgeCycles: [],
      cornerTwists: { UFL: 'clockwise', DRB: 'counterclockwise' },
      edgeFlips: [],
    });
    expect(yes.verdict).toMatchObject({ physical: true, reachable: true, cornerTwistSum: 0 });
    expect(isSolved(applyMoves(yes.position, samplePossibleYes.referenceSolution!))).toBe(true);

    const no = resolvePossible(samplePossibleNo);
    expect(describeEffect(no.position)).toEqual({ cornerCycles: [['URF', 'UFL']], edgeCycles: [], cornerTwists: {}, edgeFlips: [] });
    expect(no.verdict).toMatchObject({ physical: true, reachable: false, failed: ['permutation-parity'], cornerParity: 1, edgeParity: 0 });
    // What the explanation says about a quarter turn: an odd number of swaps of corners and of edges.
    for (const face of FACES) {
      expect(checkReachable(applyMoves(solved, face))).toMatchObject({ reachable: true, cornerParity: 1, edgeParity: 1 });
    }
  });

  it("possible: the solution of the reachable sample is the solver's", { timeout: 60_000 }, async () => {
    const solver = await getSolver();
    expect(await solver.solve(resolvePossible(samplePossibleYes).position)).toBe(samplePossibleYes.referenceSolution);
    // The solver refuses the unreachable one outright, so it can never hang on it.
    await expect(solver.solve(resolvePossible(samplePossibleNo).position)).rejects.toThrow();
  });

  it('cycle: the two ways of computing the answer agree, and the explanation ends on it', () => {
    const { after, order, cycles } = resolveCycle(sampleCycle as CycleProblem);
    expect(order).toBe(orderByRepeating(sampleCycle.sequence));
    expect(orderFromCycles(cycles)).toBe(order);
    expect(after).toEqual(applyMoves(solved, 'R2 U2'));
    const sentences = describeCycles(cycles);
    expect(sentences[sentences.length - 1]).toContain(`which is ${order}.`);
  });
});

describe('validation: written effects and commutators', () => {
  const tPerm = getMatchProblem('the-t-perm')!;
  const jPerm = getMatchProblem('the-j-perm')!;
  const aPerm = getMatchProblem('corner-cycle')!;
  const cornerCommutator = getMatchProblem('corner-commutator')!;

  it('accepts the problems the fixtures below are made from', () => {
    for (const problem of [tPerm, jPerm, aPerm, cornerCommutator]) expect(validateProblem(problem), problem.id).toEqual([]);
  });

  it('a start that is not the state its written effect builds', () => {
    // The T-perm's start with the J-perm's effect written next to it.
    expect(validateProblem({ ...tPerm, effect: { ...tPerm.effect!, effect: jPerm.effect!.effect } })).toEqual([
      'the start is not the state its written effect builds',
    ]);
    // An effect that is right about which pieces move but wrong about a twist.
    const sune = getMatchProblem('the-sune')!;
    const wrongTwist = { ...sune.effect!.effect, cornerTwists: { URF: 'clockwise', ULB: 'clockwise', UBR: 'clockwise' } } as const;
    expect(validateProblem({ ...sune, effect: { ...sune.effect!, effect: wrongTwist } })).toEqual([
      'the start is not the state its written effect builds',
    ]);
  });

  it('a remembered algorithm that is wrong fails against the effect-built start', () => {
    // The J-perm as it was first remembered, without its final U'.
    expect(validateProblem({ ...jPerm, referenceSolution: "R U R' F' R U R' U' R' F R2 U' R'", bestKnownMoves: 13 })).toEqual([
      'the reference solution does not take the start to the goal',
    ]);
    // The T-perm does not solve the J-perm's start, alike as the two cases are.
    expect(validateProblem({ ...jPerm, referenceSolution: tPerm.referenceSolution })).toEqual([
      'the reference solution does not take the start to the goal',
    ]);
  });

  it('a written effect with no words', () => {
    expect(validateProblem({ ...tPerm, effect: { ...tPerm.effect!, says: ' ' } })).toEqual([
      'effect: "says" must describe the effect in words',
    ]);
  });

  it('a written effect that cannot be built', () => {
    // One corner twisted alone: no real cube can show it.
    expect(validateProblem({ ...tPerm, effect: { ...tPerm.effect!, effect: { cornerTwists: { URF: 'clockwise' } } } })).toEqual([
      `the written effect cannot be built: This effect cannot happen on a real cube: ${INVARIANT_RULE['corner-twist']}.`,
    ]);
    // Two corners swapped and nothing else.
    expect(validateProblem({ ...tPerm, effect: { ...tPerm.effect!, effect: { cornerCycles: [['URF', 'UBR']] } } })).toEqual([
      `the written effect cannot be built: This effect cannot happen on a real cube: ${INVARIANT_RULE['permutation-parity']}.`,
    ]);
    // A piece that does not exist.
    expect(validateProblem({ ...tPerm, effect: { ...tPerm.effect!, effect: { edgeCycles: [['UL', 'UX']] } } })).toEqual([
      `the written effect cannot be built: "UX" is not an edge. Edges are: ${EDGE_NAMES.join(', ')}.`,
    ]);
  });

  it('a kind of effect that does not exist, or that the start is not', () => {
    expect(validateProblem({ ...tPerm, effect: { ...tPerm.effect!, shape: 'swap' as 'top-layer-permutation' } })).toEqual([
      `effect shape "swap" does not exist (known: ${Object.keys(EFFECT_SHAPES).join(', ')})`,
    ]);
    expect(validateProblem({ ...tPerm, effect: { ...tPerm.effect!, shape: 'two-edges-flipped' } })).toEqual([
      `the start is not of the kind "two-edges-flipped". It should be: ${EFFECT_SHAPES['two-edges-flipped'].says}`,
    ]);
    // Three corners cycling inside the top layer are not a cycle that leaves it.
    expect(validateProblem({ ...aPerm, effect: { ...aPerm.effect!, shape: 'corner-3-cycle-outside-top' } })).toEqual([
      `the start is not of the kind "corner-3-cycle-outside-top". It should be: ${EFFECT_SHAPES['corner-3-cycle-outside-top'].says}`,
    ]);
  });

  it('a commutator whose reference is not built from its parts', () => {
    expect(validateProblem({ ...cornerCommutator, commutator: { a: "R U R'", b: "D'" } })).toEqual([
      "the reference solution is not the commutator of its parts; that would be R U R' D' R U' R' D",
    ]);
    // A setup move that the reference does not have.
    expect(validateProblem({ ...cornerCommutator, commutator: { ...cornerCommutator.commutator!, setup: 'F' } })).toEqual([
      "the reference solution is not the commutator of its parts; that would be F R U R' D R U' R' D' F'",
    ]);
  });

  it('commutator parts that are missing or cannot be read', () => {
    expect(validateProblem({ ...cornerCommutator, commutator: { a: '', b: 'D' } })).toEqual([
      'the commutator parts cannot be read: parts a and b must both be given',
    ]);
    const reasons = validateProblem({ ...cornerCommutator, commutator: { a: 'M', b: 'D' } });
    expect(reasons).toHaveLength(1);
    expect(reasons[0]).toMatch(/^the commutator parts cannot be read: .*M/);
  });

  it('a commutator problem that does not say what its start is', () => {
    const reason = 'a commutator problem must build its start from a written effect and say what kind of effect it is';
    expect(validateProblem({ ...cornerCommutator, effect: undefined })).toEqual([reason]);
    expect(validateProblem({ ...cornerCommutator, effect: { ...cornerCommutator.effect!, shape: undefined } })).toEqual([reason]);
  });

  it('two problems with the same start are still caught as duplicates when the starts come from effects', () => {
    const clockwise = getMatchProblem('u-perm-clockwise')!;
    const other = getMatchProblem('u-perm-counterclockwise')!;
    expect(validateSet([clockwise, other])).toEqual([]);
    const twin = { ...other, start: clockwise.start, effect: clockwise.effect, referenceSolution: clockwise.referenceSolution };
    expect(validateSet([clockwise, twin])).toEqual([
      { problemId: 'u-perm-counterclockwise', reason: 'has the same start, goal and mask as "u-perm-clockwise" (number 38)' },
    ]);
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

  it('6. The Sune: the start is where the Sune played backwards leaves a solved cube', () => {
    const { problem, start } = byId('the-sune');
    expect(problem.referenceSolution).toBe("R U R' U R U2 R'");
    expect(start).toEqual(applyMoves(solved, "R U2 R' U' R U' R'"));
  });

  it('7. Corner Cycle: the rotation-free A-perm moves exactly three top corners', () => {
    const { problem, start } = byId('corner-cycle');
    expect(problem.referenceSolution).toBe("R' F R' B2 R F' R' B2 R2");
    // The A-perm played backwards: it makes this start from a solved cube.
    const scramble = invert(problem.referenceSolution);
    expect(start).toEqual(applyMoves(solved, scramble));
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
    // The T-perm itself makes this start from a solved cube, and solves it again.
    const scramble = problem.referenceSolution;
    expect(scramble).toBe("R U R' U' R' F R2 U' R' U' R U R' F'");
    expect(start).toEqual(applyMoves(solved, scramble));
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

describe('Build a tool batch (problems 6 to 8 and 34 to 43)', () => {
  // Problem 56 has the tag too, but belongs to the Hard batch and starts from a scramble.
  const batch = MATCH_PROBLEMS.filter((p) => p.tags.includes('Build a tool') && p.number <= 43);
  const caseOf = (id: string) => TOOL_CASES.find((c) => c.id === id)!;
  const startOf = (id: string) => byId(id).start;
  const referenceOf = (id: string) => getMatchProblem(id)!.referenceSolution;
  const after = (moves: string) => applyMoves(solved, moves);


  // The places of the top layer in clockwise order, seen from above. The move U is a clockwise
  // turn of the top, so it must carry each piece to the next place in these lists.
  const EDGES_CLOCKWISE = ['UF', 'UL', 'UB', 'UR'];
  const CORNERS_CLOCKWISE = ['URF', 'UFL', 'ULB', 'UBR'];
  /** Whether the pieces of a ring that moved each went to the next moved place clockwise. */
  const wentClockwise = (state: CubeState, ring: readonly string[]) => {
    const moved = ring.filter((piece) => positionOf(state, piece) !== piece);
    return moved.length > 0 && moved.every((piece, i) => positionOf(state, piece) === moved[(i + 1) % moved.length]);
  };
  const wentCounterclockwise = (state: CubeState, ring: readonly string[]) => wentClockwise(state, [...ring].reverse());

  it('has thirteen problems: three rebuilt and ten new, each starting from a written effect', () => {
    expect(batch.map((p) => [p.number, p.id])).toEqual([
      [6, 'the-sune'],
      [7, 'corner-cycle'],
      [8, 'the-t-perm'],
      [34, 'the-anti-sune'],
      [35, 'the-y-perm'],
      [36, 'the-j-perm'],
      [37, 'u-perm-counterclockwise'],
      [38, 'u-perm-clockwise'],
      [39, 'the-h-perm'],
      [40, 'the-z-perm'],
      [41, 'flip-two-edges'],
      [42, 'twist-two-corners'],
      [43, 'corner-commutator'],
    ]);
    for (const p of batch) {
      expect(p.tags, p.id).toEqual(['Build a tool']);
      expect(p.goal, p.id).toEqual({ kind: 'solved' });
      expect(p.mask, p.id).toBeUndefined();
      expect(p.constraints, p.id).toBeUndefined();
      // The start is written out, comes with its effect in words, and names the kind of effect it is.
      expect(p.start.kind, p.id).toBe('state');
      expect(p.effect!.says.length, p.id).toBeGreaterThan(100);
      expect(p.effect!.shape, p.id).toBeDefined();
      expect(p.provenance.start.source, p.id).toBe('constructed');
      expect(p.provenance.start.note, p.id).toContain('never from the reference solution');
      if (p.difficulty !== difficultyForMoves(p.bestKnownMoves)) expect(p.difficultyNote, p.id).toBeTruthy();
    }
    expect(Object.fromEntries(batch.map((p) => [p.id, `${p.bestKnownMoves} ${p.difficulty}`]))).toEqual({
      'the-sune': '7 Medium',
      'corner-cycle': '9 Medium',
      'the-t-perm': '14 Medium',
      'the-anti-sune': '7 Medium',
      'the-y-perm': '17 Hard',
      'the-j-perm': '14 Medium',
      'u-perm-counterclockwise': '11 Medium',
      'u-perm-clockwise': '11 Medium',
      'the-h-perm': '10 Medium',
      'the-z-perm': '16 Hard',
      'flip-two-edges': '17 Hard',
      'twist-two-corners': '13 Medium',
      'corner-commutator': '8 Medium',
    });
    // Only the two 7-move ones are short enough to be proven; the three that depart from the rule say why.
    expect(batch.filter((p) => p.provenOptimal).map((p) => p.id)).toEqual(['the-sune', 'the-anti-sune']);
    expect(batch.filter((p) => p.difficultyNote).map((p) => p.id)).toEqual(['the-sune', 'the-anti-sune', 'corner-commutator']);
  });

  it('every start is exactly what its written effect builds, and is of the kind it names', () => {
    for (const p of batch) {
      const { start } = resolveProblem(p);
      expect(stateToString(start), p.id).toBe(stateToString(buildEffect(p.effect!.effect)));
      expect(EFFECT_SHAPES[p.effect!.shape!].test(start), p.id).toBe(true);
      expect(checkReachable(start).reachable, p.id).toBe(true);
    }
    expect(Object.fromEntries(batch.map((p) => [p.id, p.effect!.shape]))).toEqual({
      'the-sune': 'three-corners-twisted',
      'corner-cycle': 'top-layer-permutation',
      'the-t-perm': 'top-layer-permutation',
      'the-anti-sune': 'three-corners-twisted',
      'the-y-perm': 'top-layer-permutation',
      'the-j-perm': 'top-layer-permutation',
      'u-perm-counterclockwise': 'top-layer-permutation',
      'u-perm-clockwise': 'top-layer-permutation',
      'the-h-perm': 'top-layer-permutation',
      'the-z-perm': 'top-layer-permutation',
      'flip-two-edges': 'two-edges-flipped',
      'twist-two-corners': 'two-corners-twisted',
      'corner-commutator': 'corner-3-cycle-outside-top',
    });
  });

  it('the rebuild changed no start: 6, 7 and 8 start exactly where their old scrambles put them', () => {
    // Before Step 8 these three starts were written as scrambles made from the algorithms themselves.
    const oldScrambles = {
      'the-sune': "R U2 R' U' R U' R'",
      'corner-cycle': "R2 B2 R F R' B2 R F' R",
      'the-t-perm': "R U R' U' R' F R2 U' R' U' R U R' F'",
    };
    expect(oldScrambles['corner-cycle']).toBe(invert("R' F R' B2 R F' R' B2 R2"));
    for (const [id, scramble] of Object.entries(oldScrambles)) expect(startOf(id), id).toEqual(after(scramble));
  });

  it('the record of what was tried is true: each remembered sequence solves or fails as recorded', () => {
    expect(TOOL_CASES.map((c) => c.id)).toEqual(batch.map((p) => p.id));
    for (const toolCase of TOOL_CASES) {
      const start = startOf(toolCase.id);
      for (const candidate of toolCase.remembered) {
        const label = `${toolCase.id}: ${candidate.name}`;
        expect(isSolved(applyMoves(start, candidate.sequence)), label).toBe(candidate.outcome === 'solves');
        if (candidate.repair) {
          expect(candidate.outcome, label).toBe('fails');
          expect(repairsThatWork(start, candidate.sequence), label).toContainEqual(candidate.repair);
        }
      }
      // The reference is the shortest of what was remembered and works, as remembered or repaired.
      const usable = toolCase.remembered.flatMap((c) => (c.outcome === 'solves' ? [c.sequence] : c.repair ? [c.repair.sequence] : []));
      const problem = getMatchProblem(toolCase.id)!;
      if (toolCase.remembered.length > 0) {
        expect(usable, toolCase.id).toContain(problem.referenceSolution);
        expect(problem.bestKnownMoves, toolCase.id).toBe(Math.min(...usable.map((moves) => countMoves(moves))));
      } else {
        // Nothing was remembered: the reference is built from a searched part, or is the solver's.
        expect(toolCase.parts!.length, toolCase.id).toBeGreaterThan(0);
        expect(['constructed', 'solver'], toolCase.id).toContain(problem.provenance.reference.source);
      }
    }
    expect(TOOL_CASES.filter((c) => c.remembered.length === 0).map((c) => c.id)).toEqual(['flip-two-edges', 'twist-two-corners']);
  });

  it("the corrections: the J-perm needed its final U', and the Z-perm a final U2", () => {
    // J-perm: as first remembered it leaves the cube solved except that the top is a quarter turn off.
    const jRemembered = "R U R' F' R U R' U' R' F R2 U' R'";
    expect(applyMoves(startOf('the-j-perm'), jRemembered)).toEqual(after('U'));
    expect(repairsThatWork(startOf('the-j-perm'), jRemembered)).toEqual([{ what: "U' added after", sequence: `${jRemembered} U'` }]);
    expect(referenceOf('the-j-perm')).toBe(`${jRemembered} U'`);
    // The other J-perm is for the mirror-image case, and its mirror image is this very sequence.
    expect(mirror("L' U' L F L' U' L U L F' L2 U L U")).toBe(referenceOf('the-j-perm'));

    // Z-perm: as remembered it leaves the top half a turn off.
    const zRemembered = "R U R' U R' U' R' U R U' R' U' R2 U R";
    expect(applyMoves(startOf('the-z-perm'), zRemembered)).toEqual(after('U2'));
    expect(referenceOf('the-z-perm')).toBe(`${zRemembered} U2`);
    // The other remembered version needs a quarter turn before and after, which is one move longer.
    const zOther = "R' U' R U' R U R U' R' U R U R2 U' R'";
    expect(isSolved(applyMoves(startOf('the-z-perm'), zOther))).toBe(false);
    expect(isSolved(applyMoves(startOf('the-z-perm'), `U ${zOther} U`))).toBe(true);
    expect(countMoves(`U ${zOther} U`)).toBe(17);
  });

  it('mirror: left and right trade places and every turn goes the other way', () => {
    expect(mirror("R U' L2 F B' D")).toBe("L' U R2 F' B D'");
    expect(mirror(mirror(referenceOf('the-y-perm')))).toBe(referenceOf('the-y-perm'));
    // A mirrored sequence does the mirror-image job: the mirrored Sune twists three top corners the other way.
    const twists = (moves: string) => Object.values(describeEffect(after(moves)).cornerTwists ?? {});
    expect(twists(referenceOf('the-sune'))).toEqual(['clockwise', 'clockwise', 'clockwise']);
    expect(twists(mirror(referenceOf('the-sune')))).toEqual(['counterclockwise', 'counterclockwise', 'counterclockwise']);
  });

  it("no reference is longer than the cubejs solver's solution, and for 42 the solver's solution is the reference", { timeout: 60_000 }, async () => {
    const solver = await getSolver();
    for (const p of batch) {
      const fromSolver = await solver.solve(resolveProblem(p).start);
      expect(countMoves(fromSolver), p.id).toBeGreaterThanOrEqual(p.bestKnownMoves);
      if (p.provenance.reference.source === 'solver') expect(p.referenceSolution, p.id).toBe(fromSolver);
    }
    expect(batch.filter((p) => p.provenance.reference.source === 'solver').map((p) => p.id)).toEqual(['twist-two-corners']);
  });

  it('clockwise and counterclockwise mean what the move U says they mean', () => {
    // U turns the top clockwise, seen from above: front to left, left to back, and so on.
    for (const ring of [EDGES_CLOCKWISE, CORNERS_CLOCKWISE]) {
      ring.forEach((piece, i) => expect(positionOf(after('U'), piece)).toBe(ring[(i + 1) % 4]));
      expect(wentClockwise(after('U'), ring)).toBe(true);
      expect(wentCounterclockwise(after("U'"), ring)).toBe(true);
      expect(wentClockwise(after("U'"), ring)).toBe(false);
    }
    // A clockwise twist of a top corner carries its top sticker to the next face round, clockwise
    // as seen looking at that corner: at the front right, from the top to the right-hand face.
    const twisted = buildEffect({ cornerTwists: { URF: 'clockwise', UBR: 'counterclockwise' } });
    expect(faceShowing(twisted, 'URF', 'U')).toBe('R');
    expect(faceShowing(twisted, 'UBR', 'U')).toBe('R');
  });

  it('the starts go round the way their descriptions say', () => {
    // 6: three edges clockwise. 34: the same three counterclockwise. 7: three corners counterclockwise.
    expect(wentClockwise(startOf('the-sune'), EDGES_CLOCKWISE)).toBe(true);
    expect(getMatchProblem('the-sune')!.effect!.says).toContain('Three top edges have gone round clockwise');
    expect(wentCounterclockwise(startOf('the-anti-sune'), EDGES_CLOCKWISE)).toBe(true);
    expect(getMatchProblem('the-anti-sune')!.effect!.says).toContain('Three top edges have gone round counterclockwise');
    expect(wentCounterclockwise(startOf('corner-cycle'), CORNERS_CLOCKWISE)).toBe(true);
    expect(getMatchProblem('corner-cycle')!.effect!.says).toContain('three top corners have gone round counterclockwise');
    // In each the fourth piece of the ring stays: the front edge, the front edge, the front-left corner.
    expect(notHome(startOf('the-sune'), EDGES_CLOCKWISE)).not.toContain('UF');
    expect(notHome(startOf('the-anti-sune'), EDGES_CLOCKWISE)).not.toContain('UF');
    expect(notHome(startOf('corner-cycle'), CORNERS_CLOCKWISE)).toEqual(['URF', 'ULB', 'UBR']);
  });

  it('34. The Anti-Sune: a different problem from the Sune, and each undoes the other', () => {
    const sune = referenceOf('the-sune');
    const antiSune = referenceOf('the-anti-sune');
    expect(antiSune).toBe(invert(sune));
    expect(startOf('the-anti-sune')).not.toEqual(startOf('the-sune'));
    expect(isSolved(applyMoves(startOf('the-anti-sune'), sune))).toBe(false);
    expect(isSolved(applyMoves(startOf('the-sune'), antiSune))).toBe(false);
    // The description: this is the position the Sune leaves behind on a solved cube.
    expect(startOf('the-anti-sune')).toEqual(after(sune));
    // Three corners twisted clockwise and the back-right one yellow up; in the Sune's own start,
    // three counterclockwise and the front-left one yellow up. (Twist 1 is clockwise, 2 counterclockwise.)
    const topTwists = (id: string) => toCubies(startOf(id)).corners.slice(0, 4).map((c, i) => `${CORNER_NAMES[i]} ${c.twist}`);
    expect(topTwists('the-anti-sune')).toEqual(['URF 1', 'UFL 1', 'ULB 1', 'UBR 0']);
    expect(topTwists('the-sune')).toEqual(['URF 2', 'UFL 0', 'ULB 2', 'UBR 2']);
    const yellowUp = (id: string) => CORNERS_CLOCKWISE.filter((position) => startOf(id)[stickersOfPiece(position)[0]] === 'U');
    expect(yellowUp('the-anti-sune')).toEqual(['UBR']);
    expect(yellowUp('the-sune')).toEqual(['UFL']);
    // The hint: the Sune ends with R', so this begins with R, and the U2 stays a U2.
    expect(sune.endsWith("U2 R'")).toBe(true);
    expect(antiSune.startsWith('R U2')).toBe(true);
    // Both are proven shortest, and both are Medium for the same written reason.
    expect(getMatchProblem('the-anti-sune')!.difficultyNote).toContain('like the Sune in problem 6');
  });

  it('35. The Y-Perm: its first nine moves stay in the top layer and leave it worse than before', () => {
    const { start, reference } = byId('the-y-perm');
    expect(notHome(start, TOP_LAYER)).toEqual(['URF', 'ULB', 'UL', 'UB']);
    expect(formatMoves(reference.slice(0, 9))).toBe("F R U' R' U' R U R' F'");
    expect(getMatchProblem('the-y-perm')!.hints.firstSteps).toContain("F R U' R' U' R U R' F'");
    const partWay = applyMoves(start, reference.slice(0, 9));
    expect(notHome(partWay, FIRST_TWO_LAYERS)).toEqual([]);
    expect(notHome(partWay, TOP_LAYER).length).toBeGreaterThan(4);
    // It only swaps, so doing it twice changes nothing.
    expect(isSolved(applyMoves(after(referenceOf('the-y-perm')), referenceOf('the-y-perm')))).toBe(true);
  });

  it('36. The J-Perm: the left side of the top stays, and it opens like the T-perm', () => {
    const { start, reference } = byId('the-j-perm');
    expect(notHome(start, TOP_LAYER)).toEqual(['URF', 'UBR', 'UR', 'UF']);
    expect(notHome(start, ['UFL', 'UL', 'ULB'])).toEqual([]);
    expect(formatMoves(reference.slice(0, 8))).toBe("R U R' F' R U R' U'");
    expect(getMatchProblem('the-j-perm')!.hints.firstSteps).toContain("R U R' F' R U R' U'");
    expect(referenceOf('the-t-perm').startsWith("R U R'")).toBe(true);
    // Its last move only turns the top back into line.
    expect(formatMoves(reference.slice(-1))).toBe("U'");
    expect(applyMoves(start, reference.slice(0, -1))).toEqual(after('U'));
  });

  it('37 and 38. The two U-perms: different problems that go opposite ways round', () => {
    const counter = getMatchProblem('u-perm-counterclockwise')!;
    const clock = getMatchProblem('u-perm-clockwise')!;
    expect(startOf(counter.id)).not.toEqual(startOf(clock.id));
    expect(isSolved(applyMoves(startOf(counter.id), clock.referenceSolution))).toBe(false);
    expect(isSolved(applyMoves(startOf(clock.id), counter.referenceSolution))).toBe(false);
    // Each is named for the way its sequence takes the edges; its start has gone the other way.
    expect(wentCounterclockwise(after(counter.referenceSolution), EDGES_CLOCKWISE)).toBe(true);
    expect(wentClockwise(startOf(counter.id), EDGES_CLOCKWISE)).toBe(true);
    expect(wentClockwise(after(clock.referenceSolution), EDGES_CLOCKWISE)).toBe(true);
    expect(wentCounterclockwise(startOf(clock.id), EDGES_CLOCKWISE)).toBe(true);
    // The texts say which way.
    expect(counter.title).toBe('U-Perm: Counterclockwise');
    expect(counter.description).toContain('they have gone round clockwise');
    expect(counter.description).toContain('Send them back round, counterclockwise.');
    expect(counter.effect!.says).toContain('three top edges have gone round clockwise');
    expect(clock.title).toBe('U-Perm: Clockwise');
    expect(clock.description).toContain('they have gone round counterclockwise');
    expect(clock.description).toContain('Send them back round, clockwise.');
    expect(clock.effect!.says).toContain('three top edges have gone round counterclockwise');
    // The same three edges in both; the back edge and every corner stay.
    for (const p of [counter, clock]) expect(notHome(startOf(p.id), TOP_LAYER), p.id).toEqual(['UR', 'UF', 'UL']);
    // Only R and U are turned; one is the other played backwards; one done twice is the other done once.
    for (const p of [counter, clock]) expect(parseMoves(p.referenceSolution).every((move) => 'RU'.includes(move.face)), p.id).toBe(true);
    expect(clock.referenceSolution).toBe(invert(counter.referenceSolution));
    expect(after(`${counter.referenceSolution} ${counter.referenceSolution}`)).toEqual(after(clock.referenceSolution));
    expect(counter.referenceSolution.startsWith("R U' R U R U ")).toBe(true);
    expect(counter.hints.firstSteps).toContain("R U' R U R U.");
    expect(clock.referenceSolution.startsWith("R2 U R U R' U' ")).toBe(true);
    expect(clock.hints.firstSteps).toContain("R2 U R U R' U'.");
  });

  it('39. The H-Perm: each half swaps one pair of top edges, and the second half undoes the damage of the first', () => {
    expect(referenceOf('the-h-perm')).toBe("L R U2 L' R' F' B' U2 F B");
    const first = describeEffect(after("L R U2 L' R'"));
    const second = describeEffect(after("F' B' U2 F B"));
    expect(swaps(first.edgeCycles)).toEqual(['BL-FR', 'UB-UF']);
    expect(swaps(second.edgeCycles)).toEqual(['BL-FR', 'UL-UR']);
    // The other pieces each half swaps are the same ones, so two halves put them back.
    expect(swaps(first.cornerCycles)).toEqual(['DBL-DFR', 'ULB-URF']);
    expect(swaps(second.cornerCycles)).toEqual(swaps(first.cornerCycles));
    expect([first, second].every((e) => Object.keys(e.cornerTwists ?? {}).length + (e.edgeFlips ?? []).length === 0)).toBe(true);
    // The nudge: a half turn of the top swaps the same edges but takes the corners along.
    const halfTurn = describeEffect(after('U2'));
    expect(swaps(halfTurn.edgeCycles)).toEqual(['UB-UF', 'UL-UR']);
    expect(swaps(halfTurn.cornerCycles)).toHaveLength(2);
    expect(swaps(describeEffect(startOf('the-h-perm')).edgeCycles)).toEqual(['UB-UF', 'UL-UR']);
    expect(describeEffect(startOf('the-h-perm')).cornerCycles).toEqual([]);
  });

  it('40. The Z-Perm: only R and U, and the last move only turns the top back into line', () => {
    const { start, reference } = byId('the-z-perm');
    expect(swaps(describeEffect(start).edgeCycles)).toEqual(['UB-UL', 'UF-UR']);
    expect(describeEffect(start).cornerCycles).toEqual([]);
    expect(reference.every((move) => 'RU'.includes(move.face))).toBe(true);
    expect(formatMoves(reference.slice(0, 8))).toBe("R U R' U R' U' R' U");
    expect(getMatchProblem('the-z-perm')!.hints.firstSteps).toContain("R U R' U R' U' R' U.");
    expect(formatMoves(reference.slice(-1))).toBe('U2');
    expect(applyMoves(start, reference.slice(0, -1))).toEqual(after('U2'));
  });

  it('41. Flip Two Edges: the searched part flips one top edge, and the commutator spends it twice', { timeout: 60_000 }, () => {
    const problem = getMatchProblem('flip-two-edges')!;
    const start = startOf(problem.id);
    const [part] = caseOf(problem.id).parts!;
    // The start: the front and back top edges show their side colour on top and yellow on the side.
    expect(notHome(start, [...TOP_LAYER, ...FIRST_TWO_LAYERS])).toEqual(['UF', 'UB']);
    expect([positionOf(start, 'UF'), faceShowing(start, 'UF', 'U')]).toEqual(['UF', 'F']);
    expect([positionOf(start, 'UB'), faceShowing(start, 'UB', 'U')]).toEqual(['UB', 'B']);
    // The part does its job in 8 moves, and nothing of 6 moves or fewer does. The search that found
    // it goes two moves deeper than that, which takes too long for this file: `npm run tool-problems`
    // re-runs it and fails if its answer is not this sequence or if anything of 7 moves turns up.
    const target = buildEffect(part.topLayerEffect, { allowUnreachable: true });
    expect(matchesGoal(after(part.found), target, piecesMask(TOP_LAYER))).toBe(true);
    expect(parseMoves(part.found)).toHaveLength(8);
    expect(part.noneWithin).toBe(7);
    expect(findShortestSolution(solved, target, piecesMask(TOP_LAYER), 6)).toBeNull();
    // On a solved cube it flips the front top edge, leaves the rest of the top layer, and wrecks the layers below.
    expect(notHome(after(part.found), TOP_LAYER)).toEqual(['UF']);
    expect(faceShowing(after(part.found), 'UF', 'U')).toBe('F');
    expect(notHome(after(part.found), FIRST_TWO_LAYERS).length).toBeGreaterThan(6);
    // The reference: the part, a half turn of the top, the part undone, the half turn undone.
    const whole = commutator(part.found, 'U2');
    expect(whole).toBe(`${part.found} U2 ${invert(part.found)} U2`);
    expect(parseMoves(whole)).toHaveLength(18);
    // Its last two turns are both of the top (U' then U2) and merge into one U: 17 moves.
    expect(whole.endsWith("L' U' U2")).toBe(true);
    expect(problem.referenceSolution).toBe(simplify(whole));
    expect(problem.referenceSolution.endsWith("L' U")).toBe(true);
    expect(problem.bestKnownMoves).toBe(17);
    expect(problem.hints.firstSteps).toContain(part.found);
    expect(problem.provenance.reference.note).toContain(part.found);
    // Half way, after the part and the half turn, the flipped edge has gone to the back and the other is at the front.
    const halfWay = applyMoves(start, `${part.found} U2`);
    expect(positionOf(halfWay, 'UF')).toBe('UB');
    expect(home(applyMoves(halfWay, 'U2'), 'UF')).toBe(true);
  });

  it('42. Twist Two Corners: the reference is the solver\'s; the hints build a commutator one move longer', () => {
    const problem = getMatchProblem('twist-two-corners')!;
    const start = startOf(problem.id);
    const [part] = caseOf(problem.id).parts!;
    // The start: both right-hand top corners are in place, twisted opposite ways.
    expect(notHome(start, [...TOP_LAYER, ...FIRST_TWO_LAYERS])).toEqual(['URF', 'UBR']);
    expect(toCubies(start).corners[cornerIndex('URF')]).toEqual({ piece: cornerIndex('URF'), twist: 1 });
    expect(toCubies(start).corners[cornerIndex('UBR')]).toEqual({ piece: cornerIndex('UBR'), twist: 2 });
    // The part is what the search returns, and nothing shorter does the job.
    const target = buildEffect(part.topLayerEffect, { allowUnreachable: true });
    expect(findShortestSolution(solved, target, piecesMask(TOP_LAYER), part.noneWithin)).toBeNull();
    expect(formatMoves(findShortestSolution(solved, target, piecesMask(TOP_LAYER), part.noneWithin + 1)!)).toBe(part.found);
    // On a solved cube it twists the front-right top corner counterclockwise and leaves the rest of the top layer.
    expect(notHome(after(part.found), TOP_LAYER)).toEqual(['URF']);
    expect(toCubies(after(part.found)).corners[cornerIndex('URF')]).toEqual({ piece: cornerIndex('URF'), twist: 2 });
    // The story in the hints: the part untwists the first corner; U brings the second into the same
    // spot; the part undone untwists that one too and repairs the layers below; U' turns the top back.
    const built = commutator(part.found, 'U');
    expect(built).toBe("R2 B R B' D2 R U R' D2 B R' B' R2 U'");
    const afterPart = applyMoves(start, part.found);
    expect(home(afterPart, 'URF')).toBe(true);
    expect(toCubies(applyMoves(afterPart, 'U')).corners[cornerIndex('URF')]).toEqual({ piece: cornerIndex('UBR'), twist: 2 });
    expect(isSolved(applyMoves(start, built))).toBe(true);
    expect(countMoves(built)).toBe(14);
    expect(problem.bestKnownMoves).toBe(13);
    expect(problem.hints.firstSteps).toContain(part.found);
    expect(problem.hints.firstSteps).toContain('14 moves');
    expect(problem.provenance.reference.note).toContain(built);
    expect(problem.provenance.reference.source).toBe('solver');
  });

  it('43. Corner Commutator: generated from its parts, three corners cycle, one of them in the top layer', () => {
    const problem = getMatchProblem('corner-commutator')!;
    const { start, goal, mask } = byId(problem.id);
    expect(problem.commutator).toEqual({ a: "R U R'", b: 'D' });
    expect(problem.referenceSolution).toBe("R U R' D R U' R' D'");
    expect(problem.referenceSolution).toBe(commutator(problem.commutator!.a, problem.commutator!.b));
    expect(problem.effect!.shape).toBe('corner-3-cycle-outside-top');
    // The cycle the effect describes: top front right -> bottom front left -> bottom front right -> top front right.
    expect(notHome(start, [...TOP_LAYER, ...FIRST_TWO_LAYERS])).toEqual(['URF', 'DFR', 'DLF']);
    expect(['URF', 'DLF', 'DFR'].map((piece) => positionOf(start, piece))).toEqual(['DLF', 'DFR', 'URF']);
    // How they are turned: white down at the bottom front right; yellow facing the front at the
    // bottom front left; white facing right on top.
    expect(faceShowing(start, 'DLF', 'D')).toBe('D');
    expect(faceShowing(start, 'URF', 'U')).toBe('F');
    expect(faceShowing(start, 'DFR', 'D')).toBe('R');
    expect([COLOR_NAMES.U, COLOR_NAMES.D]).toEqual(['yellow', 'white']);
    // The hints: A changes one piece of the bottom layer only, and B turns the bottom layer and nothing else.
    expect(notHome(after(problem.commutator!.a), FIRST_LAYER)).toEqual(['DFR']);
    expect(notHome(after(problem.commutator!.b), [...TOP_LAYER, ...MIDDLE_EDGES])).toEqual([]);
    expect(problem.hints.firstSteps).toContain("A = R U R'");
    // Eight moves is the fewest: no sequence of seven or fewer solves it. That is one move
    // further than validation goes, so the problem does not claim provenOptimal.
    expect(findShortestSolution(start, goal, mask, 7)).toBeNull();
    expect(problem.provenOptimal).toBeUndefined();
    expect(PROVABLE_MOVES).toBe(7);
  });
});

describe('New formats batch (problems 44 to 53)', () => {
  const batch = PROBLEMS.filter((p) => p.number >= 44 && p.number <= 53);
  const predicts = batch.filter((p): p is PredictProblem => p.kind === 'predict');
  const possibles = batch.filter((p): p is PossibleProblem => p.kind === 'possible');
  const cycles = batch.filter((p): p is CycleProblem => p.kind === 'cycle');
  const predict = (id: string) => resolvePredict(predicts.find((p) => p.id === id)!);
  const possible = (id: string) => resolvePossible(possibles.find((p) => p.id === id)!);
  const cycle = (id: string) => resolveCycle(cycles.find((p) => p.id === id)!);
  const after = (moves: string) => applyMoves(solved, moves);

  // --- Reading a picture ---
  /** A row of a face as three letters, as the unfolded picture shows it. Row 0 is the top one. */
  const row = (state: CubeState, face: Face, r: number) => [0, 1, 2].map((c) => state[stickerIndex(face, r, c)]).join('');
  /** A column of a face as three letters, top to bottom. Column 0 is the left one. */
  const column = (state: CubeState, face: Face, c: number) => [0, 1, 2].map((r) => state[stickerIndex(face, r, c)]).join('');
  /** How many stickers are not where a solved cube has them. */
  const changed = (state: CubeState) => state.filter((color, i) => color !== solved[i]).length;
  /** The top corners that still show yellow on top. */
  const yellowTopCorners = (state: CubeState) => ['URF', 'UFL', 'ULB', 'UBR'].filter((place) => state[stickersOfPiece(place)[0]] === 'U');
  /** The groups of a cycle structure as "corner 5 turned", sorted. */
  const groups = (id: string) => cycle(id).cycles.map((c) => `${c.kind} ${c.places.length}${c.turned ? ' turned' : ''}`).sort();
  const piecesIn = (id: string) => cycle(id).cycles.reduce((sum, c) => sum + c.places.length, 0);

  it('has ten problems: four predict, three possible, three cycle', () => {
    expect(batch.map((p) => `${p.number} ${p.id}: ${p.kind}, ${p.difficulty}`)).toEqual([
      '44 after-two-half-turns: predict, Easy',
      '45 after-the-trigger: predict, Medium',
      '46 after-five-turns: predict, Medium',
      '47 after-the-sune: predict, Hard',
      '48 one-twisted-corner: possible, Easy',
      '49 two-flipped-edges: possible, Medium',
      '50 two-swapped-edges: possible, Medium',
      '51 repeat-the-trigger: cycle, Medium',
      '52 repeat-two-turns: cycle, Hard',
      '53 repeat-five-turns: cycle, Hard',
    ]);
    for (const p of predicts) expect(p.tags, p.id).toEqual(['Visualize']);
    for (const p of possibles) expect(p.tags, p.id).toEqual(['Impossible or not?']);
    for (const p of cycles) expect(p.tags, p.id).toEqual(['Cycles']);
    expect(batch.every(isAnswerProblem)).toBe(true);
    // The three tags are in use for the first time, so the list and the gallery now offer them.
    const newTags = ['Visualize', 'Impossible or not?', 'Cycles'] as const;
    for (const tag of newTags) {
      expect(ALL_TAGS, tag).toContain(tag);
      expect(PROBLEMS.filter((p) => p.number < 44 && p.tags.includes(tag)), tag).toEqual([]);
    }
  });

  // --- predict ---

  it('predict: the sequences and options are exactly what the recipes give', () => {
    expect(PREDICT_RECIPES.map((r) => r.id)).toEqual(predicts.map((p) => p.id));
    for (const recipe of PREDICT_RECIPES) {
      const problem = predicts.find((p) => p.id === recipe.id)!;
      expect(problem.sequence, recipe.id).toBe(recipe.sequence);
      expect(problem.options, recipe.id).toEqual(predictOptions(recipe.sequence, recipe.seed));
      expect(problem.start, recipe.id).toEqual({ kind: 'scramble', moves: '' });
      expect(problem.provenance.options.note, recipe.id).toContain(`seed ${recipe.seed} `);
    }
    // Written out, so that a change to the option builder cannot change a problem unnoticed.
    expect(Object.fromEntries(predicts.map((p) => [p.id, p.options]))).toEqual({
      'after-two-half-turns': ['L2', 'R2', 'R2 L', 'R2 L2'],
      'after-the-trigger': ["R U R' U'", "U R U' R'", "R U R'", "L' U' L U"],
      'after-five-turns': ["F R U R'", "U R U' R' F'", "F R U R' U'", "F' L' U' L U"],
      'after-the-sune': ["R U2 R' U' R U' R'", "R U R' U R U2 R'", "R U R' U R U2", "L' U' L U' L' U2 L"],
    });
  });

  it('predict: the right picture is in a different place in each problem, and difficulty follows the number of moves', () => {
    expect(predicts.map((p) => 'ABCD'[resolvePredict(p).correct[0]])).toEqual(['D', 'A', 'C', 'B']);
    expect(predicts.map((p) => [parseMoves(p.sequence).length, p.difficulty, expectedDifficulty(p)])).toEqual([
      [2, 'Easy', 'Easy'],
      [4, 'Medium', 'Medium'],
      [5, 'Medium', 'Medium'],
      [7, 'Hard', 'Hard'],
    ]);
    for (const p of predicts) expect(p.difficultyNote, p.id).toBeUndefined();
  });

  it('predict: every wrong option is one of the listed mistakes, as its provenance says', () => {
    const mistakes = (p: PredictProblem) => {
      const { correct } = resolvePredict(p);
      return p.options.flatMap((option, i) => (correct.includes(i) ? [] : [predictCandidates(p.sequence).find((c) => c.moves === option)!.what]));
    };
    const usual = ['the sequence played backwards', 'the sequence without its last move', 'the mirror image of the sequence'];
    expect(mistakes(predicts[1]).sort()).toEqual([...usual].sort());
    expect(mistakes(predicts[2]).sort()).toEqual([...usual].sort());
    expect(mistakes(predicts[3]).sort()).toEqual([...usual].sort());
    // R2 L2 backwards or mirrored is the same picture, so two other mistakes stand in.
    expect(after(invert('R2 L2'))).toEqual(after('R2 L2'));
    expect(after(mirror('R2 L2'))).toEqual(after('R2 L2'));
    expect(mistakes(predicts[0]).sort()).toEqual([
      'the sequence with move 2 made a quarter turn',
      'the sequence without its last move',
      'the sequence without move 1',
    ]);
  });

  it('44. After Two Half Turns: four faces keep their colour only down the middle, with the opposite colour beside it', () => {
    const { result, options, problem } = predict('after-two-half-turns');
    const columns = (state: CubeState, face: Face) => [0, 1, 2].map((c) => column(state, face, c));
    for (const face of ['U', 'D', 'F', 'B'] as const) {
      const opposite = OPPOSITE_FACE[face];
      expect(columns(result, face), face).toEqual([opposite.repeat(3), face.repeat(3), opposite.repeat(3)]);
    }
    // White beside yellow on top, blue beside green in front; right and left faces one colour.
    expect([COLOR_NAMES.U, COLOR_NAMES.D, COLOR_NAMES.F, COLOR_NAMES.B]).toEqual(['yellow', 'white', 'green', 'blue']);
    for (const face of ['R', 'L'] as const) expect(columns(result, face)).toEqual([face.repeat(3), face.repeat(3), face.repeat(3)]);
    // What each turn does alone: R2 swaps right-hand columns with the opposite face, L2 the left-hand ones.
    expect(columns(after('R2'), 'U')).toEqual(['UUU', 'UUU', 'DDD']);
    expect(columns(after('L2'), 'U')).toEqual(['DDD', 'UUU', 'UUU']);
    expect(columns(after('R2'), 'F')).toEqual(['FFF', 'FFF', 'BBB']);
    // The wrong pictures: two have only one changed column on top, and the third shows a neighbouring colour.
    const top = (option: string) => columns(options[problem.options.indexOf(option)], 'U');
    expect(top('R2')).toEqual(['UUU', 'UUU', 'DDD']);
    expect(top('L2')).toEqual(['DDD', 'UUU', 'UUU']);
    expect(top('R2 L')).toEqual(['BBB', 'UUU', 'DDD']);
    expect(OPPOSITE_FACE.U).not.toBe('B');
  });

  it('45. After the Trigger: three edges trade places, four corners swap in pairs, and the left face loses one sticker', () => {
    const { result, sequence, problem } = predict('after-the-trigger');
    // It is the start of problem 2, which is about undoing these four turns.
    expect(problem.sequence).toBe("R U R' U'");
    expect(result).toEqual(byId('undo-the-trigger').start);
    // Most of the cube ends where it began: 12 of the 54 stickers have changed.
    expect(changed(result)).toBe(12);
    // Only the right face and the top are turned.
    expect(sequence.every((move) => 'RU'.includes(move.face))).toBe(true);
    // The front-right edge (green and orange): lifted by R into the top layer, and never brought down again.
    expect([COLOR_NAMES.F, COLOR_NAMES.R]).toEqual(['green', 'orange']);
    const path = sequence.map((_, i) => positionOf(applyMoves(solved, sequence.slice(0, i + 1)), 'FR'));
    expect(path).toEqual(['UR', 'UF', 'UF', 'UR']);
    // Where the three edges end, and which way up.
    expect([positionOf(result, 'FR'), faceShowing(result, 'FR', 'F')]).toEqual(['UR', 'U']);
    expect(positionOf(result, 'UR')).toBe('UB');
    expect([positionOf(result, 'UB'), faceShowing(result, 'UB', 'U')]).toEqual(['FR', 'F']);
    const effect = describeEffect(result);
    expect(swaps(effect.edgeCycles)).toEqual(['FR-UB-UR']);
    expect(swaps(effect.cornerCycles)).toEqual(['DFR-URF', 'UBR-ULB']);
    // The left face keeps all its stickers but one.
    expect([0, 1, 2].map((r) => row(result, 'L', r)).join('').split('').filter((c) => c === 'L')).toHaveLength(8);
  });

  it('46. After Five Turns: F, then the four turns of problem 45, and the white column on the left face survives', () => {
    const { result, options, correct, problem } = predict('after-five-turns');
    expect(problem.sequence).toBe(`F ${predict('after-the-trigger').problem.sequence}`);
    // What F does alone, as the second hint tells it.
    const afterF = after('F');
    expect(column(afterF, 'R', 0)).toBe('UUU'); // the top's front row has gone to the right face
    expect(row(afterF, 'D', 0)).toBe('RRR'); // the right face's nearest column has gone to the bottom
    expect(column(afterF, 'L', 2)).toBe('DDD'); // the bottom's front row has gone to the left face
    expect(row(afterF, 'U', 2)).toBe('LLL'); // the left face's nearest column has gone up to the top
    expect([0, 1, 2].map((r) => row(afterF, 'F', r))).toEqual(['FFF', 'FFF', 'FFF']);
    expect(COLOR_NAMES.D).toBe('white');
    // The four turns after F never turn the left face, and their two turns of the top cancel.
    const rest = parseMoves(problem.sequence).slice(1);
    expect(rest.some((move) => move.face === 'L')).toBe(false);
    expect(rest.filter((move) => move.face === 'U').reduce((sum, move) => sum + move.turns, 0) % 4).toBe(0);
    // So the white column is still whole at the end, and only the right picture has it.
    expect(column(result, 'L', 2)).toBe('DDD');
    expect(options.flatMap((state, i) => (column(state, 'L', 2) === 'DDD' ? [i] : []))).toEqual([...correct]);
  });

  it('47. After the Sune: only the top layer changes, one top corner stays yellow, and it came from the front left', () => {
    const { result, options, correct, sequence, problem } = predict('after-the-sune');
    expect(problem.sequence).toBe(getMatchProblem('the-sune')!.referenceSolution);
    // The picture is the start of problem 34, whose description says where it comes from.
    expect(result).toEqual(byId('the-anti-sune').start);
    // One picture has the lower two layers disturbed: the sequence with its last move missing.
    const disturbed = options.flatMap((state, i) => (notHome(state, FIRST_TWO_LAYERS).length > 0 ? [i] : []));
    expect(disturbed.map((i) => problem.options[i])).toEqual(["R U R' U R U2"]);
    // In the other three, every top edge has yellow on top and exactly one top corner does: a different one each time.
    const remaining = problem.options.map((_, i) => i).filter((i) => !disturbed.includes(i));
    for (const i of remaining) {
      expect(['UF', 'UR', 'UB', 'UL'].every((edge) => options[i][stickersOfPiece(edge)[0]] === 'U'), problem.options[i]).toBe(true);
    }
    expect(Object.fromEntries(remaining.map((i) => [problem.options[i], yellowTopCorners(options[i])]))).toEqual({
      "R U R' U R U2 R'": ['UBR'],
      "R U2 R' U' R U' R'": ['UFL'],
      "L' U' L U' L' U2 L": ['ULB'],
    });
    expect(yellowTopCorners(options[correct[0]])).toEqual(['UBR']);
    // The corner from the top front left: to the back left, to the back right, down, and straight back up.
    const path = sequence.map((_, i) => positionOf(applyMoves(solved, sequence.slice(0, i + 1)), 'UFL'));
    expect(path).toEqual(['UFL', 'ULB', 'ULB', 'UBR', 'DRB', 'DRB', 'UBR']);
    expect(toCubies(result).corners[cornerIndex('UBR')]).toEqual({ piece: cornerIndex('UFL'), twist: 0 });
    expect(formatMoves(sequence.slice(5, 6))).toBe('U2');
  });

  // --- possible ---

  it('possible: each position is what its recipe builds, and the checker agrees with what the owner expected', () => {
    expect(POSSIBLE_RECIPES.map((r) => r.id)).toEqual(possibles.map((p) => p.id));
    for (const recipe of POSSIBLE_RECIPES) {
      const { problem, position, verdict } = possible(recipe.id);
      expect(stateToString(position), recipe.id).toBe(stateToString(buildEffect(recipe.effect, { allowUnreachable: true })));
      expect(verdict.reachable ? 'possible' : 'impossible', recipe.id).toBe(recipe.ownerExpects);
      expect(problem.answer, recipe.id).toBe(recipe.ownerExpects);
      expect(problem.provenance.answer.note, recipe.id).toBe(`The owner expected ${recipe.ownerExpects}.`);
      expect(problem.difficultyNote, recipe.id).toBeTruthy();
    }
    // Which rule each impossible one breaks: exactly one, and a different one each.
    const broken = (id: string) => {
      const { verdict } = possible(id);
      return verdict.physical ? [...verdict.failed] : null;
    };
    expect(possibles.map((p) => [p.id, broken(p.id)])).toEqual([
      ['one-twisted-corner', ['corner-twist']],
      ['two-flipped-edges', []],
      ['two-swapped-edges', ['permutation-parity']],
    ]);
    // Only the possible one has a solution, and it works.
    expect(possibles.filter((p) => p.referenceSolution !== undefined).map((p) => p.id)).toEqual(['two-flipped-edges']);
    const flipped = possible('two-flipped-edges');
    expect(isSolved(applyMoves(flipped.position, flipped.problem.referenceSolution!))).toBe(true);
  });

  it('possible: the positions are what the descriptions say', () => {
    // 48: the top front-right corner twisted clockwise, its yellow sticker facing right; nothing else changed.
    const twisted = possible('one-twisted-corner').position;
    expect(describeEffect(twisted)).toEqual({ cornerCycles: [], edgeCycles: [], cornerTwists: { URF: 'clockwise' }, edgeFlips: [] });
    expect(faceShowing(twisted, 'URF', 'U')).toBe('R');
    expect(possible('one-twisted-corner').verdict).toMatchObject({ cornerTwistSum: 1 });
    // 49: the front and right top edges flipped where they sit: yellow on the side, the side colour on top.
    const flipped = possible('two-flipped-edges').position;
    expect(describeEffect(flipped)).toEqual({ cornerCycles: [], edgeCycles: [], cornerTwists: {}, edgeFlips: ['UR', 'UF'] });
    expect([faceShowing(flipped, 'UF', 'U'), faceShowing(flipped, 'UF', 'F')]).toEqual(['F', 'U']);
    expect([faceShowing(flipped, 'UR', 'U'), faceShowing(flipped, 'UR', 'R')]).toEqual(['R', 'U']);
    // 50: the same two edges traded places, both still yellow on top.
    const swapped = possible('two-swapped-edges').position;
    expect(swaps(describeEffect(swapped).edgeCycles)).toEqual(['UF-UR']);
    expect(describeEffect(swapped)).toMatchObject({ cornerCycles: [], cornerTwists: {}, edgeFlips: [] });
    expect([positionOf(swapped, 'UF'), faceShowing(swapped, 'UF', 'U'), faceShowing(swapped, 'UR', 'U')]).toEqual(['UR', 'U', 'U']);
    // "The edges are one swap from solved and the corners none."
    expect(possible('two-swapped-edges').verdict).toMatchObject({ edgeParity: 1, cornerParity: 0 });
    // Problem 41, which 49 points to, is also about two flipped edges, though not the same two.
    expect(getMatchProblem('flip-two-edges')!.effect!.shape).toBe('two-edges-flipped');
    expect(stateToString(flipped)).not.toBe(stateToString(byId('flip-two-edges').start));
  });

  it('possible: single turns do what the explanations say they do', () => {
    const cubiesAfter = (move: string) => toCubies(after(move));
    for (const face of FACES) {
      const { corners, edges } = cubiesAfter(face);
      const twists = corners.map((c) => c.twist).filter((twist) => twist !== 0).sort();
      const flips = edges.filter((e) => e.flip !== 0).length;
      // Top and bottom twist nothing; any other quarter turn twists four corners, two each way.
      expect(twists, face).toEqual(face === 'U' || face === 'D' ? [] : [1, 1, 2, 2]);
      expect(twists.reduce((sum, twist) => sum + twist, 0) % 3, face).toBe(0);
      // Front and back flip exactly four edges; the other four faces flip none.
      expect(flips, face).toBe(face === 'F' || face === 'B' ? 4 : 0);
      // A quarter turn moves four corners and four edges round in a loop: an odd number of swaps each.
      expect(cycleStructure(after(face)).map((c) => `${c.kind} ${c.places.length}`).sort(), face).toEqual(['corner 4', 'edge 4']);
      expect([permutationParity(corners.map((c) => c.piece)), permutationParity(edges.map((e) => e.piece))], face).toEqual([1, 1]);
      // A half turn twists and flips nothing and is an even number of swaps of each.
      const half = cubiesAfter(`${face}2`);
      expect(half.corners.every((c) => c.twist === 0) && half.edges.every((e) => e.flip === 0), face).toBe(true);
      expect([permutationParity(half.corners.map((c) => c.piece)), permutationParity(half.edges.map((e) => e.piece))], face).toEqual([0, 0]);
    }
    // "A loop of four is the same as three swaps": an odd number.
    expect(permutationParity([1, 2, 3, 0])).toBe(1);
  });

  it("possible: the solution of the reachable one is the solver's, and the solver refuses the other two", { timeout: 60_000 }, async () => {
    const solver = await getSolver();
    const flipped = possible('two-flipped-edges');
    expect(await solver.solve(flipped.position)).toBe(flipped.problem.referenceSolution);
    expect(countMoves(flipped.problem.referenceSolution!)).toBe(17);
    await expect(solver.solve(possible('one-twisted-corner').position)).rejects.toThrow();
    await expect(solver.solve(possible('two-swapped-edges').position)).rejects.toThrow();
  });

  // --- cycle ---

  it('cycle: the number usually quoted and the number computed agree, both ways', () => {
    expect(CYCLE_RECIPES.map((r) => r.id)).toEqual(cycles.map((p) => p.id));
    const table = CYCLE_RECIPES.map((recipe) => {
      const { problem, order, cycles: structure } = cycle(recipe.id);
      expect(problem.sequence, recipe.id).toBe(recipe.sequence);
      return [recipe.sequence, recipe.quoted, order, orderFromCycles(structure), orderByRepeating(recipe.sequence)];
    });
    expect(table).toEqual([
      ["R U R' U'", 6, 6, 6, 6],
      ['R U', 105, 105, 105, 105],
      ["R U2 D' B D'", 1260, 1260, 1260, 1260],
    ]);
  });

  it('cycle: no problem carries its answer, in a field or in its words', () => {
    for (const problem of cycles) {
      const { order } = resolveCycle(problem);
      expect(Object.keys(problem).sort(), problem.id).toEqual(
        ['description', 'difficulty', 'difficultyNote', 'hints', 'id', 'kind', 'number', 'provenance', 'puzzle', 'sequence', 'tags', 'title'].sort(),
      );
      expect(JSON.stringify(problem), problem.id).not.toMatch(new RegExp(`\\b${order}\\b`));
    }
  });

  it('cycle: the groups of pieces are what the hints and the difficulty notes say', () => {
    // 51: three edges in a loop; four corners in two pairs that come home twisted; seven pieces in all.
    expect(groups('repeat-the-trigger')).toEqual(['corner 2 turned', 'corner 2 turned', 'edge 3']);
    expect(piecesIn('repeat-the-trigger')).toBe(7);
    // 52: seven edges; five corners that come home twisted; one corner twisting where it sits; thirteen pieces.
    expect(groups('repeat-two-turns')).toEqual(['corner 1 turned', 'corner 5 turned', 'edge 7']);
    expect(piecesIn('repeat-two-turns')).toBe(13);
    // 53: corners in a five and a three, both twisted; edges in a seven that is flipped, a plain pair and a
    // flipped pair; nineteen of the twenty pieces; five groups, four of them turned; one edge at rest.
    expect(groups('repeat-five-turns')).toEqual(['corner 3 turned', 'corner 5 turned', 'edge 2', 'edge 2 turned', 'edge 7 turned']);
    expect(piecesIn('repeat-five-turns')).toBe(19);
    expect(CORNER_NAMES.length + EDGE_NAMES.length).toBe(20);
    const five = cycle('repeat-five-turns');
    expect(five.cycles).toHaveLength(5);
    expect(five.cycles.filter((c) => c.turned)).toHaveLength(4);
    expect(notHome(five.after, EDGE_NAMES)).toHaveLength(11);
    expect(notHome(five.after, CORNER_NAMES)).toHaveLength(8);
    // The counts the hints lead to: a twisted loop of corners takes three trips, a flipped loop of edges two.
    expect(five.cycles.map((c) => c.order).sort((a, b) => a - b)).toEqual([2, 4, 9, 14, 15]);
    expect(cycle('repeat-two-turns').cycles.map((c) => c.order).sort((a, b) => a - b)).toEqual([3, 7, 15]);
    expect(cycle('repeat-the-trigger').cycles.map((c) => c.order).sort((a, b) => a - b)).toEqual([3, 6, 6]);
  });

  it('cycle: the explanation shown after a right answer ends on the answer', () => {
    for (const problem of cycles) {
      const { order, cycles: structure } = resolveCycle(problem);
      const sentences = describeCycles(structure);
      expect(sentences[sentences.length - 1], problem.id).toContain(`which is ${order}.`);
    }
  });
});

describe('validation: multi and chain', () => {
  const TWIN = "R U F'";
  /** The multi sample with each cube given its own move list. */
  const independent: MultiProblem = {
    ...sampleMulti,
    id: 'sample-multi-independent',
    number: 955,
    moveMode: 'independent',
    referenceSolutions: [TWIN, TWIN],
  };
  const multi = (changes: Partial<MultiProblem> | Record<string, unknown>, base: MultiProblem = sampleMulti) =>
    validateProblem({ ...base, ...changes } as MultiProblem);
  const chain = (changes: Partial<ChainProblem> | Record<string, unknown>) => validateProblem({ ...sampleChain, ...changes } as ChainProblem);
  /** The cubes of the multi sample with one of them changed. */
  const withCube = (index: number, changes: Record<string, unknown>) => sampleMulti.cubes.map((cube, i) => (i === index ? { ...cube, ...changes } : cube));
  /** The stages of the chain sample with one of them changed. */
  const withStage = (index: number, changes: Record<string, unknown>) => sampleChain.stages.map((stage, i) => (i === index ? { ...stage, ...changes } : stage));
  const withReference = (index: number, moves: string) => sampleChain.referenceSolutions.map((reference, i) => (i === index ? moves : reference));
  const oneFlip = stateToString(buildEffect({ edgeFlips: ['UF'] }, { allowUnreachable: true }));

  it('accepts the samples, and the multi sample with independent moves', () => {
    expect(validateProblem(sampleMulti)).toEqual([]);
    expect(validateProblem(sampleChain)).toEqual([]);
    expect(validateProblem(independent)).toEqual([]);
  });

  // --- multi ---

  it('multi: a move mode that does not exist, too few cubes, the wrong number of reference solutions', () => {
    expect(multi({ moveMode: 'together' })).toEqual(['moveMode must be "shared" or "independent" (got "together")']);
    expect(multi({ cubes: sampleMulti.cubes.slice(0, 1) })).toEqual(['needs at least two cubes (got 1)']);
    expect(multi({ cubes: undefined })).toEqual(['needs at least two cubes (got 0)']);
    expect(multi({ referenceSolutions: [TWIN, TWIN] })).toEqual(['shared moves need exactly one reference solution (got 2)']);
    expect(multi({ referenceSolutions: [TWIN] }, independent)).toEqual([
      'independent moves need one reference solution per cube (2 cubes, 1 solutions)',
    ]);
  });

  it('multi: a cube or a reference that cannot be read, and a mask of the wrong size', () => {
    expect(multi({ referenceSolutions: ['R U x'] })[0]).toMatch(/^cubes or reference solutions cannot be read: Invalid move "x"/);
    expect(multi({ cubes: withCube(1, { start: { kind: 'state', stickers: 'UUU' } }) })[0]).toMatch(
      /^cubes or reference solutions cannot be read: A state needs 54 stickers/,
    );
    expect(multi({ cubes: withCube(1, { mask: [true, false] }) })).toEqual(['cube 2: mask must have 54 entries (got 2)']);
  });

  it('multi: a reference that does not take every cube to its goal', () => {
    // Shared moves: the one list solves the first cube but leaves the second off its goal.
    expect(multi({ cubes: withCube(1, { goal: { kind: 'moves', moves: 'R U F' } }) })).toEqual([
      'the reference solution does not take cube 2 to its goal',
    ]);
    expect(multi({ referenceSolutions: ['R U F'] })).toEqual([
      'the reference solution does not take cube 1 to its goal',
      'the reference solution does not take cube 2 to its goal',
    ]);
    // Independent moves: each list is checked against its own cube.
    expect(multi({ referenceSolutions: [TWIN, 'R U'] }, independent)).toEqual([
      'the reference solution for cube 2 does not take it to its goal',
    ]);
  });

  it('multi: nothing to solve', () => {
    const done = [
      { start: { kind: 'scramble', moves: 'R' }, goal: { kind: 'moves', moves: 'R' } },
      { start: { kind: 'scramble', moves: 'U' }, goal: { kind: 'moves', moves: 'U' } },
    ];
    expect(multi({ cubes: done, referenceSolutions: ['F'] })).toContain(
      'every cube already matches its goal at the start, so there is nothing to solve',
    );
    // With shared moves one cube may start at its goal, as long as not all do: it still has to end there.
    expect(multi({ cubes: [sampleMulti.cubes[0], { start: { kind: 'scramble', moves: '' }, goal: { kind: 'solved' }, mask: crossMask('D') }], referenceSolutions: [TWIN] }).join()).not.toContain('already matches');
    // With independent moves every cube needs something to do.
    expect(multi({ cubes: [sampleMulti.cubes[0], done[1]], referenceSolutions: [TWIN, 'F'] }, independent)).toEqual([
      'cube 2 already matches its goal at the start, so there is nothing to solve on it',
      'the reference solution for cube 2 does not take it to its goal',
    ]);
  });

  it('multi: the same cube twice', () => {
    expect(multi({ cubes: [sampleMulti.cubes[0], sampleMulti.cubes[0]] })).toEqual([
      'cubes 1 and 2 are the same: same start, goal and mask',
    ]);
    // The same start written another way is still the same cube.
    const rewritten = { start: { kind: 'state', stickers: stateToString(applyMoves(solved, invert(TWIN))) }, goal: { kind: 'solved' } };
    expect(multi({ cubes: [sampleMulti.cubes[0], rewritten] })).toEqual(['cubes 1 and 2 are the same: same start, goal and mask']);
  });

  it('multi: a start or goal that no real cube can reach', () => {
    const reasons = multi({ cubes: withCube(1, { start: { kind: 'state', stickers: oneFlip } }) });
    expect(reasons).toContain(`the start of cube 2 cannot be reached by turning a real cube: ${INVARIANT_RULE['edge-flip']}`);
    expect(multi({ cubes: withCube(1, { goal: { kind: 'state', stickers: oneFlip } }) })).toContain(
      `the goal of cube 2 cannot be reached by turning a real cube: ${INVARIANT_RULE['edge-flip']}`,
    );
  });

  it('multi: a face shown to the viewer that is not a face, or that shows nothing that counts', () => {
    expect(multi({ cubes: withCube(1, { viewFace: 'X' }) })).toEqual(['cube 2: viewFace must be one of U, R, F, D, L, B (got "X")']);
    // Any real face will do when every sticker counts.
    for (const face of FACES) expect(multi({ cubes: withCube(1, { viewFace: face }) }), face).toEqual([]);
    expect(resolveMulti({ ...sampleMulti, cubes: withCube(1, { viewFace: 'R' }) } as MultiProblem).cubes.map((cube) => cube.viewFace)).toEqual(['F', 'R']);
    // Only the bottom face counts, but the cube is shown from the top.
    const bottomOnly = STICKERS.map((sticker) => sticker.face === 'D');
    expect(multi({ cubes: withCube(0, { mask: bottomOnly, viewFace: 'D' }) })).toEqual([]);
    expect(multi({ cubes: withCube(0, { mask: bottomOnly, viewFace: 'U' }) })).toEqual([
      'cube 1: its viewFace is U, but none of the stickers that count are on that face',
    ]);
    // Left out, the face is F, so a mask must then count something on F.
    expect(multi({ cubes: withCube(0, { mask: bottomOnly }) })).toEqual([
      'cube 1: its viewFace is F, but none of the stickers that count are on that face',
    ]);
  });

  it('multi: a reference that turns the same face twice in a row', () => {
    expect(multi({ referenceSolutions: ["R U U' U F'"] })).toEqual([
      "the reference solution turns the same face twice in a row (U U')",
    ]);
    expect(multi({ referenceSolutions: [TWIN, "R U F2 F"] }, independent)).toEqual([
      'the reference solution for cube 2 turns the same face twice in a row (F2 F)',
    ]);
  });

  it('multi: constraints the reference does not keep, and constraints that make no sense', () => {
    expect(multi({ constraints: { allowedMoves: ['R', 'U'] } })).toEqual([
      "a reference solution uses F', but only turns of R, U are allowed",
    ]);
    expect(multi({ constraints: { maxMoves: 2 } })).toEqual([
      'maxMoves is 2 but the reference solutions need 3 moves in all, so no known solution fits the limit',
    ]);
    // The limit is on all the moves together: two lists of three need six.
    expect(multi({ constraints: { maxMoves: 5 } }, independent)).toEqual([
      'maxMoves is 5 but the reference solutions need 6 moves in all, so no known solution fits the limit',
    ]);
    expect(multi({ constraints: { maxMoves: 6, allowedMoves: ['R', 'U', 'F'] } }, independent)).toEqual([]);
    expect(multi({ constraints: { allowedMoves: [] } })).toEqual(['constraints: allowedMoves must list at least one face']);
  });

  it('multi: difficulty by the number of moves in all, and missing provenance', () => {
    expect(multi({ difficulty: 'Hard' })).toEqual([
      'difficulty is Hard but 3 moves in all means Easy by the rule; change it or give the reason in difficultyNote',
    ]);
    expect(multi({ difficulty: 'Hard', difficultyNote: 'Two cubes to watch at once.' })).toEqual([]);
    // Independent lists add up: nine moves each is eighteen, which is Hard.
    const nine = "R U F' L D B' R' U' F";
    const cubes = [
      { start: { kind: 'scramble', moves: invert(nine) }, goal: { kind: 'solved' } },
      { start: { kind: 'scramble', moves: '' }, goal: { kind: 'moves', moves: nine } },
    ];
    expect(multi({ cubes, referenceSolutions: [nine, nine], difficulty: 'Hard' }, independent)).toEqual([]);
    expect(multi({ cubes, referenceSolutions: [nine], difficulty: 'Medium' })).toEqual([]);
    expect(multi({ cubes, referenceSolutions: [nine, nine], difficulty: 'Medium' }, independent)).toEqual([
      'difficulty is Medium but 18 moves in all means Hard by the rule; change it or give the reason in difficultyNote',
    ]);
    expect(multi({ provenance: {} })).toEqual(['provenance is missing for "cubes"', 'provenance is missing for "reference"']);
  });

  // --- chain ---

  it('chain: too few stages, the wrong number of reference solutions, a stage with no title', () => {
    expect(chain({ stages: sampleChain.stages.slice(0, 1) })).toEqual(['needs at least two stages (got 1)']);
    expect(chain({ referenceSolutions: sampleChain.referenceSolutions.slice(0, 2) })).toEqual([
      'needs one reference solution per stage (3 stages, 2 solutions)',
    ]);
    expect(chain({ stages: withStage(1, { title: ' ' }) })).toEqual(['stage 2 has no title']);
  });

  it('chain: something that cannot be read, and a mask of the wrong size', () => {
    expect(chain({ referenceSolutions: withReference(1, 'R U y') })[0]).toMatch(
      /^start, stages or reference solutions cannot be read: Invalid move "y"/,
    );
    expect(chain({ stages: withStage(0, { mask: [true] }) })).toEqual(['stage 1 ("The white cross"): mask must have 54 entries (got 1)']);
  });

  it('chain: a reference that does not reach its stage, or has no moves', () => {
    // The corner goes in the wrong way round: the layer is not made, and so neither is the rest.
    expect(chain({ referenceSolutions: withReference(1, "R U' R'") })).toEqual([
      'the reference solution for stage 2 ("The bottom layer") does not reach that stage\'s goal',
      'the reference solution for stage 3 ("The whole cube") does not reach that stage\'s goal',
    ]);
    expect(chain({ referenceSolutions: withReference(1, '') })).toEqual([
      'the reference solution for stage 2 ("The bottom layer") has no moves',
      'the reference solution for stage 2 ("The bottom layer") does not reach that stage\'s goal',
      'the reference solution for stage 3 ("The whole cube") does not reach that stage\'s goal',
      // With the middle list empty, stage 1's last turn and stage 3's first are both of the left face.
      "the reference solutions turn the same face twice in a row (L' L')",
      'difficulty is Medium but 8 moves in all means Easy by the rule; change it or give the reason in difficultyNote',
    ]);
  });

  it('chain: a stage that is already met when it begins', () => {
    // The start without its last turn: the cross is there before a single move is made.
    const start = { kind: 'scramble', moves: scrambleOfChain().replace(/ L$/, '') } as const;
    expect(scrambleOfChain().endsWith(' L')).toBe(true);
    expect(chain({ start })).toContain('stage 1 ("The white cross") is already met when it begins, so there is nothing to do in it');
    // A first reference that overshoots: it makes the cross and the layer, so the second stage has nothing left.
    const overshoot = ["L' R U R'", 'U', sampleChain.referenceSolutions[2]];
    expect(chain({ referenceSolutions: overshoot })).toContain(
      'stage 2 ("The bottom layer") is already met when it begins, so there is nothing to do in it',
    );
  });

  it('chain: goals that do not nest', () => {
    // The second stage asks for the top layer and has let go of the cross on the bottom.
    const reasons = chain({ stages: withStage(1, { mask: layerMask('U') }) });
    const lost = crossMask('D').filter((counts, i) => counts && !layerMask('U')[i]).length;
    expect(lost).toBeGreaterThan(1);
    expect(reasons).toContain(
      `stage 2 ("The bottom layer") does not include the goal of stage 1: ${lost} stickers that counted there no longer count or have another colour`,
    );
    // The same stickers with other colours do not nest either: here the last stage wants the cube turned over.
    const other = chain({ stages: withStage(2, { goal: { kind: 'moves', moves: 'R2 L2' } }) });
    expect(other.join('\n')).toMatch(/stage 3 \("The whole cube"\) does not include the goal of stage 2: \d+ stickers that counted there/);
    // One sticker: the wording is singular.
    const allButOne = layerMask('D').map((counts, i) => counts && i !== layerMask('D').lastIndexOf(true));
    const cross = crossMask('D');
    if (cross[layerMask('D').lastIndexOf(true)]) {
      expect(chain({ stages: withStage(1, { mask: allButOne }) })).toContain(
        'stage 2 ("The bottom layer") does not include the goal of stage 1: 1 sticker that counted there no longer counts or has another colour',
      );
    }
  });

  it('chain: the same face twice in a row, inside a stage or across two stages', () => {
    expect(chain({ referenceSolutions: withReference(0, 'L2 L') })).toEqual([
      'the reference solutions turn the same face twice in a row (L2 L)',
    ]);
    // Stage 1 ends with U and stage 2 begins with U': each list is fine alone, but together they are not.
    expect(chain({ referenceSolutions: ["L' U", "U' R U R'", sampleChain.referenceSolutions[2]] })).toEqual([
      "the reference solutions turn the same face twice in a row (U U')",
    ]);
  });

  it('chain: a start or a whole-cube goal that no real cube can reach', () => {
    expect(chain({ start: { kind: 'state', stickers: oneFlip } })).toContain(
      `the start cannot be reached by turning a real cube: ${INVARIANT_RULE['edge-flip']}`,
    );
    expect(chain({ stages: withStage(2, { goal: { kind: 'state', stickers: oneFlip } }) })).toContain(
      `the goal of stage 3 ("The whole cube") cannot be reached by turning a real cube: ${INVARIANT_RULE['edge-flip']}`,
    );
  });

  it('chain: constraints, difficulty by the total, and missing provenance', () => {
    expect(chain({ constraints: { allowedMoves: ['L', 'U'] } })).toEqual([
      "a reference solution uses R, R', but only turns of L, U are allowed",
    ]);
    expect(chain({ constraints: { maxMoves: 10 } })).toEqual([
      'maxMoves is 10 but the reference solutions need 11 moves in all, so no known solution fits the limit',
    ]);
    expect(chain({ constraints: { maxMoves: 11 } })).toEqual([]);
    expect(chain({ difficulty: 'Easy' })).toEqual([
      'difficulty is Easy but 11 moves in all means Medium by the rule; change it or give the reason in difficultyNote',
    ]);
    expect(chain({ difficulty: 'Easy', difficultyNote: 'Each stage is tiny.' })).toEqual([]);
    expect(chain({ provenance: {} })).toEqual([
      'provenance is missing for "start"',
      'provenance is missing for "stages"',
      'provenance is missing for "reference"',
    ]);
  });

  // --- the set, the table, the play page ---

  it('the same multi or chain problem twice', () => {
    const twin = <P extends Problem>(problem: P, changes: Partial<P> = {}) => ({ ...problem, id: `${problem.id}-twin`, number: problem.number + 50, ...changes });
    expect(validateSet([sampleMulti, twin(sampleMulti)])).toEqual([
      { problemId: 'sample-multi-twin', reason: 'has the same cubes, with the same starts and goals, as "sample-multi" (number 905)' },
    ]);
    // The same cubes with independent moves are a different problem.
    expect(validateSet([sampleMulti, independent])).toEqual([]);
    expect(validateSet([sampleChain, twin(sampleChain, { referenceSolutions: ["L'", "R U R'", sampleChain.referenceSolutions[2]] })])).toEqual([
      { problemId: 'sample-chain-twin', reason: 'has the same start and the same stages as "sample-chain" (number 906)' },
    ]);
    expect(validateSet([sampleChain, twin(sampleChain, { stages: sampleChain.stages.slice(1), referenceSolutions: ["L' R U R'", sampleChain.referenceSolutions[2]] })])).toEqual([]);
    expect(validateSet([...PROBLEMS, ...SAMPLE_PROBLEMS, independent])).toEqual([]);
  });

  it('the summary row shows the moves in all', () => {
    expect(summaryRow(sampleMulti)).toMatchObject({ kind: 'multi', bestKnownMoves: '3', provenOptimal: '-', constraints: '-', answer: '-' });
    expect(summaryRow(independent).bestKnownMoves).toBe('6');
    expect(summaryRow(sampleChain)).toMatchObject({ kind: 'chain', bestKnownMoves: '11', provenOptimal: '-', constraints: '-', answer: '-' });
    expect(summaryRow({ ...sampleChain, constraints: { maxMoves: 11 } }).constraints).toBe('max 11');
  });

  it('toPlayable: what the play page takes, whatever the kind', () => {
    const match = toPlayable(getMatchProblem('undo-the-trigger')!)!;
    expect([match.setup.starts.length, match.setup.stages.length, match.cubeLabels, match.stageTitles]).toEqual([1, 1, [], []]);
    expect([match.bestKnownMoves, match.provenOptimal, formatMoves(match.reference)]).toEqual([4, true, "U R U' R'"]);

    const twins = toPlayable(sampleMulti)!;
    expect([twins.setup.starts.length, twins.setup.stages.length, twins.cubeLabels]).toEqual([2, 1, ['Cube 1', 'Cube 2']]);
    expect(twins.setup.stages[0].goals).toHaveLength(2);
    expect([twins.bestKnownMoves, twins.provenOptimal, formatMoves(twins.reference)]).toEqual([3, false, TWIN]);

    const stages = toPlayable(sampleChain)!;
    expect([stages.setup.starts.length, stages.setup.stages.length]).toEqual([1, 3]);
    expect(stages.stageTitles).toEqual(['The white cross', 'The bottom layer', 'The whole cube']);
    expect(stages.referenceByStage.map((moves) => formatMoves(moves))).toEqual(["L'", "R U R'", "L' U' L U' L' U2 L"]);
    expect([stages.bestKnownMoves, formatMoves(stages.reference)]).toEqual([11, "L' R U R' L' U' L U' L' U2 L"]);

    // Cubes with their own moves: one list after another, with the cube each move is for.
    const apart = toPlayable(independent)!;
    expect([apart.setup.mode, apart.setup.starts.length, apart.cubeLabels]).toEqual(['independent', 2, ['Cube 1', 'Cube 2']]);
    expect([formatMoves(apart.reference), apart.referenceTargets, apart.bestKnownMoves]).toEqual([`${TWIN} ${TWIN}`, [0, 0, 0, 1, 1, 1], 6]);
    expect([twins.setup.mode, twins.referenceTargets, match.setup.mode]).toEqual([undefined, undefined, undefined]);
    // Every sticker counts on these cubes, so they are not a picture of single faces.
    expect(apart.faceGoals).toBeUndefined();
    expect(apart.provenOptimal).toBe(false);
    // Not played by turning cubes: the answered kinds.
    for (const sample of [samplePredict, samplePossibleNo, sampleCycle]) expect(toPlayable(sample)).toBeNull();
    // Every real problem is either played or answered.
    for (const problem of PROBLEMS) expect(toPlayable(problem) !== null, problem.id).toBe(!isAnswerProblem(problem));
  });

  it('referenceLines: the reference in full, named by cube or stage where there are several', () => {
    expect(referenceLines(getMatchProblem('undo-the-trigger')!)).toEqual([{ label: null, moves: "U R U' R'" }]);
    expect(referenceLines(sampleMulti)).toEqual([{ label: null, moves: TWIN }]);
    expect(referenceLines(independent)).toEqual([
      { label: 'Cube 1', moves: TWIN },
      { label: 'Cube 2', moves: TWIN },
    ]);
    expect(referenceLines(sampleChain)).toEqual([
      { label: 'Stage 1: The white cross', moves: "L'" },
      { label: 'Stage 2: The bottom layer', moves: "R U R'" },
      { label: 'Stage 3: The whole cube', moves: "L' U' L U' L' U2 L" },
    ]);
    expect(referenceLines(sampleCycle)).toBeNull();
  });

  // --- the samples say true things ---

  it('multi sample: one sequence solves the first cube and makes the pattern on the second', () => {
    const { cubes, references } = resolveMulti(sampleMulti);
    expect(references.map((moves) => formatMoves(moves))).toEqual([TWIN]);
    expect(cubes[0].start).toEqual(applyMoves(solved, invert(TWIN)));
    expect(isSolved(applyMoves(cubes[0].start, TWIN))).toBe(true);
    expect(cubes[1].start).toEqual(solved);
    expect(applyMoves(cubes[1].start, TWIN)).toEqual(cubes[1].goal);
    // "Three turns away from solved": no shorter sequence solves the first cube.
    expect(findShortestSolution(cubes[0].start, solved, undefined, 3)).toHaveLength(3);
  });

  it('chain sample: one edge out, then one corner out, then only the top layer', () => {
    const { start, stages } = resolveChain(sampleChain);
    // Stage 1: a single white edge is out of place, and one turn of the left face brings it home.
    expect(notHome(start, ['DF', 'DR', 'DB', 'DL'])).toEqual(['DL']);
    expect(formatMoves(stages[0].reference)).toBe("L'");
    expect(notHome(stages[0].after, ['DF', 'DR', 'DB', 'DL'])).toEqual([]);
    // Stage 2: one white corner is missing; three turns of the right face and the top put it in.
    expect(notHome(stages[1].before, FIRST_LAYER)).toEqual(['DFR']);
    expect(stages[1].reference.every((move) => 'RU'.includes(move.face)) && stages[1].reference.length === 3).toBe(true);
    expect(notHome(stages[1].after, FIRST_LAYER)).toEqual([]);
    // Stage 3 changes only the top layer, and is the Sune of problem 6 in mirror image.
    expect(notHome(stages[2].before, FIRST_TWO_LAYERS)).toEqual([]);
    expect(formatMoves(stages[2].reference)).toBe(mirror(getMatchProblem('the-sune')!.referenceSolution));
    expect(isSolved(stages[2].after)).toBe(true);
    // The masks are the engine's, and they nest.
    expect(sampleChain.stages.map((stage) => stage.mask)).toEqual([crossMask('D'), layerMask('D'), undefined]);
    expect(crossMask('D').every((counts, i) => !counts || layerMask('D')[i])).toBe(true);
    expect(COLOR_NAMES.D).toBe('white');
  });
});

/** The scramble the chain sample starts from. */
function scrambleOfChain(): string {
  if (sampleChain.start.kind !== 'scramble') throw new Error('the chain sample does not start from a scramble');
  return sampleChain.start.moves;
}

describe('Hard batch (problems 54 to 59)', () => {
  const batch = PROBLEMS.filter((p) => p.number >= 54 && p.number <= 59);
  const match = (id: string) => byId(id);
  const twins = () => resolveMulti(PROBLEMS.find((p): p is MultiProblem => p.id === TWINS.id)!);
  const fiveStages = () => resolveChain(PROBLEMS.find((p): p is ChainProblem => p.id === FIVE_STAGES.id)!);
  const green = (state: CubeState) => [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => state[stickerIndex('F', r, c)])).filter((color) => color === 'F').length;

  it('has six problems: four played alone, one with two cubes, one in five stages', () => {
    expect(batch.map((p) => `${p.number} ${p.id}: ${p.kind}, ${p.difficulty}, ${p.tags.join('+')}, ${summaryRow(p).bestKnownMoves} moves`)).toEqual([
      '54 full-solve-head-start: match, Medium, Decompose, 22 moves',
      '55 full-solve-random: match, Hard, Decompose, 21 moves',
      '56 right-and-top-only: match, Hard, Build a tool, 16 moves',
      '57 six-moves-no-more: match, Hard, Shortest path, 6 moves',
      '58 twin-cubes: multi, Medium, Work backwards, 11 moves',
      '59 five-stages: chain, Hard, Decompose, 89 moves',
    ]);
    // Two depart from the rule for their move count, and say why.
    expect(batch.filter((p) => p.difficultyNote).map((p) => p.id)).toEqual(['full-solve-head-start', 'six-moves-no-more']);
    expect(batch.filter((p) => p.kind === 'match' && p.provenOptimal).map((p) => p.id)).toEqual(['six-moves-no-more']);
    // "Work backwards" is in use for the first time.
    expect(ALL_TAGS).toContain('Work backwards');
    expect(PROBLEMS.filter((p) => p.number < 54 && p.tags.includes('Work backwards'))).toEqual([]);
    // Every one of them can be played.
    for (const problem of batch) expect(toPlayable(problem), problem.id).not.toBeNull();
  });

  it('54. Full Solve with a Head Start: the cross and one pair are solved, and nothing else was arranged', () => {
    const { problem, start } = match(HEAD_START.id);
    expect(start).toEqual(headStartState());
    expect(HEAD_START.held).toEqual([...CROSS, 'DFR', 'FR']);
    expect(notHome(start, HEAD_START.held)).toEqual([]);
    expect(problem.alreadySolved!.map((promise) => promise.what)).toEqual([
      'the white cross',
      'the front-right corner of the bottom layer together with the edge above it',
    ]);
    // The other 14 pieces were placed at random; most of them are not home.
    const others = [...CORNER_NAMES, ...EDGE_NAMES].filter((piece) => !(HEAD_START.held as readonly string[]).includes(piece));
    expect(others).toHaveLength(14);
    expect(notHome(start, others).length).toBeGreaterThan(10);
    expect(checkReachable(start).reachable).toBe(true);
    // Hard by the rule, Medium by hand, with the reason written down.
    expect([difficultyForMoves(problem.bestKnownMoves), problem.difficulty]).toEqual(['Hard', 'Medium']);
    expect(problem.difficultyNote).toContain('22 moves');
    expect(problem.hints.explanation).toContain('22 moves');
  });

  it('55. Full Solve, A Random Cube: the start is the seeded random cube', () => {
    const { problem, start } = match('full-solve-random');
    expect(start).toEqual(randomCubeState());
    expect(start).toEqual(randomState(55));
    expect(checkReachable(start).reachable).toBe(true);
    expect(notHome(start, [...CORNER_NAMES, ...EDGE_NAMES]).length).toBeGreaterThan(15);
    expect([problem.bestKnownMoves, problem.difficulty]).toEqual([21, 'Hard']);
    expect(problem.hints.explanation).toContain('21 moves');
    // It is not the older full solve, which starts from a 20-move scramble.
    expect(stateToString(start)).not.toBe(stateToString(byId('the-full-solve').start));
  });

  it("54 and 55: the references are the solver's", { timeout: 60_000 }, async () => {
    const solver = await getSolver();
    for (const id of [HEAD_START.id, 'full-solve-random']) {
      const { problem, start } = match(id);
      expect(await solver.solve(start), id).toBe(problem.referenceSolution);
      expect(problem.provenance.reference.source, id).toBe('solver');
    }
  });

  it('56. Right and Top Only: sixteen turns of R and U, undone by playing them backwards', { timeout: 60_000 }, () => {
    const { problem, start } = match(TWO_FACES.id);
    const scramble = twoFaceScramble();
    expect(scrambleOf(problem)).toBe(scramble);
    expect(scramble).toBe(randomScramble(16, 56, ['R', 'U']));
    // With two faces and no face twice in a row, the turns alternate.
    const faces = parseMoves(scramble).map((move) => move.face).join('');
    expect(faces).toBe('RURURURURURURURU');
    expect(problem.referenceSolution).toBe(twoFaceReference());
    expect(problem.referenceSolution).toBe(invert(scramble));
    expect(problem.constraints).toEqual({ allowedMoves: ['R', 'U'] });
    expect([problem.bestKnownMoves, problem.difficulty]).toEqual([16, 'Hard']);
    // The hints: two corners and five edges are in neither layer and stay home...
    const still = [...CORNER_NAMES, ...EDGE_NAMES].filter((piece) => !piece.includes('R') && !piece.includes('U'));
    expect(still).toEqual(['DLF', 'DBL', 'DF', 'DL', 'DB', 'FL', 'BL']);
    expect(notHome(start, still)).toEqual([]);
    // ...and below the top, the right-hand layer has one bottom edge, two middle edges and two corners.
    expect([...CORNER_NAMES, ...EDGE_NAMES].filter((piece) => piece.includes('R') && !piece.includes('U'))).toEqual(['DFR', 'DRB', 'DR', 'FR', 'BR']);
    // The Sune and the two U-perms turn only R and U.
    for (const id of ['the-sune', 'u-perm-counterclockwise', 'u-perm-clockwise']) {
      expect(parseMoves(getMatchProblem(id)!.referenceSolution).every((move) => 'RU'.includes(move.face)), id).toBe(true);
    }
    // Nothing shorter with these two faces, as far as this file looks: no solution within 13 moves.
    // (`npm run hard-problems` looks two moves further, to 15, which settles it; that takes about 5 seconds.)
    expect(twoFaceSearch(13)).toBeNull();
    expect(problem.provenOptimal).toBeUndefined();
  });

  it('57. Six Moves, No More: the first seed that needs all six, a limit with no slack, and one way home', () => {
    const { problem, start } = match(NO_SLACK.id);
    expect(noSlackSeed()).toBe(1);
    const { scramble, solution } = optimumOfScramble(1)!;
    expect(scramble).toBe(randomScramble(6, 1));
    expect(scrambleOf(problem)).toBe(scramble);
    expect(problem.referenceSolution).toBe(solution);
    expect(solution).toBe(invert(scramble));
    expect([problem.bestKnownMoves, problem.constraints?.maxMoves, problem.provenOptimal]).toEqual([6, 6, true]);
    expect([difficultyForMoves(6), problem.difficulty]).toEqual(['Easy', 'Hard']);
    expect(problem.difficultyNote).toBeTruthy();
    // The description shows no scramble: the way has to be found.
    expect(problem.scrambleShown).toBeUndefined();
    expect(problem.description).not.toContain(scramble);

    // Every six-move solution, found by meeting in the middle: three moves on from the start, three back from solved.
    const threes: Move[][] = [];
    const grow = (prefix: Move[]) => {
      if (prefix.length === 3) return void threes.push(prefix);
      for (const move of ALL_MOVES) if (prefix.length === 0 || prefix[prefix.length - 1].face !== move.face) grow([...prefix, move]);
    };
    grow([]);
    const reached = new Map<string, Move[][]>();
    for (const first of threes) {
      const key = stateToString(applyMoves(start, first));
      reached.set(key, [...(reached.get(key) ?? []), first]);
    }
    const solutions = new Set<string>();
    for (const last of threes) {
      for (const first of reached.get(stateToString(applyMoves(solved, invertMoves(last)))) ?? []) {
        if (first[2].face !== last[0].face) solutions.add(formatMoves([...first, ...last]));
      }
    }
    expect([...solutions]).toEqual([solution]);

    // The hints: the left face is never turned, no face twice in a row, the first turn is of the right face.
    const moves = parseMoves(solution);
    expect(moves.some((move) => move.face === 'L')).toBe(false);
    expect([...new Set(moves.map((move) => move.face))].sort().join('')).toBe('BDFRU');
    expect(moves.every((move, i) => i === 0 || move.face !== moves[i - 1].face)).toBe(true);
    expect(moves[0].face).toBe('R');
    // Green stickers on the front face: four at the start, six after the first turn, eight after the second.
    expect([green(start), green(applyMoves(start, moves.slice(0, 1))), green(applyMoves(start, moves.slice(0, 2)))]).toEqual([4, 6, 8]);
    expect(COLOR_NAMES.F).toBe('green');
  });

  it('58. Twin Cubes: the sequence of problem 19 undoes itself, so it solves one cube as it patterns the other', () => {
    const { problem, cubes, references } = twins();
    const pattern = getMatchProblem(TWINS.patternProblem)!;
    expect(pattern.number).toBe(19);
    expect(problem.referenceSolutions).toEqual([pattern.referenceSolution]);
    expect(formatMoves(references[0])).toBe("U F B' L2 U2 L2 F' B U2 L2 U");
    // Done twice, it brings a cube back to where it was.
    expect(orderByRepeating(pattern.referenceSolution)).toBe(2);
    // The first cube starts as the pattern and must be solved; the second starts solved and must make the pattern.
    const patterned = byId(TWINS.patternProblem).goal;
    expect(cubes[0].start).toEqual(patterned);
    expect(cubes[0].goal).toEqual(solved);
    expect(cubes[1].start).toEqual(solved);
    expect(cubes[1].goal).toEqual(patterned);
    expect(PATTERN_CHECKS['cross-on-every-face'].test(cubes[1].goal)).toBe(true);
    expect(problem.moveMode).toBe('shared');
    expect([references[0].length, problem.difficulty, expectedDifficulty(problem)]).toEqual([11, 'Medium', 'Medium']);
  });

  it('59. The Whole Method in Five Stages: the stages are the recipe, and each one keeps what came before', () => {
    const { problem, start, stages } = fiveStages();
    expect(start).toEqual(fiveStagesStart());
    expect(start).toEqual(randomState(59));
    expect(stages.map((stage) => stage.title)).toEqual([
      'The white cross',
      'The bottom layer',
      'The bottom two layers',
      'The yellow face',
      'The whole cube',
    ]);
    expect(problem.stages.map((stage) => stage.mask)).toEqual(STAGES.map((stage) => stage.mask));
    expect(problem.stages.every((stage) => stage.goal.kind === 'solved')).toBe(true);
    // Each mask counts more than the one before: 4 edges; 4 corners more; 4 edges more; the rest of the top face; everything.
    const counted = stages.map((stage) => stage.mask.filter(Boolean).length);
    expect(counted.every((count, i) => i === 0 || count > counted[i - 1])).toBe(true);
    expect(counted[4]).toBe(54);
    for (let i = 1; i < stages.length; i++) expect(stages[i - 1].mask.every((counts, k) => !counts || stages[i].mask[k]), `stage ${i + 1}`).toBe(true);
    // The yellow-face stage is the two layers plus every sticker of the top face.
    const topFace = STICKERS.filter((sticker) => sticker.face === 'U');
    expect(topFace.every((sticker) => stages[3].mask[sticker.index])).toBe(true);
    expect(topFace.every((sticker) => stages[2].mask[sticker.index])).toBe(false);
    expect(COLOR_NAMES.U).toBe('yellow');
    // The reference lengths the hint speaks of.
    expect(stages.map((stage) => stage.reference.length)).toEqual([7, 21, 22, 21, 18]);
    expect(summaryRow(problem).bestKnownMoves).toBe('89');
    expect(problem.hints.explanation).toContain('89 in all');
    // The problems the second hint points to are the ones it says they are.
    const titled = (numbers: number[]) => numbers.map((number) => PROBLEMS.find((p) => p.number === number)!.id);
    expect(titled([4, 5, 27, 30, 31, 32, 33, 7, 8])).toEqual([
      'white-cross', 'first-layer', 'cross-plus-one-corner', 'first-two-layers', 'middle-layer-edge-insertion', 'yellow-cross', 'yellow-face', 'corner-cycle', 'the-t-perm',
    ]);
    expect(titled([35, 36, 37, 38, 39, 40]).every((id) => id.includes('perm'))).toBe(true);
  });

  it('59: the cross is the shortest possible, and every later stage ends on the cube its recipe names', { timeout: 60_000 }, async () => {
    const { problem, stages } = fiveStages();
    // Stage 1 is what the search returns, so no shorter way to the cross exists. Stages 2 to 5 are the
    // solver's way from where one stage ends to the next target. (One call builds all five; the search
    // inside it is the slow part.)
    const solver = await getSolver();
    expect(problem.referenceSolutions).toEqual(await stageReferences(solver));
    expect(FIVE_STAGES.crossCap).toBe(7);
    expect(stages[0].reference).toHaveLength(7);
    const targets = stageTargets();
    for (let i = 1; i < stages.length; i++) expect(stages[i].after, `stage ${i + 1}`).toEqual(targets[i]);
    expect(isSolved(stages[4].after)).toBe(true);
    // The targets have what their stage asks and are otherwise random: the first two are not solved further.
    expect(notHome(targets[1]!, FIRST_LAYER)).toEqual([]);
    expect(notHome(targets[1]!, FIRST_TWO_LAYERS).length).toBeGreaterThan(0);
    expect(notHome(targets[2]!, FIRST_TWO_LAYERS)).toEqual([]);
    // The yellow-face target is the two-layer target with every top piece turned yellow side up, and nothing moved.
    const yellow = yellowFaceState(FIVE_STAGES.targetSeeds.yellowFace);
    expect(targets[3]).toEqual(yellow);
    expect(STICKERS.filter((sticker) => sticker.face === 'U').every((sticker) => yellow[sticker.index] === 'U')).toBe(true);
    expect(toCubies(yellow).corners.map((c) => c.piece)).toEqual(toCubies(targets[2]!).corners.map((c) => c.piece));
    expect(toCubies(yellow).edges.map((e) => e.piece)).toEqual(toCubies(targets[2]!).edges.map((e) => e.piece));
    expect(checkReachable(yellow).reachable).toBe(true);
    expect(isSolved(yellow)).toBe(false);
  });
});

describe('validation: cubes with their own moves', () => {
  const TWIN = "R U F'";
  const independent: MultiProblem = { ...sampleMulti, id: 'own-moves', number: 956, moveMode: 'independent', referenceSolutions: [TWIN, TWIN] };
  const withProof = (index: number, base: MultiProblem = independent) =>
    base.cubes.map((cube, i) => (i === index ? { ...cube, provenOptimal: true } : cube));

  it('the same cube twice is fine when each is turned by itself, and still refused when they are turned together', () => {
    const same = [sampleMulti.cubes[0], sampleMulti.cubes[0]];
    expect(validateProblem({ ...independent, cubes: same })).toEqual([]);
    expect(validateProblem({ ...sampleMulti, cubes: same })).toEqual(['cubes 1 and 2 are the same: same start, goal and mask']);
  });

  it('a cube that claims its reference is the shortest is checked by search', () => {
    // Three moves from solved, and nothing shorter: the claim holds.
    expect(validateProblem({ ...independent, cubes: withProof(0) })).toEqual([]);
    expect(validateProblem({ ...independent, cubes: [...withProof(0).slice(0, 1), ...withProof(1).slice(1)] })).toEqual([]);
    // A longer way round that claims to be the shortest: the search names a shorter one.
    const long = "R U F' D D2 D";
    expect(validateProblem({ ...independent, cubes: withProof(1), referenceSolutions: [TWIN, "R U B B' F'"] })).toEqual([
      "cube 2: the reference solution is not the shortest: R U F' (3 moves) also reaches its goal",
      "the reference solution for cube 2 turns the same face twice in a row (B B')",
    ].reverse());
    expect(long).toBeTruthy();
  });

  it('the claim cannot be made beyond the proof limit, or for cubes turned together', () => {
    const nine = "R U F' L D B' R' U' F";
    const cubes = [
      { start: { kind: 'scramble', moves: invert(nine) } as const, goal: { kind: 'solved' } as const, provenOptimal: true },
      independent.cubes[1],
    ];
    expect(validateProblem({ ...independent, cubes, referenceSolutions: [nine, TWIN], difficulty: 'Medium' })).toEqual([
      'cube 1: provenOptimal can only be claimed up to 7 moves, where the search can check it (this has 9)',
    ]);
    expect(PROVABLE_MOVES).toBe(7);
    expect(validateProblem({ ...sampleMulti, cubes: withProof(1, sampleMulti) })).toEqual([
      'cube 2: provenOptimal is only checked for independent moves; remove it',
    ]);
  });

  it('singleFaces: the one face a goal is about, or nothing if it is about more', () => {
    const front = STICKERS.map((sticker) => sticker.face === 'F');
    const top = STICKERS.map((sticker) => sticker.face === 'U');
    expect(singleFaces([front, top, front])).toEqual(['F', 'U', 'F']);
    expect(singleFaces([front, layerMask('D')])).toBeNull();
    expect(singleFaces([front, STICKERS.map(() => false)])).toBeNull();
    expect(singleFaces([])).toEqual([]);
    // Centres never move, so a mask that also counts all six of them is still about one face.
    const withCentres = STICKERS.map((sticker) => sticker.face === 'F' || pieceKind(sticker.cubie) === 'center');
    expect(singleFaces([withCentres])).toEqual(['F']);
    expect(singleFaces([STICKERS.map((sticker) => pieceKind(sticker.cubie) === 'center')])).toBeNull();
  });
});

describe('Mosaic (problem 60)', () => {
  const problem = PROBLEMS.find((p): p is MultiProblem => p.id === MOSAIC.id)!;
  const { cubes, references } = resolveMulti(problem);
  const faces = cubeFaces();
  /** The six rows of six that four front faces make, side by side in a 2 by 2 square. */
  const picture = (states: readonly CubeState[]) =>
    [0, 1].flatMap((band) => [0, 1, 2].map((row) => faceRows(states[band * 2], 'F')[row] + faceRows(states[band * 2 + 1], 'F')[row]));

  it('is the sixtieth problem: four cubes, each turned by itself, every one starting solved', () => {
    expect([problem.number, problem.kind, problem.moveMode, problem.difficulty, problem.tags]).toEqual([
      60, 'multi', 'independent', 'Hard', ['Work backwards', 'Patterns'],
    ]);
    expect(cubes).toHaveLength(4);
    for (const cube of cubes) expect(cube.start).toEqual(solved);
    // No cube names a face to be shown from: all four are seen from the front, as every cube is.
    expect(problem.cubes.every((cube) => cube.viewFace === undefined)).toBe(true);
    expect(cubes.map((cube) => cube.viewFace)).toEqual(['F', 'F', 'F', 'F']);
    expect(validateProblem(problem)).toEqual([]);
  });

  it('only the front face of each cube counts', () => {
    for (const cube of cubes) {
      const counted = STICKERS.filter((sticker) => cube.mask[sticker.index] && pieceKind(sticker.cubie) !== 'center');
      expect(counted).toHaveLength(8);
      expect(counted.every((sticker) => sticker.face === 'F')).toBe(true);
      // The recipe's mask says the same about every sticker that can move.
      expect(STICKERS.every((s) => pieceKind(s.cubie) === 'center' || cube.mask[s.index] === FRONT_ONLY[s.index])).toBe(true);
    }
    expect(singleFaces(cubes.map((cube) => cube.mask))).toEqual(['F', 'F', 'F', 'F']);
  });

  it('the four goals are what the recipe builds, and their front faces are the picture', () => {
    cubes.forEach((cube, i) => {
      expect(cube.goal, `cube ${i + 1}`).toEqual(goalState(i));
      expect(faceRows(cube.goal, 'F'), `cube ${i + 1}`).toEqual(faces[i]);
      expect(checkReachable(cube.goal).reachable, `cube ${i + 1}`).toBe(true);
    });
    const letters = MOSAIC.picture.map((row) => row.replace(/#/g, MOSAIC.figure).replace(/\./g, MOSAIC.background));
    expect(picture(cubes.map((cube) => cube.goal))).toEqual(letters);
    expect(letters).toEqual(['UUUUUU', 'UFUUFU', 'UUUUUU', 'FUUUUF', 'UFFFFU', 'UUUUUU']);
    // A green smiley on yellow.
    expect([COLOR_NAMES[MOSAIC.figure], COLOR_NAMES[MOSAIC.background]]).toEqual(['green', 'yellow']);
    // It starts all green.
    expect(picture(cubes.map((cube) => cube.start))).toEqual(Array.from({ length: 6 }, () => 'FFFFFF'));
  });

  it('the picture is drawn around the four centres, which cannot move', () => {
    // The centres of the four front faces sit at these places in the picture: the eyes and the ends of the mouth.
    for (const [row, column] of [[1, 1], [1, 4], [4, 1], [4, 4]]) expect(MOSAIC.picture[row][column]).toBe('#');
    expect(MOSAIC.figure).toBe('F');
    // Eight stickers of the figure in all: the four centres, two more for the mouth, two for its corners.
    expect(MOSAIC.picture.join('').split('#')).toHaveLength(9);
    // The two top cubes need the same face: eight yellow stickers round the centre.
    expect(faces[0]).toEqual(['UUU', 'UFU', 'UUU']);
    expect(faces[1]).toEqual(faces[0]);
    // On each bottom cube two of the eight stickers round the centre are green, as at the start.
    for (const face of [faces[2], faces[3]]) expect(face.join('').split('F')).toHaveLength(4);
    // Yellow is the top face's colour: exactly four corners and four edges carry it.
    expect([...CORNER_NAMES, ...EDGE_NAMES].filter((piece) => piece.includes('U'))).toHaveLength(8);
  });

  it('every reference is what our own search returns: six moves, and nothing shorter exists', { timeout: 60_000 }, async () => {
    const refuse = () => Promise.reject(new Error('the solver was not needed'));
    for (let cube = 0; cube < 4; cube++) {
      expect(problem.referenceSolutions[cube], `cube ${cube + 1}`).toBe(searchReference(cube));
      expect(references[cube], `cube ${cube + 1}`).toHaveLength(6);
      expect(faceRows(applyMoves(solved, references[cube]), 'F'), `cube ${cube + 1}`).toEqual(faces[cube]);
      // Search first; the solver is not asked when the search finds a way.
      expect(await referenceFor(cube, refuse), `cube ${cube + 1}`).toEqual({
        method: 'search',
        reference: problem.referenceSolutions[cube],
        proven: true,
        completionsTried: 0,
      });
      expect(problem.cubes[cube].provenOptimal, `cube ${cube + 1}`).toBe(true);
      // Proven apart from the recipe: no sequence of five moves or fewer makes the face.
      expect(findShortestSolution(solved, cubes[cube].goal, cubes[cube].mask, 5), `cube ${cube + 1}`).toBeNull();
    }
    expect(MOSAIC.proofLimit).toBe(PROVABLE_MOVES);
    expect(summaryRow(problem).bestKnownMoves).toBe('24');
    expect(expectedDifficulty(problem)).toBe('Hard');
  });

  it('the fallback works, though this problem does not need it: the shortest of several whole cubes solved by the solver', { timeout: 60_000 }, async () => {
    const solver = await getSolver();
    const { reference, seed, tried } = await solverReference(2, solver, [1, 2, 3, 4]);
    expect(tried).toBe(4);
    expect([1, 2, 3, 4]).toContain(seed);
    // It makes the same face, in many more moves than the search needs.
    expect(faceRows(applyMoves(solved, reference), 'F')).toEqual(faces[2]);
    expect(countMoves(reference)).toBeGreaterThan(6);
    // It is the shortest of the four, and the first of them if several are as short.
    const lengths = await Promise.all([1, 2, 3, 4].map(async (s) => countMoves(await solver.solveBetween(solved, goalState(2, s)))));
    expect(countMoves(reference)).toBe(Math.min(...lengths));
    expect(seed).toBe(lengths.indexOf(Math.min(...lengths)) + 1);
    // A search that is given too little room finds nothing, which is when the fallback would be used.
    expect(searchReference(2, 5)).toBeNull();
  });

  it('can be played: a picture of four front faces, one move list per cube, and a proven total', () => {
    const play = toPlayable(problem)!;
    expect([play.setup.mode, play.setup.starts.length, play.setup.stages.length]).toEqual(['independent', 4, 1]);
    expect(play.faceGoals).toEqual(['F', 'F', 'F', 'F']);
    expect(play.cubeLabels).toEqual(['Cube 1', 'Cube 2', 'Cube 3', 'Cube 4']);
    expect(play.reference).toHaveLength(24);
    expect(play.referenceTargets).toEqual([0, 1, 2, 3].flatMap((cube) => Array.from({ length: 6 }, () => cube)));
    expect([play.bestKnownMoves, play.provenOptimal]).toEqual([24, true]);
    expect(referenceLines(problem)!.map((line) => line.label)).toEqual(['Cube 1', 'Cube 2', 'Cube 3', 'Cube 4']);
    // "Work backwards" and "Patterns" are both tags in use.
    expect(ALL_TAGS).toEqual(expect.arrayContaining(['Work backwards', 'Patterns']));
  });
});
