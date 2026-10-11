/**
 * The dev-only samples on puzzles other than the 3x3 are held to the same
 * standard as problems: each must pass the validator, and none may take a
 * problem's or another sample's id or number.
 */
import { describe, expect, it } from 'vitest';
import { PROBLEMS, computedAnswer, ratingOf, validateProblem, validateSet } from '../problems';
// The rules for puzzles other than the 3x3 install themselves when imported.
import '../problems/validatePuzzle';
import { PUZZLE_SAMPLES } from './puzzleSamples';
import { SAMPLE_PROBLEMS } from './samples';

describe('the samples on other puzzles', () => {
  it.each(PUZZLE_SAMPLES.map((sample) => [sample.id, sample] as const))('%s passes the validator', (_id, sample) => {
    expect(validateProblem(sample)).toEqual([]);
  });

  it('none is on the 3x3, and each kind these puzzles can have is there', () => {
    expect(PUZZLE_SAMPLES.every((sample) => sample.puzzle !== '3x3')).toBe(true);
    expect([...new Set(PUZZLE_SAMPLES.map((sample) => sample.kind))].sort()).toEqual(['cycle', 'match', 'possible']);
    expect([...new Set(PUZZLE_SAMPLES.map((sample) => sample.puzzle))].sort()).toEqual(['2x2', '4x4', '5x5', '7x7']);
  });

  it('none takes the id, the number or the puzzle of a problem or of another sample', () => {
    const ids = PUZZLE_SAMPLES.map((sample) => sample.id);
    const clashes = validateSet([...PROBLEMS, ...SAMPLE_PROBLEMS, ...PUZZLE_SAMPLES]).filter(
      (failure) => ids.includes(failure.problemId) || ids.some((id) => failure.reason.includes(id)),
    );
    expect(clashes).toEqual([]);
  });

  it('each carries the rating of its puzzle', () => {
    expect(Object.fromEntries(PUZZLE_SAMPLES.map((sample) => [sample.id, ratingOf(sample)]))).toMatchObject({
      'sample-2x2-three-turns': 'Easy',
      'sample-4x4-three-turns': 'Medium',
      'sample-7x7-two-turns': 'Medium',
    });
  });

  it('the answers are worked out, not stored', () => {
    const answers = Object.fromEntries(PUZZLE_SAMPLES.filter((sample) => sample.kind !== 'match').map((sample) => [sample.id, computedAnswer(sample)]));
    expect(answers['sample-4x4-possible']).toBe('possible');
    expect(answers['sample-4x4-impossible']).toBe('impossible');
    // The 5x5 sample is there to show a cube that looks solved before every piece is back.
    expect(answers['sample-5x5-repeat']).toMatch(/^\d+ \(looks the same after \d+\)$/);
    expect(answers['sample-4x4-repeat']).toMatch(/^\d+/);
  });
});
