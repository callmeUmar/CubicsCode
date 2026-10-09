import type { MatchProblem } from '../types';

const Y_PERM = "F R U' R' U' R U R' F' R U R' U' R' F R F'";

const problem: MatchProblem = {
  id: 'the-y-perm',
  number: 35,
  title: 'The Y-Perm',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Hard',
  tags: ['Build a tool'],
  description:
    'Everything is solved except four pieces of the top layer. Two corners have swapped diagonally (front-right with back-left), and two edges have swapped (back with left). All of them still have yellow on top. Swap them back. The sequence for this is called the Y-perm.',
  // Built from the written effect below, not from the reference solution.
  start: { kind: 'state', stickers: 'UUUUUUUUU LRRRRRRRR FFBFFFFFF DDDDDDDDD RBLLLLLLL BLFBBBBBB' },
  effect: {
    says: 'Two top corners have swapped diagonally: front-right and back-left. Two top edges have swapped: back and left. All four still have yellow on top, and nothing else has moved.',
    effect: { cornerCycles: [['URF', 'ULB']], edgeCycles: [['UB', 'UL']] },
    shape: 'top-layer-permutation',
  },
  goal: { kind: 'solved' },
  referenceSolution: Y_PERM,
  bestKnownMoves: 17,
  provenance: {
    start: {
      source: 'constructed',
      note: 'Built by the effect builder from the written effect, never from the reference solution (scripts/tool-problems.ts; no seed). The effect is what the Y-perm is known to do: swap two diagonal corners and the two edges next to one of them.',
      verifiedBy: 'validate: the start is the state the written effect builds, and it is of the kind "top-layer-permutation"',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'memory',
      note: 'The standard Y-perm.',
      verifiedBy: 'validate: takes the effect-built start to solved',
    },
  },
  hints: {
    nudge:
      'Two corners can never swap alone on a cube, and neither can two edges. A swap of one kind always comes with a swap of the other, which is why this position has one of each. One sequence has to put both right at once.',
    firstSteps:
      "The Y-perm is two shorter sequences back to back. The first nine moves are F R U' R' U' R U R' F'. They leave the bottom two layers solved and the top layer in more of a mess than before; the second part clears that up.",
    explanation:
      'The Y-perm swaps the front-right and back-left corners and the back and left edges, and leaves every other piece where it was. Because all it does is swap, doing it twice changes nothing.',
  },
};

export default problem;
