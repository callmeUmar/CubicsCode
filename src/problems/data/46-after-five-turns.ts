import type { PredictProblem } from '../types';

const problem: PredictProblem = {
  id: 'after-five-turns',
  number: 46,
  title: 'After Five Turns',
  puzzle: '3x3',
  kind: 'predict',
  difficulty: 'Medium',
  tags: ['Visualize'],
  description:
    "A solved cube gets five turns, F R U R' U': the front face a quarter turn clockwise, and then the four turns of problem 45. Which of the four pictures shows the cube afterwards?",
  start: { kind: 'scramble', moves: '' },
  sequence: "F R U R' U'",
  // In this order on the page, as pictures A to D. Which one is right is not written down
  // anywhere: it is the one whose picture is the sequence's.
  options: [
    "F R U R'",
    "U R U' R' F'",
    "F R U R' U'",
    "F' L' U' L U",
  ],
  provenance: {
    start: { source: 'computed', note: 'The solved cube.' },
    sequence: {
      source: 'memory',
      note: 'Five turns, chosen by hand: the front face, then the four turns of problem 45, so that it can be taken in two steps.',
      verifiedBy: 'validate: exactly one option shows the picture this sequence makes',
    },
    options: {
      source: 'constructed',
      note: 'predictOptions in src/engine/predict.ts with seed 1 (recipe in scripts/answer-recipes.ts): the sequence itself, played backwards, without its last move, and mirrored, in the order the seed gives.',
      verifiedBy: 'validate: four different pictures, exactly one of them the result. test: equal to what the recipe gives (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'Take it in two steps: F alone first, and then the four turns you met in the problem before this one.',
    firstSteps:
      "F turns the front face a quarter turn clockwise. The top's front row goes to the right face, the right face's nearest column goes to the bottom, the bottom's front row goes to the left face, and the left face's nearest column goes up to the top. So after F the left face has a white column beside the front, and the front face is still all green.",
    explanation:
      'The four turns that follow never turn the left face, and their two turns of the top cancel each other out. So the white column that F put on the left face is still whole at the end. Only one picture has it.',
  },
};

export default problem;
