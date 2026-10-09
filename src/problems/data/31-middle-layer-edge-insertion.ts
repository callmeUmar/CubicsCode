import { FIRST_LAYER, FIRST_TWO_LAYERS, piecesMask } from '../../cube3x3';
import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'middle-layer-edge-insertion',
  number: 31,
  title: 'Middle-Layer Edge Insertion',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Decompose'],
  description:
    'The first layer is solved, and so are three of the four middle-layer edges. Put the last one in: the green and orange edge belongs in the middle layer between the green and orange sides. Everything in the bottom two layers must end up solved; the top layer can be left in any state.',
  // Built backwards (scripts/decompose-problems.ts): a state that satisfies the goal, with the intended solution undone.
  start: { kind: 'state', stickers: 'UULRULUUL UUURRRRRR RFFFFUFFF DDDDDDDDD BFFLLLLLL BBRBBBBBB' },
  alreadySolved: [
    { what: 'the first layer', mask: piecesMask(FIRST_LAYER) },
    { what: 'three of the four middle-layer edges', mask: piecesMask(['FL', 'BL', 'BR']) },
  ],
  goal: { kind: 'solved' },
  mask: piecesMask(FIRST_TWO_LAYERS),
  // The intended solution; the search found nothing shorter.
  referenceSolution: "R U' R' U' F' U F",
  bestKnownMoves: 7,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'constructed',
      note: "scripts/decompose-problems.ts: Y is a random cube (seed 31) with the bottom and middle layers held solved. M is written out: R U' R' U' F' U F. The start is Y with M undone.",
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
      'The missing edge is green and orange, and it is in the top layer, on the left. Its place is on the other side of the cube, in the middle layer between the green and orange sides.',
    firstSteps:
      'An edge cannot simply be dropped into the middle layer from above, because turning it down would push out the corner below its place. So take that corner out first, set it next to the edge in the top layer as a matching pair, and then put the two back together.',
    explanation:
      "R U' R' lifts the corner below the empty place into the top layer and sets it down beside the edge, colours matching, as a pair. U' moves the pair aside, F' turns the front face to bring the empty place up to the top, U slides the pair into it, and F turns the front face back, taking the pair down into place.",
  },
};

export default problem;
