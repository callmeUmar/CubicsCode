import type { PredictProblem } from '../types';

const problem: PredictProblem = {
  id: 'after-two-half-turns',
  number: 44,
  title: 'After Two Half Turns',
  puzzle: '3x3',
  kind: 'predict',
  difficulty: 'Easy',
  tags: ['Visualize'],
  description:
    'A solved cube gets two half turns: first the right face, then the left face (R2 L2). Which of the four pictures shows the cube afterwards?',
  start: { kind: 'scramble', moves: '' },
  sequence: 'R2 L2',
  // In this order on the page, as pictures A to D. Which one is right is not written down
  // anywhere: it is the one whose picture is the sequence's.
  options: [
    'L2',
    'R2',
    'R2 L',
    'R2 L2',
  ],
  provenance: {
    start: { source: 'computed', note: 'The solved cube.' },
    sequence: {
      source: 'memory',
      note: 'Two half turns, named in the plan for this batch.',
      verifiedBy: 'validate: exactly one option shows the picture this sequence makes',
    },
    options: {
      source: 'constructed',
      note: 'predictOptions in src/engine/predict.ts with seed 7 (recipe in scripts/answer-recipes.ts): the sequence itself, without its last move, without its first move, and with its last move made a quarter turn (played backwards or mirrored, this sequence gives the same picture as itself, so those two mistakes could not be used), in the order the seed gives.',
      verifiedBy: 'validate: four different pictures, exactly one of them the result. test: equal to what the recipe gives (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'A half turn carries every sticker of the turning layer to the opposite side of the cube. Which four faces have a column of stickers in the right-hand layer?',
    firstSteps:
      'R2 swaps the right-hand column of the top face with that of the bottom face, and the right-hand column of the front with the matching column of the back. L2 does the same with the left-hand columns. The right and left faces themselves stay one colour.',
    explanation:
      'So the top, bottom, front and back each keep their own colour only in the middle column, with the colour of the opposite face on both sides of it: white beside yellow on top, blue beside green in front. A picture with only one changed column on those faces has had only one of the two turns, and one that shows a neighbouring colour there, not the opposite one, has had a quarter turn.',
  },
};

export default problem;
