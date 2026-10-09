import type { PredictProblem } from '../types';

const problem: PredictProblem = {
  id: 'after-the-trigger',
  number: 45,
  title: 'After the Trigger',
  puzzle: '3x3',
  kind: 'predict',
  difficulty: 'Medium',
  tags: ['Visualize'],
  description:
    "A solved cube gets four turns, R U R' U': the right face a quarter turn clockwise, the top a quarter turn clockwise, then the right face back and the top back. Which of the four pictures shows the cube afterwards?",
  start: { kind: 'scramble', moves: '' },
  sequence: "R U R' U'",
  // In this order on the page, as pictures A to D. Which one is right is not written down
  // anywhere: it is the one whose picture is the sequence's.
  options: [
    "R U R' U'",
    "U R U' R'",
    "R U R'",
    "L' U' L U",
  ],
  provenance: {
    start: { source: 'computed', note: 'The solved cube.' },
    sequence: {
      source: 'memory',
      note: 'The four-turn sequence of problem 2, named in the plan for this batch.',
      verifiedBy: 'validate: exactly one option shows the picture this sequence makes',
    },
    options: {
      source: 'constructed',
      note: 'predictOptions in src/engine/predict.ts with seed 10 (recipe in scripts/answer-recipes.ts): the sequence itself, played backwards, without its last move, and mirrored, in the order the seed gives.',
      verifiedBy: 'validate: four different pictures, exactly one of them the result. test: equal to what the recipe gives (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'The last two turns nearly undo the first two, so most of the cube ends where it began. Ask which faces are never turned, and how much could have happened to them.',
    firstSteps:
      'Follow single pieces, not whole faces. Start with the edge at the front right, between the green and orange centres: R lifts it into the top layer, and none of the later turns brings it back down.',
    explanation:
      'Three edges trade places: the front-right edge ends at the top right with green facing up, the top-right edge ends at the top back, and the top-back edge ends at the front right with yellow facing the front. Four corners swap in two pairs. The left face keeps all its stickers but one.',
  },
};

export default problem;
