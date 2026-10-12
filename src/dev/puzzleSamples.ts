/**
 * Dev-only samples of problems on puzzles other than the 3x3. Like the samples
 * in samples.ts they are not problems: they are not in the problem list, not
 * counted, and no production build contains them.
 *
 * Step 1.7 had nine of them, so that the pages and cards for these puzzles
 * could be tried before their first real problems were written. Those problems
 * now exist (numbers 61 to 83), and the samples they made redundant are gone.
 * The two that remain show features no problem of these tracks uses yet: a
 * goal that must be reached held as shown, and a goal with a mask.
 *
 * They are held to the same standard as problems all the same: a test runs the
 * validator on each one, and `npm run validate` lists them with the other samples.
 */
import type { MatchProblem, Problem } from '../problems/types';

/** True for the sticker places of the top face, false for the rest. */
const topFaceOnly = (size: number) => Array.from({ length: 6 * size * size }, (_, place) => place < size * size);

const defines = (what: string) => ({ source: 'memory' as const, note: `${what}, chosen by hand as the definition of the sample.` });

export const sampleMatch5: MatchProblem = {
  id: 'sample-5x5-one-face-turned',
  number: 923,
  title: 'Sample: 5x5, One Face Turned',
  puzzle: '5x5',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Work backwards'],
  description:
    'The goal is not the solved cube: it is a solved 5x5 with its front face given a quarter turn clockwise. Your cube starts two moves away from solved. Reach the picture exactly as it is shown, with the turned face in front.',
  start: { kind: 'scramble', moves: "3Rw 2U'" },
  goal: { kind: 'moves', moves: 'F' },
  held: 'asShown',
  referenceSolution: "2U 3Rw' F",
  bestKnownMoves: 3,
  provenOptimal: true,
  provenance: {
    start: { ...defines('Two moves: three layers from the right, then the second layer from the top'), verifiedBy: 'validate: the start is a 5x5 that turning can reach, and does not show the goal' },
    goal: { source: 'computed', note: 'The picture of a solved cube after F, made by the core.' },
    reference: { source: 'constructed', note: 'The two moves taken back, then F.', verifiedBy: 'validate: it reaches the goal held as shown, and trying every sequence of two moves finds none that does' },
  },
  hints: {
    nudge: 'Do it in two parts: first get back to the solved cube, then make the picture.',
    firstSteps: 'Two moves take you back to solved: the second layer from the top, then three layers from the right. After that, one turn makes the picture.',
    explanation: '3Rw is the right face with the two layers behind it, turned as one. 2U is the second layer from the top, alone.',
  },
};

export const sampleMatchMasked: MatchProblem = {
  id: 'sample-4x4-top-face',
  number: 924,
  title: 'Sample: 4x4, Just the Top',
  puzzle: '4x4',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Decompose'],
  description:
    'Only the top face counts here: make all sixteen of its stickers yellow, with yellow still on top. The grey stickers in the goal picture can end up any colour.',
  start: { kind: 'scramble', moves: 'F R' },
  goal: { kind: 'solved' },
  mask: topFaceOnly(4),
  held: 'asShown',
  referenceSolution: "R' F'",
  bestKnownMoves: 2,
  provenOptimal: true,
  provenance: {
    start: { ...defines('Two turns'), verifiedBy: 'validate: the start is a 4x4 that turning can reach, and its top face is not all yellow' },
    goal: { source: 'computed', note: 'The solved cube, with only the sixteen sticker places of the top face counting.' },
    reference: { source: 'constructed', note: 'The two turns taken back.', verifiedBy: 'validate: it makes the top face yellow, and no single move does' },
  },
  hints: {
    nudge: 'Two faces were turned, and each took some yellow stickers away from the top.',
    firstSteps: 'The right face was turned last. Turn it back and the right-hand column of the top is yellow again, all but one sticker.',
    explanation: 'The front face carried a row of the top away, and the right face a column. Taking both back restores the top.',
  },
};

/**
 * The two samples that show something no problem of these tracks has yet: a
 * goal that must be held as shown, and a goal where only some stickers count.
 */
export const PUZZLE_SAMPLES: readonly Problem[] = [sampleMatch5, sampleMatchMasked];
