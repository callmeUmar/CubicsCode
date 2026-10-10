import { FIRST_TWO_LAYERS, piecesMask } from '../../cube3x3';
import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'first-two-layers',
  number: 30,
  title: 'First Two Layers',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Decompose'],
  description:
    'Finish the bottom two layers. One corner and one edge are missing from them, and the rest of the first two layers is solved. The two missing pieces belong in the same place, one above the other, between the green and orange sides. The top layer can be left in any state.',
  // Built backwards (scripts/decompose-problems.ts): a state that satisfies the goal, with the intended solution undone.
  start: { kind: 'state', stickers: 'FUULUFBRD FRLBRRBRR RURFFUFFL DDUDDDDDD UUULLLLLL FFRBBBBBB' },
  alreadySolved: [
    { what: 'the rest of the first two layers', mask: piecesMask(FIRST_TWO_LAYERS.filter((piece) => piece !== 'DFR' && piece !== 'FR')) },
  ],
  goal: { kind: 'solved' },
  mask: piecesMask(FIRST_TWO_LAYERS),
  // The intended solution; the search found nothing shorter.
  referenceSolution: "R U2 R' U' R U R'",
  bestKnownMoves: 7,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'constructed',
      note: "scripts/decompose-problems.ts: Y is a random cube (seed 30) with the bottom and middle layers held solved. M is written out: R U2 R' U' R U R'. The start is Y with M undone.",
      verifiedBy: 'test: rebuilt from the recipe (problems.test.ts). validate: a physical, reachable cube',
    },
    goal: { source: 'computed', note: 'The solved cube; only the bottom and middle layers count.' },
    reference: {
      source: 'constructed',
      note: 'scripts/decompose-problems.ts: the intended solution M of the recipe (no seed: it is written out). The search found nothing shorter.',
      verifiedBy: 'validate: reaches the goal, and the exhaustive search finds nothing shorter',
    },
  },
  hints: {
    nudge:
      'The two missing pieces are both in the top layer, next to each other: the white, green and orange corner, with white facing up, and the green and orange edge. They go into the same place, so they can travel there together.',
    firstSteps:
      "Join the corner and the edge into a pair in the top layer first, with their matching colours side by side, and then put the pair in with one short move. A corner with white facing up cannot be paired as it is, so the first three moves, R U2 R', turn it onto its side.",
    explanation:
      "R U2 R' turns the corner so that white no longer faces up. U' and R then bring the corner and the edge side by side with their colours matching: a pair. U and R' carry the pair round and down into its place.",
  },
};

export default problem;
