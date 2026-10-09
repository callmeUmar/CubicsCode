import type { MatchProblem } from '../types';

const Z_PERM = "R U R' U R' U' R' U R U' R' U' R2 U R U2";

const problem: MatchProblem = {
  id: 'the-z-perm',
  number: 40,
  title: 'The Z-Perm',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Hard',
  tags: ['Build a tool'],
  description:
    'Everything is solved except the four edges of the top layer. They have swapped in neighbouring pairs: front with right, and back with left. All of them still have yellow on top, and the corners have not moved. Swap them back. The sequence for this is called the Z-perm.',
  // Built from the written effect below, not from the reference solution.
  start: { kind: 'state', stickers: 'UUUUUUUUU RFRRRRRRR FRFFFFFFF DDDDDDDDD LBLLLLLLL BLBBBBBBB' },
  effect: {
    says: 'The four top edges have swapped in neighbouring pairs: front with right, and back with left. The corners have not moved, and all four edges still have yellow on top.',
    effect: {
      edgeCycles: [
        ['UF', 'UR'],
        ['UB', 'UL'],
      ],
    },
    shape: 'top-layer-permutation',
  },
  goal: { kind: 'solved' },
  referenceSolution: Z_PERM,
  bestKnownMoves: 16,
  provenance: {
    start: {
      source: 'constructed',
      note: 'Built by the effect builder from the written effect, never from the reference solution (scripts/tool-problems.ts; no seed). The effect is the definition of the Z-perm: the top edges swap in two neighbouring pairs.',
      verifiedBy: 'validate: the start is the state the written effect builds, and it is of the kind "top-layer-permutation"',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'memory',
      note: 'A Z-perm in face turns only, remembered as it is and not translated from the usual version with middle-layer turns. As first remembered it had no final U2 and left the top layer a half turn off (see the Step 8 report).',
      verifiedBy: 'validate: takes the effect-built start to solved',
    },
  },
  hints: {
    nudge:
      'As with the U-perms, the front, left and back faces can stay as they are. Only the right face and the top need to turn.',
    firstSteps:
      "Use only R and U. The first eight moves are R U R' U R' U' R' U.",
    explanation:
      'The Z-perm swaps the front and right top edges and the back and left top edges, and leaves every corner alone. Its last move, U2, only turns the top layer back into line.',
  },
};

export default problem;
