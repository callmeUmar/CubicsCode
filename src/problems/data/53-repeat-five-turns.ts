import type { CycleProblem } from '../types';

// The answer is not in this file, and must not be: the engine counts it from the sequence.
const problem: CycleProblem = {
  id: 'repeat-five-turns',
  number: 53,
  title: 'Repeat Five Turns',
  puzzle: '3x3',
  kind: 'cycle',
  difficulty: 'Hard',
  difficultyNote: 'Set by hand: nineteen of the twenty pieces move, in five groups, and four of the groups come home turned.',
  tags: ['Cycles'],
  description:
    "Start from a solved cube and do the five turns R U2 D' B D' again and again. After how many times is the cube solved again for the first time?",
  sequence: "R U2 D' B D'",
  provenance: {
    sequence: {
      source: 'memory',
      note: 'The sequence named in the plan for this batch, typed as given.',
      verifiedBy: 'validate: it changes the cube. test: the two ways of computing the answer agree, and agree with the number usually quoted (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'Almost every piece moves, so nothing here can be guessed. Sort the pieces into loops patiently: the corners first, then the edges.',
    firstSteps:
      'For each loop you need two things: how many pieces are in it, and whether they come home turned. A loop of corners that comes home twisted needs three trips round. A loop of edges that comes home flipped needs two.',
    explanation:
      'The corners make a loop of five and a loop of three, and both come home twisted. The edges make a loop of seven that comes home flipped, a pair that simply swaps, and a pair that swaps and comes home flipped. One edge does not move at all. The answer is the smallest number that the counts for all five groups divide.',
  },
};

export default problem;
