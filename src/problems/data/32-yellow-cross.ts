import { FIRST_TWO_LAYERS, combineMasks, faceMask, piecesMask } from '../../cube3x3';
import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'yellow-cross',
  number: 32,
  title: 'Yellow Cross',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  difficultyNote:
    'Short enough to be Easy by the rule, but nothing in the position suggests the moves: this is a sequence to know or work out, like the Sune in problem 6.',
  tags: ['Decompose'],
  description:
    'The first two layers are solved. On top, make a yellow cross: the centre and the four edge stickers around it all yellow. The top corners can be any colour, and the top edges do not have to match the sides yet. The bottom two layers must end up solved again.',
  // Built backwards (scripts/decompose-problems.ts): a state that satisfies the goal, with the intended solution undone.
  start: { kind: 'state', stickers: 'LRLUUUBLF UBURRRRRR RURFFFFFF DDDDDDDDD UFULLLLLL BUFBBBBBB' },
  alreadySolved: [
    { what: 'the first two layers', mask: piecesMask(FIRST_TWO_LAYERS) },
  ],
  goal: { kind: 'solved' },
  mask: combineMasks(piecesMask(FIRST_TWO_LAYERS), faceMask('U', ['edges'])),
  // The intended solution; the search found nothing shorter.
  referenceSolution: "F R U R' U' F'",
  bestKnownMoves: 6,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'constructed',
      note: "scripts/decompose-problems.ts: Y is a random cube (seed 32) with the bottom and middle layers held solved, then the four top edges turned yellow side up where they sit. M is written out: F R U R' U' F'. The start is Y with M undone.",
      verifiedBy: 'test: rebuilt from the recipe (problems.test.ts). validate: a physical, reachable cube',
    },
    goal: { source: 'computed', note: 'The solved cube; the bottom two layers count, and on top only the four edge stickers and the centre.' },
    reference: {
      source: 'constructed',
      note: 'scripts/decompose-problems.ts: the intended solution M of the recipe (no seed: it is written out). The search found nothing shorter.',
      verifiedBy: 'validate: reaches the goal, and the exhaustive search finds nothing shorter',
    },
  },
  hints: {
    nudge:
      'Two of the four top edges already show yellow on top, and with the centre they make a bar from left to right. The front and back edges have their yellow on the side instead.',
    firstSteps:
      "The fix is a short sandwich. Open with F, do the four-move trigger from problem 2 (R U R' U'), and close with F', which undoes the opening move. Sandwiches like this change a few pieces and put everything else back.",
    explanation:
      "F brings the front top edge round to the right-hand side, where the trigger R U R' U' can reach it, and F' puts the front face back. When it is over, the two top edges that had yellow on the side have been turned over, and the bottom two layers are exactly as they were.",
  },
};

export default problem;
