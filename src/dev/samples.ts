/**
 * Dev-only samples of the kinds that are answered and not played: predict,
 * possible and cycle. They exist so the three formats can be tried in the
 * browser (at /samples, development builds only) before real problems of these
 * kinds are written. They are not problems: they are not in the problem list,
 * not counted, and no production build contains them.
 *
 * They are held to the same standard as problems all the same: a test runs the
 * validator on each one, and `npm run validate` lists them under their own heading.
 */
import { buildEffect } from '../cube3x3';
import { predictOptions, stateToString } from '../engine';
import type { CycleProblem, PossibleProblem, PredictProblem, Problem } from '../problems/types';

const PREDICT_SEQUENCE = 'R F';
const PREDICT_SEED = 5;

export const samplePredict: PredictProblem = {
  id: 'sample-predict',
  number: 901,
  title: 'Sample: Two Turns',
  puzzle: '3x3',
  kind: 'predict',
  difficulty: 'Easy',
  tags: ['Visualize'],
  description:
    'A solved cube is turned R, then F: the right face a quarter turn clockwise, then the front face a quarter turn clockwise. Which of the four pictures shows the cube afterwards?',
  start: { kind: 'scramble', moves: '' },
  sequence: PREDICT_SEQUENCE,
  options: predictOptions(PREDICT_SEQUENCE, PREDICT_SEED),
  provenance: {
    start: { source: 'computed', note: 'The solved cube.' },
    sequence: {
      source: 'memory',
      note: 'Two turns, chosen by hand as the definition of the sample.',
      verifiedBy: 'validate: exactly one option shows what the sequence makes',
    },
    options: {
      source: 'constructed',
      note: `predictOptions("${PREDICT_SEQUENCE}", ${PREDICT_SEED}) in src/engine/predict.ts, called in this file: the sequence itself, played backwards, mirrored, and without its last move, in an order fixed by seed ${PREDICT_SEED}.`,
      verifiedBy: 'validate: four different pictures, exactly one of them the result',
    },
  },
  hints: {
    nudge: 'Take the turns one at a time. After R, which three stickers on top are no longer yellow?',
    firstSteps:
      'R lifts the right-hand column of the front face onto the top, so the top gets a green column on its right. F then turns the front face, and with it the row of the top face that touches the front.',
    explanation:
      'After both turns the top face has a red row along its front edge, brought up from the left face by F, and two green stickers left above it on the right. Only one picture has both.',
  },
};

export const samplePossibleYes: PossibleProblem = {
  id: 'sample-possible-yes',
  number: 902,
  title: 'Sample: Two Twisted Corners',
  puzzle: '3x3',
  kind: 'possible',
  difficulty: 'Medium',
  difficultyNote: 'A sample, set by hand: the answer needs one rule about corners and a little arithmetic.',
  tags: ['Impossible or not?'],
  description:
    'Two corners are twisted where they sit: the top front-left corner a third of a turn clockwise, and the bottom back-right corner a third of a turn counterclockwise. Everything else is solved. Could a solved cube get into this position just by turning its faces?',
  position: stateToString(buildEffect({ cornerTwists: { UFL: 'clockwise', DRB: 'counterclockwise' } })),
  answer: 'possible',
  explanation:
    'Possible. However the faces are turned, the twists of the eight corners always add up to a whole number of full turns, which is why one corner can never be twisted alone. Here one corner is twisted a third of a turn one way and another a third of a turn the other way. Together that is no turn at all, so the rule is kept, and no other rule is broken.',
  referenceSolution: "U R D' L2 D R U D' F2 U' R2 D R2 D' L2 D R2 U' B2",
  provenance: {
    position: {
      source: 'constructed',
      note: 'buildEffect in src/cube3x3/effects.ts, called in this file with two corner twists (no seed).',
      verifiedBy: 'validate: a cube of real pieces, and the checker agrees with the stored answer',
    },
    reference: {
      source: 'solver',
      note: 'cubejs, through the solver bridge. Run only because the checker says the position can be reached.',
      verifiedBy: 'validate: takes the position to the solved cube',
    },
  },
  hints: {
    nudge: 'Turning a face twists some corners, but never just one. What stays the same about all the twists taken together?',
    firstSteps:
      'Count a third of a turn clockwise as +1 and a third of a turn counterclockwise as -1. On any cube that turning can reach, the total over all eight corners is a multiple of 3.',
    explanation:
      'Here the total is +1 - 1 = 0. No piece has moved and no edge is flipped, so the other rules have nothing to object to either.',
  },
};

export const samplePossibleNo: PossibleProblem = {
  id: 'sample-possible-no',
  number: 903,
  title: 'Sample: Two Swapped Corners',
  puzzle: '3x3',
  kind: 'possible',
  difficulty: 'Medium',
  difficultyNote: 'A sample, set by hand: the answer needs the rule about swaps, which takes a moment to see.',
  tags: ['Impossible or not?'],
  description:
    'Two corners of the top layer, the front-right and the front-left, have traded places. Both still have yellow on top, and everything else is solved. Could a solved cube get into this position just by turning its faces?',
  position: stateToString(buildEffect({ cornerCycles: [['URF', 'UFL']] }, { allowUnreachable: true })),
  answer: 'impossible',
  explanation:
    'Impossible. A quarter turn of a face moves four corners round in a loop and four edges round in a loop, and a loop of four is the same as three swaps. So every turn swaps corners an odd number of times and edges an odd number of times, and after any number of turns the two counts are both even or both odd. Here the corners are one swap from solved and the edges none.',
  provenance: {
    position: {
      source: 'constructed',
      note: 'buildEffect in src/cube3x3/effects.ts, called in this file with one swap of two corners and the option that allows unreachable cubes (no seed).',
      verifiedBy: 'validate: a cube of real pieces, and the checker agrees with the stored answer',
    },
  },
  hints: {
    nudge: 'A single turn of a face never moves just two pieces. Count what one quarter turn does to the corners, and to the edges, in swaps.',
    firstSteps:
      'Moving four pieces round in a loop can be done with three swaps. A quarter turn does that to four corners and to four edges at the same time.',
    explanation:
      'So corners and edges always get swapped together: an odd number of times each, or an even number of times each. One swap of corners with no swap of edges does not fit.',
  },
};

export const sampleCycle: CycleProblem = {
  id: 'sample-cycle',
  number: 904,
  title: 'Sample: Two Half Turns',
  puzzle: '3x3',
  kind: 'cycle',
  difficulty: 'Easy',
  difficultyNote: 'A sample, set by hand: only two half turns, and every group of pieces is small.',
  tags: ['Cycles'],
  description:
    'Start from a solved cube and do R2 U2 (a half turn of the right face, then a half turn of the top) again and again. After how many times is the cube solved again for the first time?',
  sequence: 'R2 U2',
  provenance: {
    sequence: {
      source: 'memory',
      note: 'Two half turns, chosen by hand as the definition of the sample.',
      verifiedBy: 'validate: it changes the cube. The answer is computed and not stored; a test checks that the two ways of computing it agree.',
    },
  },
  hints: {
    nudge: 'You do not have to do the turns. Follow a few pieces instead: some are back where they started sooner than others.',
    firstSteps:
      'Find the groups of pieces that only trade places among themselves. For each group, work out after how many repeats it is back. The picture after one go shows who went where.',
    explanation:
      'The cube is solved when every group is back at the same moment. That first happens at the smallest number that all the groups\' numbers divide.',
  },
};

/** One sample of each kind, plus a second "possible" one so that both answers can be tried. */
export const SAMPLE_PROBLEMS: readonly Problem[] = [samplePredict, samplePossibleYes, samplePossibleNo, sampleCycle];
