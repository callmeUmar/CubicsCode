/**
 * The validator on puzzles other than the 3x3: the registry rule (rating =
 * track rating), which kinds each track allows, and the generic rules for
 * match, possible and cycle problems, which go through the shared core.
 *
 * Every rule has a fixture that is deliberately broken in one way, and the
 * message it must fail with. The good fixtures are built here from the core,
 * not typed in.
 */
import { describe, expect, it } from 'vitest';
import { applyMoves, buildToolkit, countMoves, cubeNotation, cubePuzzle, isPictureReachable, picture, pictureGoalTest, randomState, seededRandom, sequenceOrder, solvedState } from '../../core';
import { createOptimalSolver } from '../../core/solvers';
import { turnedInPlace } from '../../core/testing/assemblies';
import { orderByRepeating } from '../../engine';
import { PUZZLE_REGISTRY } from '../../puzzles/registry';
import {
  PROBLEMS,
  computedAnswer,
  ratingOf,
  summaryRow,
  validateProblem,
  validateSet,
  type CycleProblem,
  type MatchProblem,
  type PossibleProblem,
  type Problem,
  type Puzzle,
} from '..';
import { puzzleContext, resolvePuzzleGoal, resolvePuzzleStart } from '../resolvePuzzle';
// The rules for puzzles other than the 3x3 install themselves when imported.
import '../validatePuzzle';

const provenance = (...items: string[]) => Object.fromEntries(items.map((item) => [item, { source: 'computed' as const }]));
const common = { title: 'A fixture', description: 'A fixture.', hints: { nudge: 'n', firstSteps: 'f', explanation: 'e' } };
/** The picture, as a sticker string, of a cube after a sequence from solved. */
const stickersAfter = (size: number, text: string) => {
  const puzzle = cubePuzzle(size);
  return picture(puzzle, applyMoves(puzzle, solvedState(puzzle), cubeNotation(size).parse(text))).join('');
};
/** The same with one corner turned in its place: real pieces, but out of reach. */
const stickersWithTwistedCorner = (size: number, text: string) => {
  const puzzle = cubePuzzle(size);
  const toolkit = buildToolkit(puzzle);
  const corner = puzzle.pieces.find((piece) => piece.stickers.length === 3 && !puzzle.reference.includes(piece.index))!;
  const state = applyMoves(puzzle, solvedState(puzzle), cubeNotation(size).parse(text));
  return picture(puzzle, turnedInPlace(toolkit, state, corner.index, 1)).join('');
};

// --- Good fixtures -----------------------------------------------------------

/** 4x4: undo three moves; the search proves three is the fewest. */
const match4: MatchProblem = {
  ...common,
  id: 'fixture-match-4x4',
  number: 801,
  puzzle: '4x4',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  start: { kind: 'scramble', moves: "Rw U2 2F'" },
  goal: { kind: 'solved' },
  referenceSolution: "2F U2 Rw'",
  bestKnownMoves: 3,
  provenOptimal: true,
  provenance: provenance('start', 'goal', 'reference'),
};

/** 5x5: reach a picture, held as shown. */
const match5: MatchProblem = {
  ...match4,
  id: 'fixture-match-5x5',
  number: 802,
  puzzle: '5x5',
  start: { kind: 'scramble', moves: "3Rw 2U'" },
  goal: { kind: 'moves', moves: 'F' },
  held: 'asShown',
  referenceSolution: "2U 3Rw' F",
};

/** 2x2: a random state written as stickers, solved by the exact solver, which also proves the reference shortest. */
const match2: MatchProblem = (() => {
  const toolkit = buildToolkit(cubePuzzle(2));
  const state = randomState(toolkit, seededRandom(5));
  const solution = createOptimalSolver(toolkit).solve(state);
  return {
    ...match4,
    id: 'fixture-match-2x2',
    number: 803,
    puzzle: '2x2',
    difficulty: solution.length <= 8 ? 'Easy' : 'Medium',
    start: { kind: 'state', stickers: picture(toolkit.puzzle, state).join('') },
    referenceSolution: cubeNotation(2).format(solution),
    bestKnownMoves: solution.length,
  };
})();

const possibleNo: PossibleProblem = {
  ...common,
  id: 'fixture-impossible-4x4',
  number: 804,
  puzzle: '4x4',
  kind: 'possible',
  difficulty: 'Easy',
  difficultyNote: 'A fixture.',
  tags: ['Impossible or not?'],
  position: stickersWithTwistedCorner(4, 'Rw U'),
  answer: 'impossible',
  breaks: 'the total twist of the 8 pieces with 3 stickers',
  explanation: 'One corner is twisted.',
  provenance: provenance('position'),
};

const possibleYes: PossibleProblem = {
  ...possibleNo,
  id: 'fixture-possible-4x4',
  number: 805,
  position: stickersAfter(4, "Rw U 2F'"),
  answer: 'possible',
  breaks: undefined,
  referenceSolution: "2F U' Rw'",
  provenance: provenance('position', 'reference'),
};

const cycle4: CycleProblem = {
  ...common,
  id: 'fixture-cycle-4x4',
  number: 806,
  puzzle: '4x4',
  kind: 'cycle',
  difficulty: 'Easy',
  difficultyNote: 'A fixture.',
  tags: ['Cycles'],
  sequence: 'Rw U',
  provenance: provenance('sequence'),
};

const GOOD: readonly Problem[] = [match4, match5, match2, possibleNo, possibleYes, cycle4];
const reasonsFor = <P extends Problem>(good: P, changes: Partial<P> | Record<string, unknown>) => validateProblem({ ...good, ...changes } as P);

describe('problems on other puzzles: the good fixtures', () => {
  it.each(GOOD.map((problem) => [problem.id, problem] as const))('%s passes', (_id, problem) => {
    expect(validateProblem(problem)).toEqual([]);
  });

  it('pass as a set, and the same scramble on two puzzles is not the same problem twice', () => {
    expect(validateSet(GOOD)).toEqual([]);
    const sameOnFive: MatchProblem = { ...match4, id: 'fixture-match-5x5-twin', number: 820, puzzle: '5x5' };
    expect(validateProblem(sameOnFive)).toEqual([]);
    expect(validateSet([...GOOD, sameOnFive])).toEqual([]);
  });

  it('the same problem twice on one puzzle is reported', () => {
    const twin = (problem: Problem, number: number) => ({ ...problem, id: `${problem.id}-twin`, number });
    expect(validateSet([match4, twin(match4, 821)])).toEqual([
      { problemId: 'fixture-match-4x4-twin', reason: 'has the same start, goal and mask as "fixture-match-4x4" (number 801)' },
    ]);
    expect(validateSet([possibleYes, twin(possibleYes, 822)])[0].reason).toBe('shows the same position as "fixture-possible-4x4" (number 805)');
    // Two spellings of the same sequence are one cycle problem.
    expect(validateSet([cycle4, { ...cycle4, id: 'fixture-cycle-4x4-twin', number: 823, sequence: '2Rw U' }])[0].reason).toBe(
      'has a sequence that does the same to the puzzle as the one in "fixture-cycle-4x4" (number 806)',
    );
  });
});

describe('rating = track rating', () => {
  it('every problem carries the rating of its puzzle\'s track, whatever its own level', () => {
    expect(ratingOf(match4)).toBe('Medium');
    expect(ratingOf(match2)).toBe('Easy');
    const harder: MatchProblem = { ...match4, difficulty: 'Hard' };
    expect(ratingOf(harder)).toBe('Medium');
    // All 60 existing problems are on the 3x3 track, rated Medium; their own levels are untouched.
    expect(new Set(PROBLEMS.map(ratingOf))).toEqual(new Set(['Medium']));
    expect(new Set(PROBLEMS.map((problem) => problem.difficulty))).toEqual(new Set(['Easy', 'Medium', 'Hard']));
    for (const entry of PUZZLE_REGISTRY) expect(ratingOf({ puzzle: entry.id })).toBe(entry.rating);
  });

  it('a puzzle that is not a track has no rating, and validation rejects it', () => {
    expect(ratingOf({ puzzle: 'megaminx' })).toBeNull();
    expect(reasonsFor(match4, { puzzle: 'megaminx' as Puzzle })).toEqual(['puzzle must be one of 2x2, 3x3, 4x4, 5x5, 6x6, 7x7 (got "megaminx")']);
    expect(reasonsFor(match4, { puzzle: undefined as unknown as Puzzle })).toEqual(['puzzle must be one of 2x2, 3x3, 4x4, 5x5, 6x6, 7x7 (got undefined)']);
  });

  it('the summary row shows the puzzle, its rating and the problem\'s level', () => {
    expect(summaryRow(match4)).toEqual({
      number: 801,
      id: 'fixture-match-4x4',
      puzzle: '4x4',
      rating: 'Medium',
      kind: 'match',
      difficulty: 'Easy',
      tags: 'Warm-up',
      bestKnownMoves: '3',
      provenOptimal: 'yes',
      constraints: '-',
      answer: '-',
    });
    expect(summaryRow(match2)).toMatchObject({ puzzle: '2x2', rating: 'Easy' });
    expect(summaryRow({ ...match4, puzzle: 'megaminx' as Puzzle })).toMatchObject({ puzzle: 'megaminx', rating: '?' });
    expect(summaryRow(PROBLEMS[0])).toMatchObject({ puzzle: '3x3', rating: 'Medium' });
  });
});

describe('which kinds a track allows', () => {
  it('predict, multi and chain are 3x3-only, with a clear message', () => {
    for (const kind of ['predict', 'multi', 'chain'] as const) {
      expect(reasonsFor(match4, { kind })).toEqual([`kind "${kind}" is only available on the 3x3 for now; on the 4x4 cube a problem can be: match, possible, cycle`]);
    }
    expect(reasonsFor(match2, { kind: 'chain' })).toEqual(['kind "chain" is only available on the 3x3 for now; on the 2x2 cube a problem can be: match, possible, cycle']);
  });

  it('a kind that does not exist is still reported as such', () => {
    expect(reasonsFor(match4, { kind: 'race' })).toEqual(['kind must be one of match, predict, possible, cycle, multi, chain (got "race")']);
  });

  it('the parts of a match problem that only the 3x3 has are refused elsewhere', () => {
    expect(reasonsFor(match4, { pattern: { visualOnly: 'look' } })).toContain('"pattern" (a named pattern check) is only available on the 3x3 for now');
    expect(reasonsFor(match4, { effect: { says: 'x', effect: {} } })).toContain('"effect" (a start built from a written effect) is only available on the 3x3 for now');
    expect(reasonsFor(match4, { commutator: { a: 'R', b: 'U' } })).toContain('"commutator" (a reference checked as a commutator) is only available on the 3x3 for now');
  });
});

describe('match on other puzzles: reading the data', () => {
  it('notation is the puzzle\'s own', () => {
    expect(reasonsFor(match4, { referenceSolution: "2F U2 M'" })[0]).toMatch(/^start, goal or reference solution cannot be read: Invalid move "M'" on the 4x4/);
    // 3Rw is a move of the 5x5 and not of the 2x2.
    expect(reasonsFor(match2, { referenceSolution: '3Rw' })[0]).toMatch(/cannot be read: Invalid move "3Rw" on the 2x2/);
    expect(reasonsFor(match4, { start: { kind: 'scramble', moves: 'R Q' } })[0]).toMatch(/cannot be read: Invalid move "Q" on the 4x4/);
  });

  it('a state must have the puzzle\'s number of stickers, and be made of its real pieces', () => {
    expect(reasonsFor(match4, { start: { kind: 'state', stickers: 'UUU' } })).toEqual([
      'start, goal or reference solution cannot be read: A state of the 4x4 cube needs 96 stickers, got 3.',
    ]);
    // A 3x3 state is not a 4x4 state.
    expect(reasonsFor(match4, { goal: { kind: 'state', stickers: stickersAfter(3, 'R') } })[0]).toMatch(/needs 96 stickers, got 54\.$/);
    expect(reasonsFor(match4, { start: { kind: 'state', stickers: 'U'.repeat(96) } })).toEqual([
      'start, goal or reference solution cannot be read: The start is not the 4x4 cube put together from its real pieces.',
    ]);
    expect(reasonsFor(match4, { start: { kind: 'recipe' } })[0]).toMatch(/Unknown kind of start: "recipe"$/);
    expect(reasonsFor(match4, { goal: { kind: 'recipe' } })[0]).toMatch(/Unknown kind of goal: "recipe"$/);
  });

  it('spaces in a sticker string are ignored, as on the 3x3', () => {
    const spaced = (match2.start as { stickers: string }).stickers.replace(/(.{4})/g, '$1 ');
    expect(spaced).toContain(' ');
    expect(reasonsFor(match2, { start: { kind: 'state', stickers: spaced } })).toEqual([]);
  });

  it('a mask has one entry per sticker of the puzzle, and "held" is one of two words', () => {
    expect(reasonsFor(match4, { mask: new Array(54).fill(true) })).toEqual([
      'start, goal or reference solution cannot be read: The mask must have 96 entries for the 4x4 cube (got 54).',
    ]);
    expect(reasonsFor(match4, { held: 'upside down' })).toEqual(['start, goal or reference solution cannot be read: held must be "any" or "asShown" (got "upside down").']);
  });
});

describe('match on other puzzles: reachability, reference, metric', () => {
  it('a mask that counts nothing', () => {
    expect(reasonsFor(match4, { mask: new Array(96).fill(false) })).toContain('the mask counts no sticker at all, so every state would be the goal');
  });

  it('a start that no turning can reach', () => {
    expect(reasonsFor(match4, { start: { kind: 'state', stickers: stickersWithTwistedCorner(4, "Rw U2 2F'") } })).toContain(
      'the start cannot be reached by turning a real 4x4 cube',
    );
  });

  it('a goal, with every sticker counting, that no turning can reach', () => {
    expect(reasonsFor(match4, { goal: { kind: 'state', stickers: stickersWithTwistedCorner(4, '') } })).toContain(
      'the goal cannot be reached by turning a real 4x4 cube',
    );
  });

  it('a reference solution that does not reach the goal', () => {
    expect(reasonsFor(match4, { referenceSolution: "2F U2 Rw" })).toContain('the reference solution does not take the start to the goal');
  });

  it('the goal is judged with the puzzle held any way, unless the problem says as shown', () => {
    // Ending turned over is still solved.
    expect(reasonsFor(match4, { start: { kind: 'scramble', moves: "x Rw U2 2F'" } })).toEqual([]);
    // match5's goal is a picture: the cube with its front face turned. Start with the cube turned round (y2):
    // the same three moves, finishing with the face that is now at the back, end on that picture turned round.
    const turnedRound = { start: { kind: 'scramble', moves: "y2 3Rw 2U'" } as const, referenceSolution: "2U 3Rw' B" };
    expect(reasonsFor(match5, { ...turnedRound, held: 'any' })).toEqual([]);
    // Held as shown (match5's own setting), the picture turned round is not the goal.
    expect(reasonsFor(match5, turnedRound)).toContain('the reference solution does not take the start to the goal');
    // A different face turned is a different picture however the cube is held.
    expect(reasonsFor(match5, { referenceSolution: "2U 3Rw' B", held: 'any' })).toContain('the reference solution does not take the start to the goal');
  });

  it('a reference solution that turns the whole puzzle, or the same block twice in a row', () => {
    expect(reasonsFor(match4, { referenceSolution: "2F U2 Rw' x" })).toContain('the reference solution turns the whole puzzle (x), which is not a move; leave it out');
    expect(reasonsFor(match4, { referenceSolution: "2F U U Rw'" })).toContain('the reference solution turns the same block of layers twice in a row (U U)');
    // A face and the wide turn of the same face are different blocks: allowed.
    expect(reasonsFor(match4, { start: { kind: 'scramble', moves: 'R Rw' }, referenceSolution: "Rw' R'", bestKnownMoves: 2 })).toEqual([]);
  });

  it('bestKnownMoves is counted in the puzzle\'s metric: a wide turn and an inner layer are one move each', () => {
    expect(countMoves(cubePuzzle(4), cubeNotation(4).parse(match4.referenceSolution))).toBe(3);
    expect(reasonsFor(match4, { bestKnownMoves: 4 })).toContain('bestKnownMoves is 4 but the reference solution has 3 moves (block-turn metric)');
  });

  it('a start that already matches the goal', () => {
    expect(reasonsFor(match4, { start: { kind: 'scramble', moves: 'x' }, referenceSolution: '', bestKnownMoves: 0 })).toContain(
      'the start already matches the goal, so there is nothing to solve',
    );
  });
});

describe('match on other puzzles: constraints', () => {
  const constrained = { start: { kind: 'scramble', moves: "U R'" } as const, referenceSolution: "R U'", bestKnownMoves: 2 };

  it('a good constrained problem passes, and its constraints show in the summary', () => {
    const problem = { ...match4, ...constrained, constraints: { allowedMoves: ['R', 'U'], maxMoves: 3 } } as MatchProblem;
    expect(validateProblem(problem)).toEqual([]);
    expect(summaryRow(problem).constraints).toBe('only R U, max 3');
  });

  it('allowedMoves must name blocks of layers of the puzzle', () => {
    expect(reasonsFor(match4, { ...constrained, constraints: { allowedMoves: [] } })).toContain('constraints: allowedMoves must list at least one block of layers');
    expect(reasonsFor(match4, { ...constrained, constraints: { allowedMoves: ['R', 'Q'] } })[0]).toMatch(/^constraints: allowedMoves contains Invalid move "Q" on the 4x4/);
    expect(reasonsFor(match4, { ...constrained, constraints: { allowedMoves: ['R', "U'"] } })).toContain(
      'constraints: allowedMoves contains "U\'" is not the name of a block of layers of the 4x4 cube',
    );
    expect(reasonsFor(match4, { ...constrained, constraints: { allowedMoves: ['R', 'x'] } })).toContain(
      'constraints: allowedMoves contains "x" is not the name of a block of layers of the 4x4 cube',
    );
  });

  it('maxMoves must be a whole number of at least 1', () => {
    expect(reasonsFor(match4, { ...constrained, constraints: { maxMoves: 0 } })).toContain('constraints: maxMoves must be a whole number of at least 1 (got 0)');
    expect(reasonsFor(match4, { ...constrained, constraints: { maxMoves: 2.5 } })).toContain('constraints: maxMoves must be a whole number of at least 1 (got 2.5)');
  });

  it('the reference must keep to the allowed blocks and to the limit', () => {
    expect(reasonsFor(match4, { ...constrained, constraints: { allowedMoves: ['R', 'F'] } })).toContain(
      "the reference solution uses U', but only turns of R, F are allowed",
    );
    expect(reasonsFor(match4, { ...constrained, constraints: { maxMoves: 1 } })).toContain('maxMoves is 1 but bestKnownMoves is 2, so no known solution fits the limit');
  });

  it('"shortest" means shortest with the allowed blocks only', () => {
    // From "R": one move (R') without constraints, but with only Rw and 2R allowed it takes two.
    const viaInner = { start: { kind: 'scramble', moves: 'R' } as const, referenceSolution: "Rw' 2R", bestKnownMoves: 2 };
    expect(reasonsFor(match4, viaInner)).toContain("the reference solution is not the shortest: R' (1 move) also reaches the goal");
    expect(reasonsFor(match4, { ...viaInner, constraints: { allowedMoves: ['Rw', '2R'] } })).toEqual([]);
  });
});

describe('match on other puzzles: what the description promises', () => {
  const upperFace = cubePuzzle(4).sites.map((site) => site.face === 'U');

  it('alreadySolved needs words and a mask of the right size, a mention, and to be true', () => {
    const start = { kind: 'scramble', moves: "D 2R' D2" } as const;
    const base = { start, referenceSolution: "D2 2R D'", description: 'The top face is done. Finish it.' };
    // "2R" moves stickers of the top face, so only a promise about something else holds; here the promise is false.
    expect(reasonsFor(match4, { ...base, alreadySolved: [{ what: 'the top face', mask: upperFace }] })).toContain(
      'the description promises "the top face" already solved at the start, but the start does not have it solved',
    );
    const lowerOnly = { start: { kind: 'scramble', moves: 'D' } as const, referenceSolution: "D'", bestKnownMoves: 1, description: 'The top face is done. Finish it.' };
    expect(reasonsFor(match4, { ...lowerOnly, alreadySolved: [{ what: 'the top face', mask: upperFace }] })).toEqual([]);
    expect(reasonsFor(match4, { ...lowerOnly, description: 'Finish it.', alreadySolved: [{ what: 'the top face', mask: upperFace }] })).toEqual([
      'the description does not mention "the top face", which the problem promises already solved at the start',
    ]);
    expect(reasonsFor(match4, { ...lowerOnly, alreadySolved: [{ what: 'the top face', mask: new Array(54).fill(true) }] })).toEqual([
      'alreadySolved: each entry needs a "what" in words and a mask of the right size',
    ]);
  });

  it('scrambleShown: the description must show the scramble, and a promised shortcut must be one', () => {
    const shown = { description: "Undo Rw U2 2F' as shown." };
    expect(reasonsFor(match4, { ...shown, scrambleShown: 'plain' })).toEqual([]);
    expect(reasonsFor(match4, { scrambleShown: 'plain' })).toEqual(['the description does not show the scramble "Rw U2 2F\'"']);
    expect(reasonsFor(match4, { ...shown, scrambleShown: 'loud' })).toEqual(['scrambleShown must be "plain" or "shortcut" (got "loud")']);
    expect(reasonsFor(match4, { ...shown, scrambleShown: 'shortcut' })).toEqual([
      'the description promises a shortcut, but the reference solution (3 moves) is not shorter than the scramble it shows (3 moves)',
    ]);
    expect(reasonsFor(match2, { scrambleShown: 'plain' })).toEqual(['scrambleShown is set, but the start is not written as a scramble']);
    // A real shortcut: four turns that amount to one.
    const long = { start: { kind: 'scramble', moves: "R Rw' 2R U" } as const, referenceSolution: "U'", bestKnownMoves: 1, description: "Undo R Rw' 2R U quickly." };
    expect(reasonsFor(match4, { ...long, scrambleShown: 'shortcut' })).toEqual([]);
  });
});

describe('match on other puzzles: optimality and level', () => {
  it('a shorter solution found by the search is reported', () => {
    expect(reasonsFor(match4, { start: { kind: 'scramble', moves: 'R' }, referenceSolution: "Rw' 2R", bestKnownMoves: 2 })).toEqual([
      "the reference solution is not the shortest: R' (1 move) also reaches the goal",
    ]);
  });

  it('a solution the search proves shortest must say so', () => {
    expect(reasonsFor(match4, { provenOptimal: false })).toEqual(['the search shows no shorter solution exists, so this should be marked provenOptimal: true']);
    expect(reasonsFor(match4, { provenOptimal: undefined })).toEqual(['the search shows no shorter solution exists, so this should be marked provenOptimal: true']);
  });

  it('beyond what the search can check, "shortest" cannot be claimed', () => {
    // Six moves on the 4x4: more than the search can rule out.
    const six = { start: { kind: 'scramble', moves: "Rw U2 2F' L 3Uw B2" } as const, referenceSolution: "B2 3Uw' L' 2F U2 Rw'", bestKnownMoves: 6 };
    expect(reasonsFor(match4, six)).toEqual(['provenOptimal can only be claimed up to 5 moves on the 4x4 cube, where the search can check it (this has 6)']);
    expect(reasonsFor(match4, { ...six, provenOptimal: false })).toEqual([]);
    // Held as shown there are more moves to try, and the limit is the one measured for that.
    const seven = { start: { kind: 'scramble', moves: "3Rw 2U' F R 2D L2 B'" } as const, goal: { kind: 'solved' } as const, held: 'asShown' as const };
    expect(reasonsFor(match5, { ...seven, referenceSolution: "B L2 2D' R' F' 2U 3Rw'", bestKnownMoves: 7 })).toEqual([
      'provenOptimal can only be claimed up to 4 moves on the 5x5 cube, where the search can check it (this has 7)',
    ]);
  });

  it('on the 2x2 the exact solver settles it at any length', () => {
    expect(match2.bestKnownMoves).toBeGreaterThanOrEqual(6);
    expect(reasonsFor(match2, { provenOptimal: false })).toEqual(['the exact solver shows no shorter solution exists, so this should be marked provenOptimal: true']);
    // A longer way round: the solver's answer, then a turn and its undoing in two different spellings.
    const longer = `${match2.referenceSolution} U2 U2`;
    expect(reasonsFor(match2, { referenceSolution: `${match2.referenceSolution} R L' R' L`, bestKnownMoves: match2.bestKnownMoves + 4, difficulty: 'Medium' }).some((reason) => reason.startsWith('the reference solution is not the shortest: '))).toBe(true);
    expect(longer.length).toBeGreaterThan(0);
  });

  it('the level follows the number of moves unless a note says why not', () => {
    expect(reasonsFor(match4, { difficulty: 'Hard' })).toEqual(['difficulty is Hard but 3 moves means Easy by the rule; change it or give the reason in difficultyNote']);
    expect(reasonsFor(match4, { difficulty: 'Hard', difficultyNote: 'It needs an idea that is new on this puzzle.' })).toEqual([]);
  });

  it('provenance is needed as on the 3x3', () => {
    expect(reasonsFor(match4, { provenance: provenance('start', 'goal') })).toEqual(['provenance is missing for "reference"']);
  });
});

describe('possible on other puzzles', () => {
  it('the answer is the checker\'s, never the stored one', () => {
    // An impossible position is listed with the rule it breaks, which the checker works out.
    expect(computedAnswer(possibleNo)).toBe('impossible: breaks the total twist of the 8 pieces with 3 stickers');
    expect(computedAnswer(possibleYes)).toBe('possible');
    expect(computedAnswer({ ...possibleNo, answer: 'possible' })).toBe('impossible: breaks the total twist of the 8 pieces with 3 stickers');
    expect(reasonsFor(possibleNo, { answer: 'possible' })).toEqual(['the stored answer is "possible", but the checker says this position cannot be reached by turning the puzzle']);
    expect(reasonsFor(possibleYes, { answer: 'impossible' })).toContain(
      'the stored answer is "impossible", but the checker says this position can be reached by turning the puzzle',
    );
    expect(reasonsFor(possibleNo, { answer: 'maybe' })).toContain('answer must be "possible" or "impossible" (got "maybe")');
  });

  it('pieces that look alike are allowed for: two swapped corners are possible on a 4x4', () => {
    // On a 3x3 two swapped corners cannot be reached. On a 4x4 the centres, which look alike, can make up for it.
    const puzzle = cubePuzzle(4);
    const corners = puzzle.pieces.filter((piece) => piece.stickers.length === 3 && !puzzle.reference.includes(piece.index));
    const solved = solvedState(puzzle);
    const swapped = Uint16Array.from({ length: solved.length }, (_, piece) =>
      piece === corners[0].index ? solved[corners[1].index] : piece === corners[1].index ? solved[corners[0].index] : solved[piece],
    );
    expect(computedAnswer({ ...possibleNo, breaks: undefined, position: picture(puzzle, swapped).join('') })).toBe('possible');
  });

  it('the position must be readable, made of real pieces, and not already solved', () => {
    expect(reasonsFor(possibleNo, { position: 'UUU' })).toEqual(['the position cannot be read: A position of the 4x4 cube needs 96 stickers, got 3.']);
    expect(reasonsFor(possibleNo, { position: 'U'.repeat(96) })).toEqual(['the position is not the 4x4 cube put together from its real pieces']);
    expect(computedAnswer({ ...possibleNo, position: 'U'.repeat(96) })).toBe('?');
    expect(reasonsFor(possibleYes, { position: stickersAfter(4, 'y'), referenceSolution: 'U' })).toContain('the position is the solved 4x4 cube, so there is nothing to decide');
  });

  it('a possible position proves itself with a solution; an impossible one has none', () => {
    expect(reasonsFor(possibleNo, { referenceSolution: 'R', provenance: provenance('position', 'reference') })).toEqual([
      'an impossible position cannot have a reference solution',
    ]);
    expect(reasonsFor(possibleYes, { referenceSolution: undefined })).toContain('a possible position needs a reference solution that solves it');
    expect(reasonsFor(possibleYes, { referenceSolution: "2F U' Rw" })).toEqual(['the reference solution does not solve the position']);
    expect(reasonsFor(possibleYes, { referenceSolution: "2F U' M" })[0]).toMatch(/^the reference solution cannot be read: Invalid move "M" on the 4x4/);
    expect(reasonsFor(possibleYes, { referenceSolution: "2F U' Rw' x" })).toEqual(['the reference solution turns the whole puzzle (x), which is not a move; leave it out']);
    expect(reasonsFor(possibleYes, { referenceSolution: "2F U' Rw Rw2" })).toEqual(['the reference solution turns the same block of layers twice in a row (Rw Rw2)']);
  });

  it('its level is set by hand and needs the reason, and it needs an explanation', () => {
    expect(reasonsFor(possibleNo, { difficultyNote: undefined })).toEqual(['kind "possible" has no difficulty rule, so difficultyNote must say why this one is Easy']);
    expect(reasonsFor(possibleNo, { explanation: ' ' })).toEqual(['explanation is missing']);
  });
});

describe('cycle on other puzzles', () => {
  it('the answer is computed: the repeats that bring back the identical state', () => {
    const puzzle = cubePuzzle(4);
    const order = sequenceOrder(puzzle, cubeNotation(4).parse('Rw U'));
    expect(computedAnswer(cycle4)).toBe(String(order));
    expect(order).toBeGreaterThan(1);
    expect(computedAnswer({ ...cycle4, sequence: 'R' })).toBe('4');
    expect(computedAnswer({ ...cycle4, sequence: 'R M' })).toBe('?');
  });

  it('a sequence that looks solved before every piece is back is refused: the answer must not depend on how it is judged', () => {
    // R U on a 5x5: after 105 repeats it is solved to look at, but two face centres are then a quarter turn round,
    // and every piece is back only after 420.
    const five: CycleProblem = { ...cycle4, id: 'fixture-cycle-5x5', number: 830, puzzle: '5x5', sequence: 'R U' };
    expect(validateProblem(five)).toEqual([
      'the 5x5 cube is solved again after doing the sequence 105 times, but every piece is back in its own place only after 420; a cycle problem must have one answer however it is judged',
    ]);
    expect(orderByRepeating('R U')).toBe(105);
    expect(computedAnswer(five)).toBe('420 (solved after 105)');
    // The same two turns on the 2x2, and the same idea with wide turns on the 5x5, have one answer and pass.
    expect(validateProblem({ ...five, puzzle: '2x2' })).toEqual([]);
    expect(computedAnswer({ ...five, puzzle: '2x2' })).toBe('15');
    expect(validateProblem({ ...five, sequence: 'Rw U' })).toEqual([]);
    // Two halves of an axis turned the same way are a turn of the whole cube: solved at once, pieces back after four.
    expect(validateProblem({ ...cycle4, sequence: "Rw Lw'" })).toEqual([
      'the 4x4 cube is solved again after doing the sequence 1 time, but every piece is back in its own place only after 4; a cycle problem must have one answer however it is judged',
    ]);
    // On a 4x4 nothing turns unseen, but centres that look alike change places.
    const swap: CycleProblem = { ...cycle4, sequence: '2R' };
    expect(computedAnswer(swap)).toBe('4');
  });

  it('a stored answer is refused', () => {
    expect(reasonsFor(cycle4, { answer: 240 })).toEqual(['a cycle problem must not store its answer; it is computed from the sequence (remove "answer")']);
    expect(reasonsFor(cycle4, { repeats: 3 })).toEqual(['a cycle problem must not store its answer; it is computed from the sequence (remove "repeats")']);
  });

  it('the sequence must be readable, have moves, and be worth counting', () => {
    expect(reasonsFor(cycle4, { sequence: 'Rw Q' })[0]).toMatch(/^the sequence cannot be read: Invalid move "Q" on the 4x4/);
    expect(reasonsFor(cycle4, { sequence: '  ' })).toEqual(['the sequence has no moves']);
    expect(reasonsFor(cycle4, { sequence: 'Rw x' })).toEqual(['the sequence turns the whole puzzle (x), which is not a move; leave it out']);
    expect(reasonsFor(cycle4, { sequence: 'Rw Rw U' })).toEqual(['the sequence turns the same block of layers twice in a row (Rw Rw)']);
    // Three different blocks that add up to nothing.
    expect(reasonsFor(cycle4, { sequence: "Rw 2R' R'" })).toEqual(['the sequence leaves the puzzle as it was after one go, so there is nothing to count']);
    expect(reasonsFor(cycle4, { difficultyNote: '' })).toEqual(['kind "cycle" has no difficulty rule, so difficultyNote must say why this one is Easy']);
  });
});

describe('the 3x3 problems, asked of the core as well', () => {
  const context = puzzleContext('3x3');
  const { puzzle, notation } = context;

  it('every match problem\'s reference takes its start to its goal in the core too, in the same number of moves', () => {
    const matches = PROBLEMS.filter((problem): problem is MatchProblem => problem.kind === 'match');
    expect(matches.length).toBe(47);
    for (const problem of matches) {
      const start = resolvePuzzleStart(context, problem.start);
      const goal = resolvePuzzleGoal(context, problem.goal);
      // On the 3x3 the centres fix how the cube is held.
      const reaches = pictureGoalTest(puzzle, goal, problem.mask, 'asShown');
      const reference = notation.parse(problem.referenceSolution);
      expect(reaches(applyMoves(puzzle, start, reference)), problem.id).toBe(true);
      expect(reaches(start), problem.id).toBe(false);
      expect(countMoves(puzzle, reference), problem.id).toBe(problem.bestKnownMoves);
    }
  });

  it('every possible problem gets the same answer from the core\'s checker', () => {
    const possibles = PROBLEMS.filter((problem): problem is PossibleProblem => problem.kind === 'possible');
    expect(possibles.length).toBe(3);
    for (const problem of possibles) {
      // The 3x3 track's own answer (cube3x3's three invariants) ...
      expect(computedAnswer(problem)).toBe(problem.answer);
      // ... and the core's, from the same 54 stickers.
      const stickers = [...problem.position.replace(/\s+/g, '')];
      expect(isPictureReachable(context.toolkit, stickers) ? 'possible' : 'impossible', problem.id).toBe(problem.answer);
    }
  });

  it('cycle answers: the 3x3 track counts until the cube looks solved, which the core reproduces', () => {
    const cycles = PROBLEMS.filter((problem): problem is CycleProblem => problem.kind === 'cycle');
    expect(cycles.length).toBe(3);
    for (const problem of cycles) {
      const stored = Number(computedAnswer(problem));
      const identical = sequenceOrder(puzzle, notation.parse(problem.sequence));
      // Every piece is back only at a multiple of the count the 3x3 track uses (centres may still be turned).
      expect(identical % stored, problem.id).toBe(0);
      // And the cube looks solved again exactly when the 3x3 track says.
      let state = solvedState(puzzle);
      const solvedPicture = picture(puzzle, state).join('');
      let looksSolvedAfter = 0;
      for (let repeat = 1; repeat <= stored && looksSolvedAfter === 0; repeat++) {
        state = applyMoves(puzzle, state, notation.parse(problem.sequence));
        if (picture(puzzle, state).join('') === solvedPicture) looksSolvedAfter = repeat;
      }
      expect(looksSolvedAfter, problem.id).toBe(stored);
    }
  });
});
