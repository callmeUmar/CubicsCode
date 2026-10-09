import type { MatchProblem } from '../types';

/**
 * The A-perm, usually written x R' U R' D2 R U' R' D2 R2 x'. With the cube
 * held still instead of rotated by x, its U turns become F and its D turns
 * become B.
 */
const A_PERM = "R' F R' B2 R F' R' B2 R2";

const problem: MatchProblem = {
  id: 'corner-cycle',
  number: 7,
  title: 'Corner Cycle',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  tags: ['Build a tool'],
  description:
    'Everything is solved except three corners of the top layer, which have traded places in a cycle. Send each one home without disturbing anything else.',
  start: { kind: 'state', stickers: 'UUUUUUUUU LRFRRRRRR FFBFFFFFF DDDDDDDDD BLLLLLLLL RBRBBBBBB' },
  effect: {
    says: 'Seen from above, three top corners have gone round counterclockwise: front-right to back-right, back-right to back-left, back-left to front-right. The front-left corner and all the edges have not moved, and all four corners still have yellow on top.',
    effect: { cornerCycles: [['URF', 'UBR', 'ULB']] },
    shape: 'top-layer-permutation',
  },
  goal: { kind: 'solved' },
  referenceSolution: A_PERM,
  bestKnownMoves: 9,
  provenance: {
    start: {
      source: 'constructed',
      note: 'Built by the effect builder from the written effect, never from the reference solution (scripts/tool-problems.ts; no seed). That an A-perm cycles three top corners and turns nothing is its definition; which three, and which way round, was worked out by hand, one move at a time.',
      verifiedBy: 'validate: the start is the state the written effect builds, and it is of the kind "top-layer-permutation"',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'memory',
      note: "The A-perm, typed by hand as face turns from its usual form with a whole-cube rotation (x R' U R' D2 R U' R' D2 R2 x').",
      verifiedBy: 'validate: takes the effect-built start to solved. test: it moves exactly three top-layer corners, in a 3-cycle, and nothing else (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'The three corners need to move round one step. The standard sequence for this, the A-perm, uses only the right, front and back faces.',
    firstSteps: "It begins R' F R' B2. That takes one corner out of the top layer and swaps another into its path.",
    explanation:
      "R' F R' B2 R F' R' B2 R2. This is the A-perm written for a cube that stays still. It is usually written x R' U R' D2 R U' R' D2 R2 x'; without the x rotation, U becomes F and D becomes B.",
  },
};

export default problem;
