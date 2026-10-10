import type { PredictProblem } from '../types';

const problem: PredictProblem = {
  id: 'after-the-sune',
  number: 47,
  title: 'After the Sune',
  puzzle: '3x3',
  kind: 'predict',
  difficulty: 'Hard',
  tags: ['Visualize'],
  description:
    "A solved cube gets the seven turns of the Sune from problem 6: R U R' U R U2 R'. Which of the four pictures shows the cube afterwards?",
  start: { kind: 'scramble', moves: '' },
  sequence: "R U R' U R U2 R'",
  // In this order on the page, as pictures A to D. Which one is right is not written down
  // anywhere: it is the one whose picture is the sequence's.
  options: [
    "R U2 R' U' R U' R'",
    "R U R' U R U2 R'",
    "R U R' U R U2",
    "L' U' L U' L' U2 L",
  ],
  provenance: {
    start: { source: 'computed', note: 'The solved cube.' },
    sequence: {
      source: 'memory',
      note: 'The Sune of problem 6, chosen by hand: seven turns that can be reasoned about instead of followed one by one.',
      verifiedBy: 'validate: exactly one option shows the picture this sequence makes',
    },
    options: {
      source: 'constructed',
      note: 'predictOptions in src/engine/predict.ts with seed 5 (recipe in scripts/answer-recipes.ts): the sequence itself, played backwards, without its last move, and mirrored, in the order the seed gives.',
      verifiedBy: 'validate: four different pictures, exactly one of them the result. test: equal to what the recipe gives (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'Seven turns are too many to follow sticker by sticker, and you do not have to. The Sune only ever disturbs the top layer, so one picture can be set aside straight away.',
    firstSteps:
      'The Sune leaves all four top edges with yellow on top, and it twists three of the four top corners. So in each of the remaining pictures exactly one corner of the top face is still yellow. The question is which corner.',
    explanation:
      'Follow the corner that starts at the top front left. The first two turns of the top carry it to the back left and then to the back right. There the right face takes it down and, after the half turn of the top, brings it straight back up, which leaves it as it was. That is the one corner that still has yellow on top.',
  },
};

export default problem;
