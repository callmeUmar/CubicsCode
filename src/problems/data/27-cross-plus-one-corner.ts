import { CROSS, piecesMask } from '../../cube3x3';
import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'cross-plus-one-corner',
  number: 27,
  title: 'Cross Plus One Corner',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Decompose'],
  description:
    'The white cross is already solved on the bottom. Add one corner to it: the white, green and orange corner belongs on the bottom between the green and orange sides. Put it there without losing the cross. The white face is underneath, so drag the cube to look at it.',
  // Built backwards (scripts/decompose-problems.ts): a state that satisfies the goal, with the intended solution undone.
  start: { kind: 'state', stickers: 'DFFUUFRRF DLUBRLBRU DFLRFLBFU LDRDDDRDB RBFRLBULD LUBUBULBF' },
  alreadySolved: [
    { what: 'the white cross', mask: piecesMask(CROSS) },
  ],
  goal: { kind: 'solved' },
  mask: piecesMask([...CROSS, 'DFR']),
  // The intended solution; the search found nothing shorter.
  referenceSolution: "U' R U R'",
  bestKnownMoves: 4,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'constructed',
      note: "scripts/decompose-problems.ts: Y is a random cube (seed 27) with the white cross and the DFR corner held solved. M is written out: U' R U R'. The start is Y with M undone.",
      verifiedBy: 'test: rebuilt from the recipe (problems.test.ts). validate: a physical, reachable cube',
    },
    goal: { source: 'computed', note: 'The solved cube; only the white cross, the white-green-orange corner and the centres count.' },
    reference: {
      source: 'constructed',
      note: 'scripts/decompose-problems.ts: the intended solution M of the recipe (no seed: it is written out). The search found nothing shorter.',
      verifiedBy: 'validate: reaches the goal, and the exhaustive search finds nothing shorter',
    },
  },
  hints: {
    nudge:
      'The corner you need has white, green and orange on it, and it is in the top layer. Its place is straight below the top-right-front corner.',
    firstSteps:
      'First turn the top until the corner sits directly above its place, here with its white sticker facing right. Then three moves take it down, and the cross is broken only for a moment: turn the right face up, turn the top, turn the right face back.',
    explanation:
      "U' brings the corner above its place. R carries it to the back and lifts its place up to the top, U slides the corner into that place, and R' turns the right face back, taking the corner down and putting the cross together again.",
  },
};

export default problem;
