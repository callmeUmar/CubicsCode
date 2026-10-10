import type { MatchProblem } from '../types';

const ANTI_SUNE = "R U2 R' U' R U' R'";

const problem: MatchProblem = {
  id: 'the-anti-sune',
  number: 34,
  title: 'The Anti-Sune',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  difficultyNote:
    'Short enough to be Easy by the rule, but nothing in the position suggests the moves: this is a sequence to know or work out, like the Sune in problem 6.',
  tags: ['Build a tool'],
  description:
    'Everything is solved except the top layer. This is the position the Sune from problem 6 leaves behind when it is done on a solved cube: three top corners are twisted clockwise, and only the corner at the back right has yellow on top. Put it right. The sequence that does it is called the Anti-Sune.',
  // Built from the written effect below, not from the reference solution.
  start: { kind: 'state', stickers: 'FUUUUURUB ULLRRRRRR UFLFFFFFF DDDDDDDDD UBBLLLLLL FRRBBBBBB' },
  effect: {
    says: 'Seen from above, the top corners have swapped places in two diagonal pairs: front-right with back-left, and front-left with back-right. Three top edges have gone round counterclockwise: right to back, back to left, left to right. The front edge has not moved, and every top edge still has yellow on top. The corner now at the back right has yellow on top. Each of the other three corners is twisted a third of a turn clockwise where it sits. Nothing below the top layer has moved.',
    effect: {
      cornerCycles: [
        ['URF', 'ULB'],
        ['UFL', 'UBR'],
      ],
      edgeCycles: [['UR', 'UB', 'UL']],
      cornerTwists: { URF: 'clockwise', UFL: 'clockwise', ULB: 'clockwise' },
    },
    shape: 'three-corners-twisted',
  },
  goal: { kind: 'solved' },
  referenceSolution: ANTI_SUNE,
  bestKnownMoves: 7,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'constructed',
      note: 'Built by the effect builder from the written effect, never from the reference solution (scripts/tool-problems.ts; no seed). The twists are the textbook description of the Anti-Sune case: three corners twisted clockwise, the fourth with yellow on top. Where each piece goes was worked out by hand from the Sune, of which this is the reverse.',
      verifiedBy: 'validate: the start is the state the written effect builds, and it is of the kind "three-corners-twisted"',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'memory',
      note: 'The standard Anti-Sune.',
      verifiedBy: 'validate: takes the effect-built start to solved, and the exhaustive search finds nothing shorter',
    },
  },
  hints: {
    nudge:
      'Whatever a sequence does, the same sequence played backwards undoes. You already know a seven-move sequence that produces exactly this position.',
    firstSteps:
      "Play the Sune from problem 6 backwards: take its moves in reverse order and reverse each one. Its last move was R', so this one starts with R, and its U2 stays a U2.",
    explanation:
      'The Anti-Sune is the Sune undone. It gives each of the three twisted corners a third of a turn counterclockwise, which brings their yellow stickers to the top, and it takes the corners and three of the edges back to where they belong.',
  },
};

export default problem;
