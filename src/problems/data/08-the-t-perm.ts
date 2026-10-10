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
  start: { kind: 'state', stickers: 'UUUUUUUUU BLFRRRRRR FFRFFFFFF DDDDDDDDD LRLLLLLLL RBBBBBBBB' },
  effect: {
    says: 'Two top corners have swapped: front-right and back-right. Two top edges have swapped: left and right. All four still have yellow on top, and nothing else has moved.',
    effect: { cornerCycles: [['URF', 'UBR']], edgeCycles: [['UL', 'UR']] },
    shape: 'top-layer-permutation',
  },
  goal: { kind: 'solved' },
  referenceSolution: T_PERM,
  bestKnownMoves: 14,
  provenance: {
    start: {
      source: 'constructed',
      note: 'Built by the effect builder from the written effect, never from the reference solution (scripts/tool-problems.ts; no seed). The effect is the published description of the T-perm: it swaps the left and right top edges and the front-right and back-right top corners.',
      verifiedBy: 'validate: the start is the state the written effect builds, and it is of the kind "top-layer-permutation"',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'memory',
      note: 'The standard T-perm.',
      verifiedBy: 'validate: takes the effect-built start to solved. test: it undoes itself (problems.test.ts)',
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
