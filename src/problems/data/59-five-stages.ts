import { CROSS, FIRST_LAYER, FIRST_TWO_LAYERS, combineMasks, faceMask, piecesMask } from '../../cube3x3';
import type { ChainProblem } from '../types';

const problem: ChainProblem = {
  id: 'five-stages',
  number: 59,
  title: 'The Whole Method in Five Stages',
  puzzle: '3x3',
  kind: 'chain',
  difficulty: 'Hard',
  tags: ['Decompose'],
  description:
    'A cube in a random position, to be solved the way beginners learn it, in five stages: the white cross on the bottom, the bottom layer, the bottom two layers, the yellow face on top, and the whole cube. A stage is done the moment its goal is met, and the next one carries on from wherever the cube is. Your score is the number of moves over all five.',
  start: { kind: 'state', stickers: 'FLDRUBBDL BDLFRUFDU DRUUFULBR URULDLRFR DFRLLRFUF BFLBBBBDD' },
  // Each stage counts everything the stage before it counted, on the solved cube's colours.
  stages: [
    { title: 'The white cross', goal: { kind: 'solved' }, mask: piecesMask(CROSS) },
    { title: 'The bottom layer', goal: { kind: 'solved' }, mask: piecesMask(FIRST_LAYER) },
    { title: 'The bottom two layers', goal: { kind: 'solved' }, mask: piecesMask(FIRST_TWO_LAYERS) },
    {
      title: 'The yellow face',
      goal: { kind: 'solved' },
      mask: combineMasks(piecesMask(FIRST_TWO_LAYERS), faceMask('U', ['edges', 'corners'])),
    },
    { title: 'The whole cube', goal: { kind: 'solved' } },
  ],
  referenceSolutions: [
    "U' R' B' R L' D R2",
    "D2 R2 D B2 L2 D F2 L2 U2 R2 F2 R2 B' F' R' F2 D R B L2 U",
    "R2 D2 L2 R2 D' B2 D' L2 U' B2 U' B2 U R D' R2 B F2 R' D B L",
    "U B2 U L2 D' B2 U F2 L2 U' B2 D2 R F' D2 F' L2 R2 U2 B' R'",
    "L2 U F2 L2 U R2 U' L2 F2 D' F2 D U L' R' U2 L' R'",
  ],
  provenance: {
    start: {
      source: 'constructed',
      note: 'randomState with seed 59 (scripts/hard-recipes.ts): a cube drawn evenly from every position that turning can reach.',
      verifiedBy: 'validate: a real cube, and no stage is already met when it begins. test: equal to what the recipe builds (problems.test.ts)',
    },
    stages: {
      source: 'computed',
      note: 'The solved cube under five masks built from the piece lists in src/cube3x3/masks.ts: the cross; the bottom layer; the bottom two layers; those plus the top face; every sticker.',
      verifiedBy: 'validate: each stage counts everything the stage before counted, with the same colours',
    },
    reference: {
      source: 'solver',
      note: 'Stage 1 is from findShortestSolution with a depth cap of 7, so it is the shortest way to the cross. Stages 2 to 5 are from cubejs (solveBetween), each from where the stage before ends to a cube that has the next stage done: a random cube with the bottom layer solved (seed 1), one with the bottom two layers solved (seed 1), that same cube with every top piece turned yellow side up, and the solved cube (scripts/hard-recipes.ts).',
      verifiedBy: 'validate: played in order, each reference ends with its stage met, and no face is turned twice in a row. test: equal to the search and solver output (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'Take one stage at a time, and let each goal picture tell you which pieces matter for now: a grey sticker can be any colour.',
    firstSteps:
      'Each stage has been practised by itself: the cross in problem 4, the bottom layer in problems 5 and 27, the bottom two layers in problems 30 and 31, the yellow face in problems 32 and 33, and the last stage in problems 7, 8 and 35 to 40.',
    explanation:
      "The reference solutions are a computer's: the shortest possible for the cross, seven moves, and about twenty for each stage after it, 89 in all. They are not the sequences a beginner uses, and a solve by hand will take more moves. Any way of reaching each goal in turn counts.",
  },
};

export default problem;
