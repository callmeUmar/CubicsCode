import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'superflip',
  number: 9,
  title: 'Superflip',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Hard',
  tags: ['Patterns'],
  description:
    'Start from a solved cube and flip all twelve edges where they sit, leaving every corner solved. This famous position is as far from solved as a cube can be.',
  start: { kind: 'scramble', moves: '' },
  // Every edge flipped in place, written out sticker by sticker (faces U R F D L B).
  goal: {
    kind: 'state',
    stickers: 'UBULURUFU RURFRBRDR FUFLFRFDF DFDLDRDBD LULBLFLDL BUBRBLBDB',
  },
  pattern: { check: 'superflip' },
  referenceSolution: "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2",
  bestKnownMoves: 20,
  provenance: {
    start: { source: 'computed', note: 'The solved cube.' },
    goal: {
      source: 'constructed',
      note: 'scripts/find-references.ts prints flipAllEdges(solved); no seed is involved.',
      verifiedBy: 'validate: the goal passes the pattern check "superflip". test: equals flipAllEdges(solved) (problems.test.ts)',
    },
    reference: {
      source: 'memory',
      note: 'A published 20-move superflip.',
      verifiedBy: 'validate: reaches the goal exactly',
    },
  },
  hints: {
    nudge:
      'There is no short trick. It has been proven that this position cannot be reached in fewer than 20 moves, which is also the most any position ever needs.',
    firstSteps: 'The reference begins U R2 F B R B2 R U2 L B2. That is the first half; ten more moves follow.',
    explanation:
      "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2. A known 20-move superflip. Nothing shorter exists, so matching it means you solved this one optimally.",
  },
};

export default problem;
