/**
 * Dev-only samples of the newer kinds of problem: predict, possible and cycle,
 * which are answered and not played, and multi and chain, which are played
 * with several cubes or in several stages. They are small examples of each
 * format: the tests build their broken fixtures from them, and each can be
 * tried in the browser (at /samples, development builds only). They are not
 * problems: they are not in the problem list, not counted, and no production
 * build contains them.
 *
 * They are held to the same standard as problems all the same: a test runs the
 * validator on each one, and `npm run validate` lists them under their own heading.
 */
import { buildEffect } from '../cube3x3';
import { crossMask, invert, layerMask, mirror, predictOptions, stateToString } from '../engine';
import type { ChainProblem, CycleProblem, MultiProblem, PossibleProblem, PredictProblem, Problem } from '../problems/types';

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

/** The one sequence behind both cubes of the multi sample. */
const TWIN_SEQUENCE = "R U F'";

export const sampleMulti: MultiProblem = {
  id: 'sample-multi',
  number: 905,
  title: 'Sample: Twin Cubes',
  puzzle: '3x3',
  kind: 'multi',
  difficulty: 'Easy',
  tags: ['Work backwards'],
  description:
    'Two cubes are turned together: every turn you make is made on both of them. The first cube is three turns away from solved. The second starts solved and has to end up showing the pattern in its goal picture. Find one sequence that does both jobs at once.',
  cubes: [
    { start: { kind: 'scramble', moves: invert(TWIN_SEQUENCE) }, goal: { kind: 'solved' } },
    { start: { kind: 'scramble', moves: '' }, goal: { kind: 'moves', moves: TWIN_SEQUENCE } },
  ],
  moveMode: 'shared',
  referenceSolutions: [TWIN_SEQUENCE],
  provenance: {
    cubes: {
      source: 'constructed',
      note: 'Built in this file from one three-turn sequence S (no seed). The first cube starts where S played backwards leaves a solved cube, and its goal is the solved cube. The second starts solved, and its goal is where S leaves it.',
      verifiedBy: 'validate: both starts and goals are real cubes, and the cubes are not the same puzzle',
    },
    reference: {
      source: 'memory',
      note: 'S itself, three turns chosen by hand as the definition of the sample.',
      verifiedBy: 'validate: the one sequence takes each cube to its own goal',
    },
  },
  hints: {
    nudge: 'Forget the second cube for a moment. The first one is only three turns from solved.',
    firstSteps:
      'Solve the first cube by taking back its three turns, the last one first. Whatever you do to it is done to the second cube too, so watch what that makes there.',
    explanation:
      'The sequence that solves the first cube is the very sequence that makes the pattern on a solved cube, so it finishes both at the same moment.',
  },
};

/** The three stage references of the chain sample. The start is these, undone, on a solved cube. */
const CHAIN_STAGES = { cross: "L'", layer: "R U R'", rest: mirror("R U R' U R U2 R'") };

export const sampleChain: ChainProblem = {
  id: 'sample-chain',
  number: 906,
  title: 'Sample: Three Stages',
  puzzle: '3x3',
  kind: 'chain',
  difficulty: 'Medium',
  tags: ['Decompose'],
  description:
    'This cube is solved in three stages, each with its own goal: first the white cross on the bottom, then the whole bottom layer, then the whole cube. A stage is done the moment its goal is met, and the next one carries on from wherever the cube is. Your score is the number of moves over all three.',
  start: {
    kind: 'scramble',
    moves: [invert(CHAIN_STAGES.rest), invert(CHAIN_STAGES.layer), invert(CHAIN_STAGES.cross)].join(' '),
  },
  stages: [
    { title: 'The white cross', goal: { kind: 'solved' }, mask: crossMask('D') },
    { title: 'The bottom layer', goal: { kind: 'solved' }, mask: layerMask('D') },
    { title: 'The whole cube', goal: { kind: 'solved' } },
  ],
  referenceSolutions: [CHAIN_STAGES.cross, CHAIN_STAGES.layer, CHAIN_STAGES.rest],
  provenance: {
    start: {
      source: 'constructed',
      note: 'Built in this file by undoing the three stage references, last stage first, on a solved cube (no seed).',
      verifiedBy: 'validate: a real cube, and no stage is already met when it begins',
    },
    stages: {
      source: 'computed',
      note: 'The solved cube under three masks from the engine: the cross on D, the layer on D, and every sticker.',
      verifiedBy: 'validate: each stage counts everything the stage before counted, with the same colours',
    },
    reference: {
      source: 'memory',
      note: 'One turn, a three-turn corner insertion, and the mirror image of the Sune, chosen by hand as the definition of the sample.',
      verifiedBy: 'validate: played in order, each one reaches its own stage\'s goal',
    },
  },
  hints: {
    nudge: 'Every stage here is short. In the first, a single white edge is out of place, and one turn brings it home.',
    firstSteps:
      'Stage 1 is one turn of the left face. Stage 2 puts the one missing white corner in, with three turns of the right face and the top. Stage 3 changes only the top layer.',
    explanation:
      'Stage 3 is the Sune of problem 6 done in mirror image, with the left face where the Sune uses the right.',
  },
};

/**
 * One sample of each kind, plus a second "possible" one so that both answers
 * can be tried. The multi sample has shared moves; independent moves have no
 * page yet.
 */
export const SAMPLE_PROBLEMS: readonly Problem[] = [
  samplePredict,
  samplePossibleYes,
  samplePossibleNo,
  sampleCycle,
  sampleMulti,
  sampleChain,
];
