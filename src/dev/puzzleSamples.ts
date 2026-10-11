/**
 * Dev-only samples of problems on puzzles other than the 3x3: one or two of
 * each kind those puzzles can have (match, possible, cycle), on cubes from the
 * 2x2 to the 7x7. Like the samples in samples.ts they are not problems: they
 * are not in the problem list, not counted, and no production build contains
 * them. They exist so that the pages and cards for these puzzles can be tried
 * (at /samples) before the first real problems are written.
 *
 * They are held to the same standard as problems all the same: a test runs the
 * validator on each one, and `npm run validate` lists them with the other samples.
 *
 * Nothing here is typed in as a fact. Starts and goals are short sequences that
 * define the sample; pictures are made by the core from those sequences; and
 * what is claimed about them (fewest moves, possible or not, how many repeats)
 * is proven or worked out by the validator, not stored.
 */
import { applyMoves, picture, solvedState } from '../core/model';
import { cubeNotation } from '../core/notation/cube';
import { cubePuzzle } from '../core/puzzles/cubes';
import { cubeStickerIndex } from '../core/shapes/cube';
import type { CycleProblem, MatchProblem, PossibleProblem, Problem } from '../problems/types';

/** The picture of a cube after a sequence from solved, as sticker letters. */
function pictureAfter(size: number, moves: string): string[] {
  const puzzle = cubePuzzle(size);
  return picture(puzzle, applyMoves(puzzle, solvedState(puzzle), cubeNotation(size).parse(moves)));
}

/**
 * The same picture with one corner turned where it sits: the three stickers of
 * the corner at the top, right and front handed round by one. Every piece is
 * still a real piece, but no amount of turning makes this.
 */
function withTwistedCorner(size: number, colours: readonly string[]): string[] {
  const last = size - 1;
  const [up, right, front] = [cubeStickerIndex(size, 'U', last, last), cubeStickerIndex(size, 'R', 0, 0), cubeStickerIndex(size, 'F', 0, last)];
  const twisted = [...colours];
  [twisted[up], twisted[right], twisted[front]] = [colours[front], colours[up], colours[right]];
  return twisted;
}

/** True for the sticker places of the top face, false for the rest. */
const topFaceOnly = (size: number) => Array.from({ length: 6 * size * size }, (_, place) => place < size * size);

const defines = (what: string) => ({ source: 'memory' as const, note: `${what}, chosen by hand as the definition of the sample.` });

export const sampleMatch2: MatchProblem = {
  id: 'sample-2x2-three-turns',
  number: 921,
  title: 'Sample: 2x2, Three Turns Away',
  puzzle: '2x2',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    'This 2x2 cube is three turns away from solved. Solve it: make every face one colour. It does not matter which way round the cube ends up, and turning the whole cube costs nothing.',
  start: { kind: 'scramble', moves: "R U' F" },
  goal: { kind: 'solved' },
  referenceSolution: "F' U R'",
  bestKnownMoves: 3,
  provenOptimal: true,
  provenance: {
    start: { ...defines('Three turns'), verifiedBy: 'validate: the start is a 2x2 that turning can reach, and is not solved' },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: { source: 'constructed', note: 'The three turns taken back, last one first.', verifiedBy: "validate: it solves the start, and the 2x2's exact solver finds nothing shorter" },
  },
  hints: {
    nudge: 'Three turns were made. The last one made is the first one to take back.',
    firstSteps: 'The front face was turned last, a quarter turn clockwise. Turn it back the other way and see what is left.',
    explanation: "Each turn is undone by the opposite turn, in the opposite order: F' undoes F, U undoes U', and R' undoes R.",
  },
};

export const sampleMatch4: MatchProblem = {
  id: 'sample-4x4-three-turns',
  number: 922,
  title: 'Sample: 4x4, Three Turns Away',
  puzzle: '4x4',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    'This 4x4 cube is three moves away from solved, and not all three are turns of a face: one turned two layers together, and one turned a single inner layer. Solve it. On a 4x4 you can drag any piece to turn the layer it is in.',
  start: { kind: 'scramble', moves: "Rw U2 2F'" },
  goal: { kind: 'solved' },
  referenceSolution: "2F U2 Rw'",
  bestKnownMoves: 3,
  provenOptimal: true,
  provenance: {
    start: { ...defines('Three moves: a wide turn, a half turn and an inner layer'), verifiedBy: 'validate: the start is a 4x4 that turning can reach, and is not solved' },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: { source: 'constructed', note: 'The three moves taken back, last one first.', verifiedBy: 'validate: it solves the start, and trying every sequence of two moves finds none that does' },
  },
  hints: {
    nudge: 'Look for the one layer that is out of line with its neighbours: that is the move that was made last.',
    firstSteps: 'The second layer from the front was turned last. In notation that layer is 2F. Turn it back, then look at the top face.',
    explanation: "2F is the second layer from the front, alone. Rw is the right face together with the layer behind it. Each move is undone by its opposite, in the opposite order.",
  },
};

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

export const sampleMatch7: MatchProblem = {
  id: 'sample-7x7-two-turns',
  number: 925,
  title: 'Sample: 7x7, Two Moves Away',
  puzzle: '7x7',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    'A 7x7 cube, two moves away from solved. Both moves turned several layers together. Solve it. Drag a piece to turn its layer, or type the moves.',
  start: { kind: 'scramble', moves: "3Rw 2-3Uw'" },
  goal: { kind: 'solved' },
  referenceSolution: "2-3Uw 3Rw'",
  bestKnownMoves: 2,
  provenOptimal: true,
  provenance: {
    start: { ...defines('Two moves: three layers from the right, then the second and third layers from the top'), verifiedBy: 'validate: the start is a 7x7 that turning can reach, and is not solved' },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: { source: 'constructed', note: 'The two moves taken back, last one first.', verifiedBy: 'validate: it solves the start, and no single move does' },
  },
  hints: {
    nudge: 'Two bands of layers are out of place. One of them was turned last.',
    firstSteps: 'The band made of the second and third layers from the top was turned last. Turn it back first.',
    explanation: "2-3Uw is the second and third layers from the top, turned together. 3Rw is the right face with the two layers behind it.",
  },
};

const POSSIBLE_MOVES = "Rw U 2F'";

export const samplePossibleYes4: PossibleProblem = {
  id: 'sample-4x4-possible',
  number: 926,
  title: 'Sample: 4x4, Possible?',
  puzzle: '4x4',
  kind: 'possible',
  difficulty: 'Easy',
  difficultyNote: 'A sample, three moves from solved.',
  tags: ['Impossible or not?'],
  description: 'Somebody says this 4x4 was made from a solved one only by turning its layers. Is that possible?',
  position: pictureAfter(4, POSSIBLE_MOVES).join(''),
  answer: 'possible',
  explanation: 'It is three moves from solved: a wide turn, a face turn and an inner layer.',
  referenceSolution: "2F U' Rw'",
  provenance: {
    position: { source: 'computed', note: `The picture of a solved 4x4 after ${POSSIBLE_MOVES}, made by the core.` },
    reference: { source: 'constructed', note: 'Those three moves taken back.', verifiedBy: 'validate: it solves the position' },
  },
  hints: {
    nudge: 'If a few moves made it, a few moves undo it. Can you see one layer that is out of line?',
    firstSteps: 'Look at the second layer from the front.',
    explanation: 'A position is possible if some sequence of turns solves it. Here a short one does.',
  },
};

export const samplePossibleNo4: PossibleProblem = {
  id: 'sample-4x4-impossible',
  number: 927,
  title: 'Sample: 4x4, One Corner Turned',
  puzzle: '4x4',
  kind: 'possible',
  difficulty: 'Easy',
  difficultyNote: 'A sample.',
  tags: ['Impossible or not?'],
  description: 'This 4x4 is solved except for one corner, which has been turned where it sits. Can a solved 4x4 be turned into this?',
  position: withTwistedCorner(4, pictureAfter(4, '')).join(''),
  answer: 'impossible',
  explanation:
    'A single corner cannot be turned by itself. Every move turns four corners, and the turns it gives them always add up to a whole number of full turns. One corner turned by a third breaks that.',
  provenance: {
    position: { source: 'computed', note: 'The solved 4x4 with the three stickers of one corner handed round by one, made in this file.' },
  },
  hints: {
    nudge: 'Try to turn just one corner on a real cube, without taking it apart.',
    firstSteps: 'Watch the four corners of a face while it turns. Whatever happens to one happens alongside three others.',
    explanation: 'The total twist of the eight corners never changes by a single third. It is the same rule as on the 3x3: the corners of every cube behave alike.',
  },
};

export const sampleCycle4: CycleProblem = {
  id: 'sample-4x4-repeat',
  number: 928,
  title: 'Sample: 4x4, Repeat Two Moves',
  puzzle: '4x4',
  kind: 'cycle',
  difficulty: 'Easy',
  difficultyNote: 'A sample.',
  tags: ['Cycles'],
  description: 'Start with a solved 4x4 and do Rw U again and again. How many times must the pair be done before every piece is back where it started?',
  sequence: 'Rw U',
  provenance: { sequence: { ...defines('Two moves'), verifiedBy: 'validate: the sequence can be read and changes the cube; the answer is worked out from it, never stored' } },
  hints: {
    nudge: 'Follow one piece and count how many goes it takes to come home. Different pieces take different numbers.',
    firstSteps: 'Each kind of piece (corners, edge pieces, centre pieces) moves round in loops. Find the length of each loop.',
    explanation: 'Everything is home when every loop has gone round a whole number of times: the smallest number that all the loop lengths divide.',
  },
};

export const sampleCycle5: CycleProblem = {
  id: 'sample-5x5-repeat',
  number: 929,
  title: 'Sample: 5x5, Looks Solved Sooner',
  puzzle: '5x5',
  kind: 'cycle',
  difficulty: 'Medium',
  difficultyNote: 'A sample: the cube looks solved before every piece is really back.',
  tags: ['Cycles'],
  description:
    'Start with a solved 5x5 and do R U again and again. How many times before every piece is back in its own place, turned the way it started? Careful: the cube looks solved before that.',
  sequence: 'R U',
  provenance: { sequence: { ...defines('Two turns'), verifiedBy: 'validate: the sequence can be read and changes the cube; the answer is worked out from it, never stored' } },
  hints: {
    nudge: 'On a 3x3 the same two turns come back after 105 goes. A 5x5 has more pieces on each face.',
    firstSteps: 'The pieces in the middle of a face all have the same colour, so they can change places without it showing.',
    explanation: 'A face of a 5x5 has nine centre pieces of one colour. When a face has made a quarter turn they look the same as before, but each has moved.',
  },
};

/** One or two samples of each kind of problem these puzzles can have. */
export const PUZZLE_SAMPLES: readonly Problem[] = [
  sampleMatch2,
  sampleMatch4,
  sampleMatch5,
  sampleMatchMasked,
  sampleMatch7,
  samplePossibleYes4,
  samplePossibleNo4,
  sampleCycle4,
  sampleCycle5,
];
