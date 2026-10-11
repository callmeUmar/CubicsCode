/**
 * The rules for puzzles other than the 3x3 live in validatePuzzle.ts, which the
 * first page must never load. This file deliberately does not import it, to
 * check what the validator says in that case, and that the 3x3 is unaffected.
 */
import { describe, expect, it } from 'vitest';
import { PROBLEMS, computedAnswer, summaryRow, validateProblem, validateSet, type MatchProblem } from '..';
import { RULES_NOT_LOADED } from '../validateShared';

const onTheFourByFour: MatchProblem = {
  id: 'fixture-match-4x4',
  number: 801,
  title: 'A fixture',
  puzzle: '4x4',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description: 'A fixture.',
  hints: { nudge: 'n', firstSteps: 'f', explanation: 'e' },
  start: { kind: 'scramble', moves: "Rw U2 2F'" },
  goal: { kind: 'solved' },
  referenceSolution: "2F U2 Rw'",
  bestKnownMoves: 3,
  provenOptimal: true,
  provenance: { start: { source: 'computed' }, goal: { source: 'computed' }, reference: { source: 'computed' } },
};

describe('without the rules for other puzzles loaded', () => {
  it('a problem on another puzzle is reported as not checked, never passed by default', () => {
    expect(validateProblem(onTheFourByFour)).toEqual([RULES_NOT_LOADED]);
    expect(RULES_NOT_LOADED).toMatch(/not loaded here, so this problem was not checked/);
  });

  it('its summary still shows its puzzle and rating, with question marks for what could not be worked out', () => {
    expect(summaryRow(onTheFourByFour)).toMatchObject({ puzzle: '4x4', rating: 'Medium', bestKnownMoves: '?', answer: '?' });
    expect(computedAnswer({ ...onTheFourByFour, kind: 'cycle' } as never)).toBe('?');
    expect(validateSet([onTheFourByFour, { ...onTheFourByFour, id: 'twin', number: 802 }])).toEqual([]);
  });

  it('the 3x3 problems are checked exactly as before', () => {
    expect(validateProblem(PROBLEMS[0])).toEqual([]);
    expect(summaryRow(PROBLEMS[0])).toMatchObject({ puzzle: '3x3', rating: 'Medium', bestKnownMoves: '1' });
  });
});
