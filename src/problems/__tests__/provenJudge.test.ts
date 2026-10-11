/**
 * "Proven" means proven against the judge's own rule (Stage 3, Step 1.8b).
 *
 * A problem that says "solvable in N moves and not in fewer" is judged, on its
 * page, by one test: the goal picture on the places that count, with pieces
 * that look alike standing in for each other, and with the cube held any way
 * round where the problem allows it. The search that proves the claim uses that
 * very test, so a solve the page accepts can never be shorter than the proof
 * allows.
 *
 * The fixture here is a 4x4 that LOOKS solved without every piece being home:
 * R U done 105 times. Every face is one colour, but the four centre pieces of
 * two faces have gone a quarter turn round, and only after 420 repeats is every
 * piece back.
 */
import { describe, expect, it } from 'vitest';
import { isReachable } from '../../core/group/toolkit';
import { applyMoves, isSolved, picture, rotateWhole, sameState, solvedState, solvedTest, type PuzzleState } from '../../core/model';
import { blockMoves, blockMovesUpToRotation, findShortestSolution } from '../../core/solvers/search';
import { needsAtLeast } from '../../mix/puzzleMix';
import { createPuzzleSessionReducer, initialPuzzleSession, type PuzzleSetup } from '../../session/puzzleSession';
import { ALL_PROBLEMS, validateProblem, type MatchProblem } from '..';
import { puzzleContext, resolvePuzzleMatch } from '../resolvePuzzle';
// The rules for puzzles other than the 3x3 install themselves when imported.
import '../validatePuzzle';

const context = puzzleContext('4x4');
const { puzzle, notation, toolkit } = context;
const solved = solvedState(puzzle);
const after = (moves: string, from: PuzzleState = solved) => applyMoves(puzzle, from, notation.parse(moves));

/** R U, 105 times: a 4x4 that looks solved, with centre pieces away from home. */
const LOOKS_SOLVED_MOVES = Array.from({ length: 105 }, () => 'R U').join(' ');
const looksSolved = after(LOOKS_SOLVED_MOVES);
/** Every piece is where it started and turned as it started, however the cube is held. */
const everyPieceHome = (state: PuzzleState) => Array.from({ length: puzzle.rotations.size }, (_, r) => rotateWhole(puzzle, state, r)).some((held) => sameState(held, solved));

const fixture: MatchProblem = {
  id: 'fixture-looks-solved',
  number: 990,
  title: 'A fixture that looks solved',
  puzzle: '4x4',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description: 'A fixture.',
  // Three moves on top of the cube that looks solved.
  start: { kind: 'scramble', moves: `${LOOKS_SOLVED_MOVES} Rw U2 2F'` },
  goal: { kind: 'solved' },
  referenceSolution: "2F U2 Rw'",
  bestKnownMoves: 3,
  provenOptimal: true,
  provenance: { start: { source: 'computed' }, goal: { source: 'computed' }, reference: { source: 'computed' } },
  hints: { nudge: 'n', firstSteps: 'f', explanation: 'e' },
};

describe('a position that looks solved without every piece being home', () => {
  it('is what the fixture is: every face one colour, a reachable state, and not the solved state', () => {
    expect(picture(puzzle, looksSolved)).toEqual(picture(puzzle, solved));
    expect(isReachable(toolkit, looksSolved)).toBe(true);
    expect(sameState(looksSolved, solved)).toBe(false);
    expect(everyPieceHome(looksSolved)).toBe(false);
    // Which pieces are away: centre pieces only, each in the place of one of the same colour.
    const away = puzzle.pieces.filter((piece) => looksSolved[piece.index] !== solved[piece.index]);
    expect(away.length).toBeGreaterThan(0);
    expect(away.every((piece) => piece.stickers.length === 1)).toBe(true);
  });

  it('the judge calls it solved: the solved rule, and the goal test a problem page uses', () => {
    expect(isSolved(puzzle, looksSolved)).toBe(true);
    expect(solvedTest(puzzle)(looksSolved)).toBe(true);
    expect(resolvePuzzleMatch(fixture).isGoal(looksSolved)).toBe(true);
    // Held another way round it is still solved, where the problem allows any way.
    expect(resolvePuzzleMatch(fixture).isGoal(after('x y', looksSolved))).toBe(true);
    // Mix asks the same judge how far a state is from solved.
    expect(needsAtLeast(puzzle, looksSolved, 1)).toBe(false);
    expect(needsAtLeast(puzzle, after("Rw U2 2F'", looksSolved), 3)).toBe(true);
    expect(needsAtLeast(puzzle, after("Rw U2 2F'", looksSolved), 4)).toBe(false);
  });

  it('the search that proves a claim uses that judge: three moves reach it, where "every piece home" would say none do', () => {
    const start = after("Rw U2 2F'", looksSolved);
    const judge = resolvePuzzleMatch(fixture).isGoal;
    for (const moves of [blockMovesUpToRotation(puzzle), blockMoves(puzzle)]) {
      expect(findShortestSolution(puzzle, start, judge, { maxDepth: 2, moves })).toBeNull();
      expect(findShortestSolution(puzzle, start, judge, { maxDepth: 3, moves })).toHaveLength(3);
    }
    // A search that wanted every piece home finds nothing in three moves: it would be proving a different claim.
    // (These moves leave one corner where it is, and it is at home here, so "home however the cube is held" is
    // simply "the solved state".)
    expect(everyPieceHome(start)).toBe(false);
    expect(findShortestSolution(puzzle, start, (state) => sameState(state, solved), { maxDepth: 3, moves: blockMovesUpToRotation(puzzle) })).toBeNull();
  }, 60_000);

  it('the validator accepts the three-move reference and proves it shortest, by the judge\'s rule', { timeout: 60_000 }, () => {
    expect(validateProblem(fixture)).toEqual([]);
    // It is proven, so it must say so.
    expect(validateProblem({ ...fixture, provenOptimal: undefined })).toEqual(['the search shows no shorter solution exists, so this should be marked provenOptimal: true']);
    // A longer way that also works is refused, with the shorter one named. (The two extra moves turn the whole
    // cube: the top half and the bottom half the same way.)
    expect(validateProblem({ ...fixture, referenceSolution: "2F U2 Rw' Uw Dw'", bestKnownMoves: 5, provenOptimal: undefined })).toEqual([
      "the reference solution is not the shortest: 2F U2 Rw' (3 moves) also reaches the goal",
    ]);
    // And the cube that only looks solved is, for a problem, already solved: there is nothing to do.
    expect(validateProblem({ ...fixture, start: { kind: 'scramble', moves: LOOKS_SOLVED_MOVES } })).toContain('the start already matches the goal, so there is nothing to solve');
  });

  it('the page judges a solve the same way: three moves end the attempt as solved', () => {
    const resolved = resolvePuzzleMatch(fixture);
    const setup: PuzzleSetup = { puzzle, start: resolved.start, isGoal: resolved.isGoal };
    const reduce = createPuzzleSessionReducer(setup);
    let state = initialPuzzleSession(setup);
    for (const move of resolved.reference) state = reduce(state, { type: 'move', move, now: 1000 });
    expect(state.result).toEqual({ moves: 3, timeMs: 0, solutionViewed: false });
    expect(everyPieceHome(state.state)).toBe(false);
  });
});

describe('a cube held another way round', () => {
  // Rw and Lw' together turn the whole 4x4: it stays solved, and not one piece is where it was.
  const turnedOver: MatchProblem = { ...fixture, id: 'fixture-turned-over', start: { kind: 'scramble', moves: "Rw Lw' U 2F'" }, referenceSolution: "2F U'", bestKnownMoves: 2 };

  it('is solved by the solved rule, so a solve need not turn it back', () => {
    expect(isSolved(puzzle, after("Rw Lw'"))).toBe(true);
    expect(sameState(after("Rw Lw'"), solved)).toBe(false);
    expect(validateProblem(turnedOver)).toEqual([]);
  });

  it('a reference that does turn it back is not the shortest, and the proof says so', () => {
    expect(validateProblem({ ...turnedOver, referenceSolution: "2F U' Lw Rw'", bestKnownMoves: 4, provenOptimal: undefined })).toEqual([
      "the reference solution is not the shortest: 2F U' (2 moves) also reaches the goal",
    ]);
  });

  it('where a problem says the cube must be held as shown, the judge and the proof both hold it so', () => {
    const asShown: MatchProblem = { ...turnedOver, held: 'asShown', referenceSolution: "2F U' Lw Rw'", bestKnownMoves: 4, provenOptimal: true };
    // Now the two extra moves are needed, and four is proven.
    expect(resolvePuzzleMatch(asShown).isGoal(after("Rw Lw'"))).toBe(false);
    expect(validateProblem(asShown)).toEqual([]);
    expect(validateProblem({ ...asShown, referenceSolution: "2F U'", bestKnownMoves: 2 })).toContain('the reference solution does not take the start to the goal');
  });
});

describe('the ten "proven" starter problems are proven with their own page\'s judge', () => {
  const proven = [61, 62, 66, 67, 71, 72, 76, 77, 80, 81].map((number) => ALL_PROBLEMS.find((problem) => problem.number === number) as MatchProblem);

  it.each(proven.map((problem) => [problem.number, problem.id, problem] as const))('%i %s: the goal is the solved rule, any way round, with every sticker counting', (_n, _id, problem) => {
    const resolved = resolvePuzzleMatch(problem);
    expect(problem.provenOptimal).toBe(true);
    expect([resolved.held, resolved.goalIsSolved, resolved.mask.every(Boolean), resolved.showsTarget]).toEqual(['any', true, true, true]);
    const { puzzle: own } = resolved.context;
    // The page's judge and the solved rule agree on the start, on the end, and on a cube that is turned over.
    const end = applyMoves(own, resolved.start, resolved.reference);
    expect([resolved.isGoal(resolved.start), resolved.isGoal(end), isSolved(own, end)]).toEqual([false, true, true]);
    expect(resolved.isGoal(rotateWhole(own, end, 5))).toBe(true);
  });

  it.each(proven.filter((problem) => problem.bestKnownMoves === 3).map((problem) => [problem.number, problem.id, problem] as const))(
    '%i %s: no two moves reach the goal, trying every block of layers',
    (_n, _id, problem) => {
      const resolved = resolvePuzzleMatch(problem);
      const { puzzle: own } = resolved.context;
      expect(findShortestSolution(own, resolved.start, resolved.isGoal, { maxDepth: 2, moves: blockMoves(own) })).toBeNull();
    },
  );
});
