import { piecesMask } from '../../cube3x3';
import type { MatchProblem } from '../types';

/** The 2x2x2 block of problem 28, and the three pieces that extend it forwards. */
const SMALL_BLOCK = ['DBL', 'DL', 'DB', 'BL'];
const BLOCK = [...SMALL_BLOCK, 'DLF', 'DF', 'FL'];

const problem: MatchProblem = {
  id: 'block-2x2x3',
  number: 29,
  title: '2x2x3 Block',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Decompose'],
  description:
    'The 2x2x2 block from problem 28 is already built in the bottom-back-left corner. Extend it forwards into a 2x2x3 block by adding three pieces: the white, red and green corner and the two edges next to it. That finishes the left and middle part of the bottom two layers, and leaves only the top layer and the right side to do.',
  // Built backwards (scripts/decompose-problems.ts): a state that satisfies the goal, with the intended solution undone.
  start: { kind: 'state', stickers: 'LLFRUUDFR FLLBRDUUD RRUDFUBRL RBFDDFDDR BUBLLFLLU DFURBBFBB' },
  alreadySolved: [
    { what: 'the 2x2x2 block', mask: piecesMask(SMALL_BLOCK) },
  ],
  goal: { kind: 'solved' },
  mask: piecesMask(BLOCK),
  // Shorter than the intended solution (F R F2 R U2 F2 U' R' F); found by findShortestSolution.
  referenceSolution: "R F2 R U F' U F'",
  bestKnownMoves: 7,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'constructed',
      note: 'scripts/decompose-problems.ts: Y is a random cube (seed 29) with the seven pieces of the block held solved. M is randomScramble(9, seed 3) using only U, R and F, which cannot disturb the 2x2x2 block; the first seed whose start needs exactly 7 moves. The start is Y with M undone.',
      verifiedBy: 'test: rebuilt from the recipe (problems.test.ts). validate: a physical, reachable cube',
    },
    goal: { source: 'computed', note: 'The solved cube; only two corners, five edges and the centres count.' },
    reference: {
      source: 'search',
      note: "findShortestSolution on the start, run by scripts/decompose-problems.ts. It is shorter than the intended solution, F R F2 R U2 F2 U' R' F.",
      verifiedBy: 'validate: reaches the goal, and the exhaustive search finds nothing shorter. test: equals the search output (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'Three pieces are missing: one corner and two edges. They all belong on or next to the front face, so the front face will be turned last. The block you already have touches only the bottom, back and left faces.',
    firstSteps:
      'Turning the top, right and front faces can never disturb the finished block, so use only those three. Gather the three missing pieces on the front face, joined to each other the way they belong, one quarter turn away from home.',
    explanation:
      "The last move, F', turns all three pieces into place at once: just before it, the corner sits at the top left of the front face with the two edges beside it, joined as they belong. The six moves before that assemble this group using only the right, front and top faces, so the finished block is never touched.",
  },
};

export default problem;
