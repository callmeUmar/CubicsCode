import { faceMask } from '../../cube3x3';
import type { MatchProblem } from '../types';

/** Lifts the four bottom edges to the top, white side up. Only where the white ends up matters for the goal. */
const DAISY = 'F2 R2 B2 L2';

const problem: MatchProblem = {
  id: 'daisy',
  number: 26,
  title: 'Daisy',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Decompose'],
  description:
    'Make a daisy on top: the four white edges (the pieces with two stickers) around the yellow centre, each with its white sticker facing up. Their other colours do not matter, and neither does anything else on the cube. A daisy is a common first step towards the white cross, because from here every petal is one half turn away from the bottom.',
  // Built backwards (scripts/decompose-problems.ts): a state that satisfies the goal, with the intended solution undone.
  start: { kind: 'state', stickers: 'DLBDUFDLL URUBRFUUU BFFDFRFUF DBRUDLDRB FBLLLRBFL RBRDBDLUR' },
  goal: { kind: 'moves', moves: DAISY },
  mask: faceMask('U', ['edges']),
  // Shorter than the intended solution (R' U' L' R' U2 L2); found by findShortestSolution.
  referenceSolution: "U R' L U L2",
  bestKnownMoves: 5,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'constructed',
      note: 'scripts/decompose-problems.ts: Y is a random cube (seed 26) with the white cross held solved, then lifted to the top with F2 R2 B2 L2. M is randomScramble(6, seed 9), the first seed whose start needs exactly 5 moves. The start is Y with M undone.',
      verifiedBy: 'test: rebuilt from the recipe (problems.test.ts). validate: a physical, reachable cube',
    },
    goal: {
      source: 'memory',
      note: 'The solved cube after four half turns of the side faces, which stand the four white edges on top. Only the four top edge stickers and the centres count.',
      verifiedBy: 'test: the four counted stickers on top are white (problems.test.ts)',
    },
    reference: {
      source: 'search',
      note: "findShortestSolution on the start, run by scripts/decompose-problems.ts. It is shorter than the intended solution, R' U' L' R' U2 L2.",
      verifiedBy: 'validate: reaches the goal, and the exhaustive search finds nothing shorter. test: equals the search output (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'Find the four white edges. One is already a petal. The other three are standing in the middle layer, each with its white sticker on a side face.',
    firstSteps:
      'A white edge standing in the middle layer is one quarter turn of a side face away from the top. Before making that turn, turn the top so that an empty spot is waiting where the edge will arrive. Otherwise a petal that is already up gets knocked out.',
    explanation:
      "U moves the petal that is already up round to the back, clear of the left side. R' turns the white edge at the back right up to the top, and L does the same at the back left, while also dropping the last white edge to the bottom. U turns the daisy so the left spot is empty again, and L2 lifts the last edge into it.",
  },
};

export default problem;
