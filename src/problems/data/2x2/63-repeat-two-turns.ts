import type { CycleProblem } from '../../types';

const problem: CycleProblem = {
  id: '2x2-repeat-two-turns',
  number: 63,
  title: 'Repeat Two Turns on the 2x2',
  puzzle: '2x2',
  kind: 'cycle',
  difficulty: 'Medium',
  difficultyNote: 'Set by hand: the question of problem 52 with only one kind of piece to follow.',
  tags: ['Cycles'],
  description:
    'Start with a solved 2x2 and do R U over and over: the right face a quarter turn clockwise, then the top face a quarter turn clockwise. How many times must the pair be done before the cube is solved again for the first time? On a 3x3 the answer to the same question is 105 (problem 52). A 2x2 has no edges, only corners.',
  sequence: 'R U',
  provenance: {
    sequence: {
      source: 'memory',
      note: 'Two turns, chosen by hand as the definition of the problem (scripts/starter-recipes.ts).',
      verifiedBy: 'validate: the sequence can be read and changes the cube, and the cube is solved again exactly when every piece is home; the answer is worked out from the sequence, never stored',
    },
  },
  hints: {
    nudge: 'Follow one corner and count how many goes it takes to come back to its place. Then ask whether it has come back the right way round.',
    firstSteps:
      'Two of the eight corners are never touched by R or U. Of the other six, one stays where it is and is twisted every time, and five travel round a loop. Find how many goes bring the five back to their places, and whether they are then the right way round.',
    explanation:
      'The answer is the smallest number of repeats after which every corner is back in its place and the right way round. On a 3x3 the corners do exactly this too, but the edges must come home at the same moment, and that takes longer.',
  },
};

export default problem;
