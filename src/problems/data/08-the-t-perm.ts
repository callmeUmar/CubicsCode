import type { MatchProblem } from '../types';

const T_PERM = "R U R' U' R' F R2 U' R' U' R U R' F'";

const problem: MatchProblem = {
  id: 'the-t-perm',
  number: 8,
  title: 'The T-Perm',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  tags: ['Build a tool'],
  description:
    'Two edges and two corners of the top layer have been swapped; everything else is solved. The T-perm swaps them back.',
  start: { kind: 'scramble', moves: T_PERM },
  goal: { kind: 'solved' },
  referenceSolution: T_PERM,
  bestKnownMoves: 14,
  provenance: {
    start: { source: 'computed', note: 'start built from the algorithm itself; independent check pending Step 8' },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'memory',
      note: 'The standard T-perm.',
      verifiedBy:
        'test: it swaps two edges and two corners of the top layer and undoes itself (problems.test.ts). validate: takes the start to solved, but the start is this same sequence.',
    },
  },
  hints: {
    nudge:
      'A swap done twice puts things back. The sequence that created this position, the T-perm, also solves it.',
    firstSteps: "It begins with the trigger from problem 2, R U R' U', followed by R' F R2.",
    explanation:
      "R U R' U' R' F R2 U' R' U' R U R' F'. The T-perm swaps one pair of edges and one pair of corners, so doing it a second time undoes the first.",
  },
};

export default problem;
