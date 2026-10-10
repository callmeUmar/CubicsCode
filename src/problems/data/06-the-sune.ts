import type { MatchProblem } from '../types';

const SUNE = "R U R' U R U2 R'";

const problem: MatchProblem = {
  id: 'the-sune',
  number: 6,
  title: 'The Sune',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  tags: ['Build a tool'],
  description:
    'Everything is solved except the top layer. One of the best-known sequences in cubing, the Sune, fixes this position in seven moves using only the right and top faces.',
  start: { kind: 'state', stickers: 'RUFUUUUUL BBURRRRRR BFUFFFFFF DDDDDDDDD FRRLLLLLL LLUBBBBBB' },
  effect: {
    says: 'Seen from above, the top corners have swapped places in two diagonal pairs: front-right with back-left, and front-left with back-right. Three top edges have gone round clockwise: right to left, left to back, back to right. The front edge has not moved, and every top edge still has yellow on top. The corner now at the front left has yellow on top. Each of the other three corners is twisted a third of a turn counterclockwise where it sits. Nothing below the top layer has moved.',
    effect: {
      cornerCycles: [
        ['URF', 'ULB'],
        ['UFL', 'UBR'],
      ],
      edgeCycles: [['UR', 'UL', 'UB']],
      cornerTwists: { URF: 'counterclockwise', ULB: 'counterclockwise', UBR: 'counterclockwise' },
    },
    shape: 'three-corners-twisted',
  },
  goal: { kind: 'solved' },
  referenceSolution: SUNE,
  bestKnownMoves: 7,
  provenOptimal: true,
  difficultyNote:
    'Seven moves would be Easy by the rule, but nothing in the position suggests them: this is a sequence to know or work out, like the other last-layer algorithms.',
  provenance: {
    start: {
      source: 'constructed',
      note: 'Built by the effect builder from the written effect, never from the reference solution (scripts/tool-problems.ts; no seed). The twists are the textbook description of the Sune case: three corners twisted counterclockwise, the fourth with yellow on top. Where each piece goes was worked out by hand, one move at a time.',
      verifiedBy: 'validate: the start is the state the written effect builds, and it is of the kind "three-corners-twisted"',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'memory',
      note: 'The standard Sune.',
      verifiedBy: 'validate: takes the effect-built start to solved, and the exhaustive search finds nothing shorter',
    },
  },
  hints: {
    nudge:
      'Only R and U turns are needed. The right face goes up and comes back down twice, with the top turning in the same direction in between.',
    firstSteps: "It begins R U R' U. After that, the right face goes up one more time.",
    explanation:
      "R U R' U R U2 R'. The right face lifts a block out and puts it back twice; the U turns in between change which pieces it comes back to.",
  },
};

export default problem;
