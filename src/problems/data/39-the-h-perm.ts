import type { MatchProblem } from '../types';

const H_PERM = "L R U2 L' R' F' B' U2 F B";

const problem: MatchProblem = {
  id: 'the-h-perm',
  number: 39,
  title: 'The H-Perm',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  tags: ['Build a tool'],
  description:
    'Everything is solved except the four edges of the top layer. They have swapped across the cube: front with back, and left with right. All of them still have yellow on top, and the corners have not moved. Swap them back. The sequence for this is called the H-perm.',
  // Built from the written effect below, not from the reference solution.
  start: { kind: 'state', stickers: 'UUUUUUUUU RLRRRRRRR FBFFFFFFF DDDDDDDDD LRLLLLLLL BFBBBBBBB' },
  effect: {
    says: 'The four top edges have swapped across the cube: front with back, and left with right. The corners have not moved, and all four edges still have yellow on top.',
    effect: {
      edgeCycles: [
        ['UF', 'UB'],
        ['UL', 'UR'],
      ],
    },
    shape: 'top-layer-permutation',
  },
  goal: { kind: 'solved' },
  referenceSolution: H_PERM,
  bestKnownMoves: 10,
  provenance: {
    start: {
      source: 'constructed',
      note: 'Built by the effect builder from the written effect, never from the reference solution (scripts/tool-problems.ts; no seed). The effect is the definition of the H-perm: both pairs of opposite top edges swap.',
      verifiedBy: 'validate: the start is the state the written effect builds, and it is of the kind "top-layer-permutation"',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'memory',
      note: 'An H-perm in face turns only. The usual H-perm is written with middle-layer turns, which this app does not have; this version was remembered as it is, not translated. A second remembered version, R2 U2 R U2 R2 U2 R2 U2 R U2 R2 (11 moves), also solves the start.',
      verifiedBy: 'validate: takes the effect-built start to solved',
    },
  },
  hints: {
    nudge:
      'A half turn of the top would swap front with back and left with right, but it would take the corners along too. The edges have to be swapped while the corners stay behind.',
    firstSteps:
      "The H-perm is two halves of the same shape: a half turn of the top between a set-up and its undoing. The first half is L R U2 L' R'.",
    explanation:
      'The first five moves swap the front and back top edges, and swap a few other pieces along the way. The last five swap the left and right top edges, and swap those other pieces back.',
  },
};

export default problem;
