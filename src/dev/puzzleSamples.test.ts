/**
 * The dev-only samples on puzzles other than the 3x3 are held to the same
 * standard as problems: each must pass the validator, and none may take a
 * problem's or another sample's id or number.
 */
import { describe, expect, it } from 'vitest';
import { ALL_PROBLEMS, ratingOf, validateProblem, validateSet, validateTitles, type MatchProblem } from '../problems';
// The rules for puzzles other than the 3x3 install themselves when imported.
import '../problems/validatePuzzle';
import { PUZZLE_SAMPLES } from './puzzleSamples';
import { SAMPLE_PROBLEMS } from './samples';

describe('the samples on other puzzles', () => {
  it.each(PUZZLE_SAMPLES.map((sample) => [sample.id, sample] as const))('%s passes the validator', (_id, sample) => {
    expect(validateProblem(sample)).toEqual([]);
  });

  it('none is on the 3x3, and each shows something no problem of these tracks has', () => {
    expect(PUZZLE_SAMPLES.every((sample) => sample.puzzle !== '3x3')).toBe(true);
    const others = ALL_PROBLEMS.filter((problem): problem is MatchProblem => problem.kind === 'match' && problem.puzzle !== '3x3');
    // A goal that must be reached held as shown, and a goal where only some stickers count.
    expect(PUZZLE_SAMPLES.map((sample) => (sample.kind === 'match' ? [sample.held ?? 'any', sample.mask !== undefined] : null))).toEqual([
      ['asShown', false],
      ['asShown', true],
    ]);
    expect(others.some((problem) => problem.held === 'asShown' || problem.mask !== undefined)).toBe(false);
  });

  it('none takes the id, the number, the title or the puzzle of a problem or of another sample', () => {
    const ids = PUZZLE_SAMPLES.map((sample) => sample.id);
    const everything = [...ALL_PROBLEMS, ...SAMPLE_PROBLEMS, ...PUZZLE_SAMPLES];
    const clashes = [...validateSet(everything), ...validateTitles(everything)].filter(
      (failure) => ids.includes(failure.problemId) || ids.some((id) => failure.reason.includes(id)),
    );
    expect(clashes).toEqual([]);
  });

  it('each carries the rating of its puzzle', () => {
    expect(Object.fromEntries(PUZZLE_SAMPLES.map((sample) => [sample.id, ratingOf(sample)]))).toEqual({
      'sample-5x5-one-face-turned': 'Medium',
      'sample-4x4-top-face': 'Medium',
    });
  });
});
