/**
 * The starter problems of the 2x2, 4x4, 5x5, 6x6 and 7x7 tracks (Stage 3, Step
 * 1.8b; numbers 61 to 83).
 *
 * Every problem file is compared with what its recipe gives
 * (scripts/starter-recipes.ts), so nothing in them can have been typed in or
 * edited by hand; every one passes the validator; and what the hints and
 * descriptions say about the moves is checked against the moves themselves.
 */
import { describe, expect, it } from 'vitest';
import { STARTER_NUMBERS, STARTER_RECIPES, FLIPPED_EDGE_CANDIDATE, type StarterBuild } from '../../../scripts/starter-recipes';
import { countMoves } from '../../core/metric';
import { applyMoves, isSolved, picture, solvedState } from '../../core/model';
import { ALL_PROBLEMS, PROBLEMS, ratingOf, validateProblem, validateSet, validateTitles, type MatchProblem, type PossibleProblem, type Problem } from '..';
import { brokenRulesName, puzzleContext, resolvePuzzleCycle, resolvePuzzleMatch, resolvePuzzlePossible } from '../resolvePuzzle';
// The rules for puzzles other than the 3x3 install themselves when imported.
import '../validatePuzzle';

const STARTERS = ALL_PROBLEMS.filter((problem) => problem.puzzle !== '3x3');
const byNumber = (number: number) => ALL_PROBLEMS.find((problem) => problem.number === number)!;
const match = (number: number) => byNumber(number) as MatchProblem;
const possible = (number: number) => byNumber(number) as PossibleProblem;

/** The part of a problem file that its recipe accounts for, in the recipe's shape. */
function builtPart(problem: Problem): StarterBuild | null {
  switch (problem.kind) {
    case 'match':
      return { kind: 'match', start: problem.start, referenceSolution: problem.referenceSolution, bestKnownMoves: problem.bestKnownMoves };
    case 'possible':
      return { kind: 'possible', position: problem.position, ...(problem.referenceSolution === undefined ? {} : { referenceSolution: problem.referenceSolution }) };
    case 'cycle':
      return { kind: 'cycle', sequence: problem.sequence };
    default:
      return null;
  }
}

describe('the starter set', () => {
  it('is 23 problems, numbered 61 to 83 after the 3x3 track\'s 60', () => {
    expect(PROBLEMS).toHaveLength(60);
    expect(STARTERS.map((problem) => problem.number)).toEqual(Array.from({ length: 23 }, (_, i) => 61 + i));
    expect(STARTER_NUMBERS).toEqual(STARTERS.map((problem) => problem.number));
    expect(ALL_PROBLEMS.map((problem) => problem.number)).toEqual(Array.from({ length: 83 }, (_, i) => i + 1));
  });

  it('has 5, 5, 5, 4 and 4 problems for the 2x2, 4x4, 5x5, 6x6 and 7x7, each with the rating of its puzzle', () => {
    const count = (puzzle: string) => STARTERS.filter((problem) => problem.puzzle === puzzle).length;
    expect(['2x2', '4x4', '5x5', '6x6', '7x7'].map(count)).toEqual([5, 5, 5, 4, 4]);
    expect([...new Set(STARTERS.filter((problem) => problem.puzzle === '2x2').map(ratingOf))]).toEqual(['Easy']);
    expect([...new Set(STARTERS.filter((problem) => problem.puzzle !== '2x2').map(ratingOf))]).toEqual(['Medium']);
  });

  it('uses only the kinds these tracks can have, and every level within each track', () => {
    expect([...new Set(STARTERS.map((problem) => problem.kind))].sort()).toEqual(['cycle', 'match', 'possible']);
    for (const puzzle of ['2x2', '4x4', '5x5', '6x6', '7x7']) {
      const levels = new Set(STARTERS.filter((problem) => problem.puzzle === puzzle).map((problem) => problem.difficulty));
      expect([...levels].sort(), puzzle).toEqual(['Easy', 'Hard', 'Medium']);
    }
  });

  it('every title on the site is different, and every id', () => {
    const titles = ALL_PROBLEMS.map((problem) => problem.title.toLowerCase());
    expect(new Set(titles).size).toBe(ALL_PROBLEMS.length);
    expect(new Set(ALL_PROBLEMS.map((problem) => problem.id)).size).toBe(ALL_PROBLEMS.length);
    expect(validateSet(ALL_PROBLEMS)).toEqual([]);
    expect(validateTitles(ALL_PROBLEMS)).toEqual([]);
  });

  it.each(STARTERS.map((problem) => [problem.number, problem.id, problem] as const))('%i %s passes the validator', (_number, _id, problem) => {
    expect(validateProblem(problem)).toEqual([]);
  });
});

describe('every starter problem is what its recipe gives', () => {
  it.each(STARTER_NUMBERS.map((number) => [number, byNumber(number).id] as const))('%i %s', async (number) => {
    const { seed: _seed, ...built } = (await STARTER_RECIPES[number]()) as StarterBuild & { seed?: number };
    expect(builtPart(byNumber(number))).toEqual(built);
  });

  it('a seed that a recipe chose is the one the problem\'s provenance records, and it starts at the problem\'s number', async () => {
    for (const number of [62, 65, 67, 70, 72, 75, 77, 79, 81, 83]) {
      const built = (await STARTER_RECIPES[number]()) as StarterBuild & { seed?: number };
      expect(built.seed, String(number)).toBeGreaterThanOrEqual(number);
      expect(match(number).provenance.start.note, String(number)).toContain(`seed ${built.seed}`);
    }
  });
});

describe('what the problems claim', () => {
  it('the proven ones are proven, and the full solves of the big cubes show no move target', () => {
    const proven = STARTERS.filter((problem): problem is MatchProblem => problem.kind === 'match' && problem.provenOptimal === true).map((problem) => problem.number);
    expect(proven).toEqual([61, 62, 65, 66, 67, 71, 72, 76, 77, 80, 81]);
    const untargeted = STARTERS.filter((problem): problem is MatchProblem => problem.kind === 'match' && problem.target === 'none').map((problem) => problem.number);
    expect(untargeted).toEqual([70, 75, 79, 83]);
    // Every match problem is one or the other: none is left with an unproven number to aim for.
    expect(STARTERS.filter((problem) => problem.kind === 'match').map((problem) => problem.number)).toEqual([...proven, ...untargeted].sort((a, b) => a - b));
  });

  it('a reference that is the scramble reversed is exactly that, and solves the cube', () => {
    for (const number of [75, 79, 83]) {
      const problem = match(number);
      const { context, start, reference } = resolvePuzzleMatch(problem);
      expect(problem.start.kind).toBe('scramble');
      const scramble = context.notation.parse((problem.start as { moves: string }).moves);
      const back = [...scramble].reverse().map((move) => ({ ...move, turns: context.puzzle.axes[move.axis].order - move.turns }));
      expect(context.notation.format(back), String(number)).toBe(problem.referenceSolution);
      expect(isSolved(context.puzzle, applyMoves(context.puzzle, start, reference))).toBe(true);
      // The number of random moves the description names is the number there are.
      expect(scramble).toHaveLength({ 75: 60, 79: 80, 83: 100 }[number]!);
      expect(problem.description).toContain(`${scramble.length} random moves`);
      // Written with the WCA's own names only: a face, or a face with the layers behind it.
      for (const name of (problem.start as { moves: string }).moves.split(' ')) expect(name).toMatch(/^(?:[URFDLB]|[2-9]?[URFDLB]w)['2]?$/);
    }
  });

  it('the answers are worked out, and are what the proposal said they would be', () => {
    expect(resolvePuzzleCycle(byNumber(63) as never)).toMatchObject({ order: 15, solvedAfter: 15, looksTheSameAfter: 15 });
    expect(resolvePuzzleCycle(byNumber(68) as never)).toMatchObject({ order: 15, solvedAfter: 15, looksTheSameAfter: 15 });
    const verdicts = Object.fromEntries([64, 69, 73, 74, 78, 82].map((number) => [number, resolvePuzzlePossible(possible(number)).reachable]));
    expect(verdicts).toEqual({ 64: true, 69: true, 73: false, 74: true, 78: true, 82: false });
    for (const number of [64, 69, 73, 74, 78, 82]) expect(possible(number).answer, String(number)).toBe(verdicts[number] ? 'possible' : 'impossible');
  });

  it('each impossible position names the rule it breaks, and the name is the checker\'s', () => {
    expect(brokenRulesName(resolvePuzzlePossible(possible(73)).broken)).toBe('the total twist of the 12 pieces with 2 stickers');
    expect(possible(73).breaks).toBe('the total twist of the 12 pieces with 2 stickers');
    expect(resolvePuzzlePossible(possible(73)).broken).toEqual([{ kind: 'twist', moveOrbit: 2, modulus: 2, pieces: 12, stickers: 2, value: 1, wanted: 0 }]);
    expect(brokenRulesName(resolvePuzzlePossible(possible(82)).broken)).toBe('the 6 pieces with 1 sticker that are held still');
    expect(possible(82).breaks).toBe('the 6 pieces with 1 sticker that are held still');
    expect(resolvePuzzlePossible(possible(82)).broken).toEqual([{ kind: 'frame', pieces: 6, stickers: 1 }]);
    // The explanations teach those rules in their own words.
    expect(possible(73).explanation).toMatch(/number that are flipped is always even/);
    expect(possible(82).explanation).toMatch(/fixed to the core/);
    // A possible position names none.
    for (const number of [64, 69, 74, 78]) expect(possible(number).breaks).toBeUndefined();
  });

  it('the twin positions differ only in what the proposal said: one piece, or one layer more', () => {
    // 73 and 74: the same edge of a 5x5; the middle piece in one, the two outer pieces in the other.
    const differs = (number: number) => {
      const { context, position } = resolvePuzzlePossible(possible(number));
      const solved = picture(context.puzzle, solvedState(context.puzzle));
      return position.filter((colour, i) => colour !== solved[i]).length;
    };
    expect([differs(69), differs(73), differs(74)]).toEqual([4, 2, 4]);
    // 78 and 82: the centre blocks of top and bottom, 16 stickers each on the 6x6 and 25 each on the 7x7.
    expect([differs(78), differs(82)]).toEqual([32, 50]);
    expect(differs(64)).toBe(4);
  });

  it('problem 69\'s reference is the remembered candidate, and it does solve the position built from stickers', () => {
    const problem = possible(69);
    expect(problem.referenceSolution).toBe(FLIPPED_EDGE_CANDIDATE);
    expect(problem.provenance.reference.source).toBe('memory');
    const { context, state } = resolvePuzzlePossible(problem);
    const moves = context.notation.parse(problem.referenceSolution!);
    expect(countMoves(context.puzzle, moves)).toBe(15);
    expect(problem.explanation).toContain('in 15 moves');
    expect(isSolved(context.puzzle, applyMoves(context.puzzle, state!, moves))).toBe(true);
    // The same sequence written with wide turns, which was tried first, does not.
    const wide = context.notation.parse(FLIPPED_EDGE_CANDIDATE.replace(/2([RL])/g, '$1w'));
    expect(isSolved(context.puzzle, applyMoves(context.puzzle, state!, wide))).toBe(false);
  });
});

describe('what the hints say about the moves is true of the moves', () => {
  const tokens = (number: number) => match(number).referenceSolution.split(' ');

  it('61, 66, 71, 76, 80: the warm-ups are three moves, undone last one first', () => {
    expect(tokens(61)).toEqual(["F'", 'U', "R'"]);
    expect(tokens(66)).toEqual(['2F', 'U2', "Rw'"]);
    expect(tokens(71)).toEqual(['2F', "3U'", "Rw'"]);
    expect(tokens(76)).toEqual(["2F'", '2-3Uw', "3Rw'"]);
    expect(tokens(80)).toEqual(["2-3Fw'", '4U', "3Rw'"]);
    // The middle layers are the middle layers.
    expect(puzzleContext('5x5').notation.parse('3U')[0]).toMatchObject({ from: 2, to: 2 });
    expect(puzzleContext('7x7').notation.parse('4U')[0]).toMatchObject({ from: 3, to: 3 });
    // 3Rw is half of a 6x6, and Rw half of a 4x4.
    expect(puzzleContext('6x6').notation.parse('3Rw')[0]).toMatchObject({ from: 3, to: 5 });
    expect(puzzleContext('4x4').notation.parse('Rw')[0]).toMatchObject({ from: 2, to: 3 });
  });

  it('62: the reference turns only the right and the back face, in six moves', () => {
    expect(new Set(tokens(62).map((token) => token[0]))).toEqual(new Set(['R', 'B']));
    expect(tokens(62)).toHaveLength(6);
  });

  it('65: the shortest solution is as long as the list shows', () => {
    expect(match(65).bestKnownMoves).toBe(tokens(65).length);
    expect(match(65).difficultyNote).toBeTruthy();
  });

  it('67: it starts with the two inner layers between top and bottom, and every move after that is a half turn', () => {
    expect(tokens(67)[0]).toBe('2-3Uw');
    expect(puzzleContext('4x4').notation.parse('2-3Uw')[0]).toMatchObject({ axis: 1, from: 1, to: 2 });
    expect(tokens(67).slice(1).every((token) => token.endsWith('2'))).toBe(true);
    expect(tokens(67)).toContain('3Bw2');
  });

  it('72: it starts with 2-3Uw, then a plain quarter turn of the right face; 2-4Fw and 3R are what the hint says', () => {
    expect(tokens(72).slice(0, 2)).toEqual(['2-3Uw', 'R']);
    expect(tokens(72)).toEqual(expect.arrayContaining(['2-4Fw', '3R']));
    expect(puzzleContext('5x5').notation.parse('2-4Fw')[0]).toMatchObject({ from: 1, to: 3 });
    expect(puzzleContext('5x5').notation.parse('3R')[0]).toMatchObject({ from: 2, to: 2 });
  });

  it("77: it starts with 5Uw', which leaves only the bottom layer, then two layers at the back", () => {
    expect(tokens(77).slice(0, 2)).toEqual(["5Uw'", "Bw'"]);
    expect(puzzleContext('6x6').notation.parse('5Uw')[0]).toMatchObject({ axis: 1, from: 1, to: 5 });
    expect(tokens(77)).toEqual(expect.arrayContaining(['3Lw2', '2D2']));
  });

  it('81: it starts with a half turn of the left face, then the four bottom layers', () => {
    expect(tokens(81).slice(0, 2)).toEqual(['L2', '4Dw']);
    expect(puzzleContext('7x7').notation.parse('4Dw')[0]).toMatchObject({ axis: 1, from: 0, to: 3 });
    expect(tokens(81)).toContain("3-4Bw'");
  });

  it('63 and 68: the sequences are the ones the descriptions name, and 68 turns halves of the cube', () => {
    expect(byNumber(63)).toMatchObject({ sequence: 'R U' });
    expect(byNumber(68)).toMatchObject({ sequence: 'Rw Uw' });
    expect(byNumber(63).description).toContain('105');
    const { context, sequence } = resolvePuzzleCycle(byNumber(68) as never);
    expect(sequence.every((move) => move.to - move.from + 1 === context.size / 2)).toBe(true);
  });
});
