import type { MatchProblem } from '../types';

const U_PERM = "R2 U R U R' U' R' U' R' U R'";

const problem: MatchProblem = {
  id: 'u-perm-clockwise',
  number: 38,
  title: 'U-Perm: Clockwise',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  tags: ['Build a tool'],
  description:
    'Everything is solved except three edges of the top layer. Seen from above, they have gone round counterclockwise: front to right, right to left, left to front. The back edge has not moved, and all three still have yellow on top. Send them back round, clockwise. This is the other of the two U-perms.',
  // Built from the written effect below, not from the reference solution.
  start: { kind: 'state', stickers: 'UUUUUUUUU RFRRRRRRR FLFFFFFFF DDDDDDDDD LRLLLLLLL BBBBBBBBB' },
  effect: {
    says: 'Seen from above, three top edges have gone round counterclockwise: front to right, right to left, left to front. The back edge and all four corners have not moved, and all three edges still have yellow on top.',
    effect: { edgeCycles: [['UF', 'UR', 'UL']] },
    shape: 'top-layer-permutation',
  },
  goal: { kind: 'solved' },
  referenceSolution: U_PERM,
  bestKnownMoves: 11,
  provenance: {
    start: {
      source: 'constructed',
      note: 'Built by the effect builder from the written effect, never from the reference solution (scripts/tool-problems.ts; no seed). A U-perm is known to cycle three top edges and leave the fourth, and every corner, alone. This problem and the one before cover the two directions.',
      verifiedBy: 'validate: the start is the state the written effect builds, and it is of the kind "top-layer-permutation"',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'memory',
      note: 'The other of the two standard U-perms. Which of the two solves which direction was settled by validation, not by memory.',
      verifiedBy: 'validate: takes the effect-built start to solved',
    },
  },
  hints: {
    nudge:
      "These are the same three edges as in problem 37, gone round the other way. That problem's sequence done twice would solve this one, but there is a sequence that does it in one go.",
    firstSteps:
      "Again only R and U are needed. The first six moves are R2 U R U R' U'.",
    explanation:
      'This U-perm takes the three edges round clockwise, seen from above, and leaves every corner alone. It is the sequence of problem 37 played backwards.',
  },
};

export default problem;
