import { piecesMask } from '../../cube3x3';
import type { MatchProblem } from '../types';

/** The corner at the bottom, back and left, and the three edges that touch it. */
const BLOCK = ['DBL', 'DL', 'DB', 'BL'];

const problem: MatchProblem = {
  id: 'block-2x2x2',
  number: 28,
  title: '2x2x2 Block',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Decompose'],
  description:
    'Build a 2x2x2 block in the bottom-back-left corner of the cube: the white, blue and red corner together with the three edges next to it, each matching the centres it touches. Drag the cube to see that corner. Everything else can be left in any state. Building blocks like this one, instead of whole layers, is another way to begin a solve.',
  // Built backwards (scripts/decompose-problems.ts): a state that satisfies the goal, with the intended solution undone.
  start: { kind: 'state', stickers: 'RBFUUUFDR FLDLRFDFF DLUDFBBUL RRBLDULRU BBLFLBUFU RRDRBDLDB' },
  goal: { kind: 'solved' },
  mask: piecesMask(BLOCK),
  // Shorter than the intended solution (L F L2 F R2 L2 D'); found by findShortestSolution.
  referenceSolution: "F2 R U2 B L2 D'",
  bestKnownMoves: 6,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'constructed',
      note: 'scripts/decompose-problems.ts: Y is a random cube (seed 28) with the corner DBL and the edges DL, DB and BL held solved. M is randomScramble(7, seed 3), the first seed whose start needs exactly 6 moves. The start is Y with M undone.',
      verifiedBy: 'test: rebuilt from the recipe (problems.test.ts). validate: a physical, reachable cube',
    },
    goal: { source: 'computed', note: 'The solved cube; only one corner, the three edges next to it and the centres count.' },
    reference: {
      source: 'search',
      note: "findShortestSolution on the start, run by scripts/decompose-problems.ts. It is shorter than the intended solution, L F L2 F R2 L2 D'.",
      verifiedBy: 'validate: reaches the goal, and the exhaustive search finds nothing shorter. test: equals the search output (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'Only four pieces matter: one corner and the three edges that touch it. Find them first. Two of the edges have a white sticker; the third is blue and red.',
    firstSteps:
      'Build it in two parts. First bring the corner and its two white edges side by side, joined the way they belong, even if the group is not yet in the right place. Then bring that group and the fourth edge home.',
    explanation:
      "F2 puts one white edge on the bottom. R, U2 and B then bring the corner and the other white edge together in the top layer on the left side. L2 swings those two down to the bottom and brings the blue and red edge home at the same time, and D' turns the three bottom pieces round into the corner.",
  },
};

export default problem;
