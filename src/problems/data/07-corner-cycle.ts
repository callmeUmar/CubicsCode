import { invert } from '../../engine';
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
  start: { kind: 'scramble', moves: invert(A_PERM) },
  goal: { kind: 'solved' },
  referenceSolution: A_PERM,
  bestKnownMoves: 9,
  provenance: {
    start: { source: 'computed', note: 'start built from the algorithm itself; independent check pending Step 8' },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'memory',
      note: "The A-perm, typed by hand as face turns from its usual form with a whole-cube rotation (x R' U R' D2 R U' R' D2 R2 x').",
      verifiedBy:
        'test: it moves exactly three top-layer corners, in a 3-cycle, and nothing else (problems.test.ts). validate: takes the start to solved, but the start is the inverse of this same sequence.',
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
