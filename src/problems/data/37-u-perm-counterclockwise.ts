import type { MatchProblem } from '../types';

const U_PERM = "R U' R U R U R U' R' U' R2";

const problem: MatchProblem = {
  id: 'u-perm-counterclockwise',
  number: 37,
  title: 'U-Perm: Counterclockwise',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  tags: ['Build a tool'],
  description:
    'Everything is solved except three edges of the top layer. Seen from above, they have gone round clockwise: front to left, left to right, right to front. The back edge has not moved, and all three still have yellow on top. Send them back round, counterclockwise. The sequence for this is one of the two U-perms.',
  // Built from the written effect below, not from the reference solution.
  start: { kind: 'state', stickers: 'UUUUUUUUU RLRRRRRRR FRFFFFFFF DDDDDDDDD LFLLLLLLL BBBBBBBBB' },
  effect: {
    says: 'Seen from above, three top edges have gone round clockwise: front to left, left to right, right to front. The back edge and all four corners have not moved, and all three edges still have yellow on top.',
    effect: { edgeCycles: [['UF', 'UL', 'UR']] },
    shape: 'top-layer-permutation',
  },
  goal: { kind: 'solved' },
  referenceSolution: U_PERM,
  bestKnownMoves: 11,
  provenance: {
    start: {
      source: 'constructed',
      note: 'Built by the effect builder from the written effect, never from the reference solution (scripts/tool-problems.ts; no seed). A U-perm is known to cycle three top edges and leave the fourth, and every corner, alone. This problem and the next cover the two directions.',
      verifiedBy: 'validate: the start is the state the written effect builds, and it is of the kind "top-layer-permutation"',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'memory',
      note: 'One of the two standard U-perms. Which of the two solves which direction was settled by validation, not by memory.',
      verifiedBy: 'validate: takes the effect-built start to solved',
    },
  },
  hints: {
    nudge:
      'Nothing on the front, left or back face needs to turn. The whole job can be done with the right face and the top.',
    firstSteps:
      "Use only R and U. The first six moves are R U' R U R U.",
    explanation:
      'This U-perm takes the three edges round counterclockwise, seen from above, and leaves every corner alone. The other U-perm, in the next problem, takes them round the other way; doing this one twice has the same result as doing that one once.',
  },
};

export default problem;
