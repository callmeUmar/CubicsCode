import type { MatchProblem } from '../types';

const J_PERM = "R U R' F' R U R' U' R' F R2 U' R' U'";

const problem: MatchProblem = {
  id: 'the-j-perm',
  number: 36,
  title: 'The J-Perm',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  tags: ['Build a tool'],
  description:
    'Everything is solved except four pieces of the top layer. The two corners on the right have swapped (front-right with back-right), and so have the front and right edges. All of them still have yellow on top. Swap them back. The sequence for this is called the J-perm.',
  // Built from the written effect below, not from the reference solution.
  start: { kind: 'state', stickers: 'UUUUUUUUU BFFRRRRRR FRRFFFFFF DDDDDDDDD LLLLLLLLL RBBBBBBBB' },
  effect: {
    says: 'Two top corners have swapped: front-right and back-right. Two top edges have swapped: front and right. All four still have yellow on top, and nothing else has moved.',
    effect: { cornerCycles: [['URF', 'UBR']], edgeCycles: [['UF', 'UR']] },
    shape: 'top-layer-permutation',
  },
  goal: { kind: 'solved' },
  referenceSolution: J_PERM,
  bestKnownMoves: 14,
  provenance: {
    start: {
      source: 'constructed',
      note: 'Built by the effect builder from the written effect, never from the reference solution (scripts/tool-problems.ts; no seed). The effect is what this J-perm is known to do: swap the two right-hand corners and the front and right edges.',
      verifiedBy: 'validate: the start is the state the written effect builds, and it is of the kind "top-layer-permutation"',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'memory',
      note: "The standard J-perm, with the final U' that published lists give it. As first remembered it had no final U' and left the top layer a quarter turn off (see the Step 8 report).",
      verifiedBy: 'validate: takes the effect-built start to solved',
    },
  },
  hints: {
    nudge:
      'Look at what is still right: the whole left side of the top layer, a row of three pieces, has not moved. The four pieces that did move all lie along the front and the right.',
    firstSteps:
      "The J-perm is a close relative of the T-perm from problem 8, and opens the same way: R U R'. Its first eight moves are R U R' F' R U R' U'.",
    explanation:
      "The J-perm swaps the two right-hand corners and the front and right edges. Its last move, U', only turns the top layer back into line: without it every piece is in the right place relative to the others, but the top layer is a quarter turn off.",
  },
};

export default problem;
