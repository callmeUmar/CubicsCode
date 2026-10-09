import type { CycleProblem } from '../types';

// The answer is not in this file, and must not be: the engine counts it from the sequence.
const problem: CycleProblem = {
  id: 'repeat-two-turns',
  number: 52,
  title: 'Repeat Two Turns',
  puzzle: '3x3',
  kind: 'cycle',
  difficulty: 'Hard',
  difficultyNote: 'Set by hand: only two turns, but thirteen pieces are moved or turned, in groups of different sizes, and the numbers for the groups have to be combined.',
  tags: ['Cycles'],
  description:
    'Start from a solved cube and do the two turns R U again and again. After how many times is the cube solved again for the first time?',
  sequence: 'R U',
  provenance: {
    sequence: {
      source: 'memory',
      note: 'The sequence named in the plan for this batch, typed as given.',
      verifiedBy: 'validate: it changes the cube. test: the two ways of computing the answer agree, and agree with the number usually quoted (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'Do not try to count the goes in your head. Everything you need is in the picture of the cube after one go: follow the pieces.',
    firstSteps:
      'Find the loops. Start with any edge that has moved and see where it went, then where the edge that was there went, and so on until you are back at the start. Do the same for the corners, and note for each loop whether its pieces come home turned.',
    explanation:
      'Seven edges go round in one loop and come home the right way round. Five corners go round in another loop and come home twisted, so that loop needs three trips. One more corner never leaves its place but is twisted a third of a turn on every go. The answer is the smallest number that the counts for all three divide.',
  },
};

export default problem;
