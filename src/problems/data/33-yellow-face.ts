import { FIRST_TWO_LAYERS, combineMasks, faceMask, piecesMask } from '../../cube3x3';
import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'yellow-face',
  number: 33,
  title: 'Yellow Face',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  difficultyNote:
    'Short enough to be Easy by the rule, but nothing in the position suggests the moves: this is a sequence to know or work out, like the Sune in problem 6.',
  tags: ['Decompose'],
  description:
    'The first two layers are solved and the yellow cross is done. Finish the top face: make all nine stickers on top yellow. The top pieces do not have to match the sides yet, and the bottom two layers must end up solved again.',
  // Built backwards (scripts/decompose-problems.ts): a state that satisfies the goal, with the intended solution undone.
  start: { kind: 'state', stickers: 'RUFUUUUUB RRURRRRRR LBUFFFFFF DDDDDDDDD FLBLLLLLL LFUBBBBBB' },
  alreadySolved: [
    { what: 'the first two layers', mask: piecesMask(FIRST_TWO_LAYERS) },
    { what: 'the yellow cross', mask: faceMask('U', ['edges']) },
  ],
  goal: { kind: 'solved' },
  mask: combineMasks(piecesMask(FIRST_TWO_LAYERS), faceMask('U', ['edges', 'corners'])),
  // The intended solution; the search found nothing shorter.
  referenceSolution: "R U R' U R U2 R'",
  bestKnownMoves: 7,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'constructed',
      note: "scripts/decompose-problems.ts: Y is a random cube (seed 33) with the bottom and middle layers held solved, then every top piece turned yellow side up where it sits. M is written out: R U R' U R U2 R' (the Sune). The start is Y with M undone.",
      verifiedBy: 'test: rebuilt from the recipe (problems.test.ts). validate: a physical, reachable cube',
    },
    goal: { source: 'computed', note: 'The solved cube; the bottom two layers count, and on top only the nine stickers of the top face.' },
    reference: {
      source: 'constructed',
      note: 'scripts/decompose-problems.ts: the intended solution M of the recipe (no seed: it is written out). The search found nothing shorter.',
      verifiedBy: 'validate: reaches the goal, and the exhaustive search finds nothing shorter',
    },
  },
  hints: {
    nudge:
      'One corner, at the front left, is already yellow on top. The other three corners all need the same thing: a third of a turn where they sit, all three in the same direction.',
    firstSteps:
      'This is the position the Sune from problem 6 was made for. It uses only the right and top faces: the right face goes up and comes back down twice, with turns of the top in between.',
    explanation:
      'The Sune carries the corner that is already right from the front left to the back right, still yellow side up. It moves the other three corners too, and gives each of them a third of a turn on the way, which brings their yellow stickers to the top. The four edges stay yellow side up, and the bottom two layers end exactly as they began.',
  },
};

export default problem;
