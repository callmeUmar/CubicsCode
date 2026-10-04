import type { Problem } from '../types';

const T_PERM = "R U R' U' R' F R2 U' R' U' R U R' F'";

const problem: Problem = {
  id: 'the-t-perm',
  number: 8,
  title: 'The T-Perm',
  cubeSize: '3x3',
  difficulty: 'Medium',
  tags: ['Last layer', 'Edges', 'Corners'],
  description:
    'Two edges and two corners of the top layer have been swapped; everything else is solved. The T-perm swaps them back.',
  start: T_PERM,
  goal: { kind: 'solved' },
  referenceSolution: T_PERM,
  bestKnownMoves: 14,
  hints: {
    nudge:
      'A swap done twice puts things back. The sequence that created this position, the T-perm, also solves it.',
    firstSteps: "It begins with the trigger from problem 2, R U R' U', followed by R' F R2.",
    explanation:
      "R U R' U' R' F R2 U' R' U' R U R' F'. The T-perm swaps one pair of edges and one pair of corners, so doing it a second time undoes the first.",
  },
};

export default problem;
