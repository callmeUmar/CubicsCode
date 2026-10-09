import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'twist-two-corners',
  number: 42,
  title: 'Twist Two Corners',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  tags: ['Build a tool'],
  description:
    'Everything is solved except two corners of the top layer, both on the right. Each is in its own place but twisted: the front-right corner a third of a turn clockwise, and the back-right corner a third of a turn counterclockwise. Untwist them both without disturbing anything else. A single corner can never be twisted alone, so they have to be done as a pair.',
  // Built from the written effect below, not from the reference solution.
  start: { kind: 'state', stickers: 'UUBUUUUUF URURRRRRR FFRFFFFFF DDDDDDDDD LLLLLLLLL RBBBBBBBB' },
  effect: {
    says: 'Two top corners are twisted where they sit: the front-right corner a third of a turn clockwise, and the back-right corner a third of a turn counterclockwise. Nothing else has moved or turned.',
    effect: { cornerTwists: { URF: 'clockwise', UBR: 'counterclockwise' } },
    shape: 'two-corners-twisted',
  },
  goal: { kind: 'solved' },
  // The cubejs solver's solution. The commutator in the hints also solves it, in one move more.
  referenceSolution: "F U' R2 U R2 U F U' F2 D R2 D' R2",
  bestKnownMoves: 13,
  provenance: {
    start: {
      source: 'constructed',
      note: 'Built by the effect builder from the written effect, never from the reference solution (scripts/tool-problems.ts; no seed). The effect is the problem itself: two corners twisted in place, in opposite directions.',
      verifiedBy: 'validate: the start is the state the written effect builds, and it is of the kind "two-corners-twisted"',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'solver',
      note: "cubejs, through the solver bridge (scripts/tool-problems.ts). It is one move shorter than the commutator described in the hints, R2 B R B' D2 R U R' D2 B R' B' R2 U', which was built from a searched part. No remembered algorithm was used.",
      verifiedBy: 'validate: takes the effect-built start to solved. test: equals the solver output, and the commutator in the hints solves the start too (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'Twisting one top corner is easy if you are allowed to wreck the two layers below. As in problem 41, the art is to get that wreckage undone again for free.',
    firstSteps:
      "Find a sequence A that untwists the front-right corner and leaves the rest of the top layer exactly as it was: R2 B R B' D2 R is one. Then do A, turn the top (U) to bring the back-right corner into the same spot, undo A, and turn the top back (U'). That takes 14 moves.",
    explanation:
      "The reference is a computer-found solution, one move shorter than the one you can build, and it has no simple story. The built one works like this. A untwists the front-right corner and scrambles the layers below. U brings the other twisted corner into the same spot. Undoing A puts the layers below back exactly as they were, and gives that corner the opposite twist, which is the one it needs. U' turns the top back.",
  },
};

export default problem;
