import type { CycleProblem } from '../types';

// The answer is not in this file, and must not be: the engine counts it from the sequence.
const problem: CycleProblem = {
  id: 'repeat-the-trigger',
  number: 51,
  title: 'Repeat the Trigger',
  puzzle: '3x3',
  kind: 'cycle',
  difficulty: 'Medium',
  difficultyNote: 'Set by hand: only four turns, and only seven pieces move, but the corners come home twisted, which is easy to miss.',
  tags: ['Cycles'],
  description:
    "Start from a solved cube and do the four turns R U R' U' again and again. After how many times is the cube solved again for the first time?",
  sequence: "R U R' U'",
  provenance: {
    sequence: {
      source: 'memory',
      note: 'The sequence named in the plan for this batch, typed as given.',
      verifiedBy: 'validate: it changes the cube. test: the two ways of computing the answer agree, and agree with the number usually quoted (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'You do not have to do the turns. The picture shows the cube after one go: find the pieces that are not at home, and work out where each of them went.',
    firstSteps:
      'Sort the moved pieces into groups that only trade places among themselves. Three pieces going round in a loop are home after 3 goes; two that swap are home after 2. Then check whether a piece that comes home comes home the right way round.',
    explanation:
      'Three edges go round in a loop. Four corners swap in two pairs, and after two goes each of those corners is back in its place but twisted a third of a turn. The answer is the first number of goes at which the edges and the corners are right at the same moment.',
  },
};

export default problem;
