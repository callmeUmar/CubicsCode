import type { CycleProblem } from '../../types';

const problem: CycleProblem = {
  id: '4x4-a-2x2-inside',
  number: 68,
  title: 'A 2x2 Inside',
  puzzle: '4x4',
  kind: 'cycle',
  difficulty: 'Medium',
  difficultyNote: 'Set by hand: quick once the cube is seen as eight blocks, long if counted piece by piece.',
  tags: ['Cycles'],
  description:
    'Start with a solved 4x4 and do Rw Uw over and over: the right half of the cube a quarter turn clockwise, then the top half a quarter turn clockwise. (Rw is the right face together with the layer behind it, which on a 4x4 is half the cube.) How many times before the cube is solved again for the first time? Compare problem 63.',
  sequence: 'Rw Uw',
  provenance: {
    sequence: {
      source: 'memory',
      note: 'Two wide turns, chosen by hand as the definition of the problem (scripts/starter-recipes.ts).',
      verifiedBy: 'validate: the sequence can be read and changes the cube, and the cube is solved again exactly when every piece is home; the answer is worked out from the sequence, never stored',
    },
  },
  hints: {
    nudge: 'When only halves of the cube are turned, some pieces never leave each other. Find the groups that always travel together.',
    firstSteps:
      'The cube falls into eight blocks, each two pieces wide, two deep and two high, and turning a half never splits a block. So how many things are really moving?',
    explanation:
      'A 4x4 turned only by its halves behaves like a 2x2 whose eight pieces are those blocks. Rw Uw is then a sequence you have met on a 2x2.',
  },
};

export default problem;
