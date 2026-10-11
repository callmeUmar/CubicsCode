import type { MatchProblem } from '../../types';

const problem: MatchProblem = {
  id: '7x7-four-moves',
  number: 81,
  title: 'Four Moves on the 7x7, Proven',
  puzzle: '7x7',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Shortest path'],
  description:
    'This 7x7 was mixed with four moves, which are not shown. It can be solved in four moves and not in fewer: a computer has tried every sequence of three. Find a way back.',
  start: {
    kind: 'state',
    stickers: 'BUUUUFFBUUUUFFDRRRRFFDRRRRFFDUUUUFFDUUUUFFDUUUUFF RRRRRRRRRRRRRRRRRRRRRRRBBBBBRRBBBBBUUBBBBBUUBBBBB LFFFFDDLFFFFDDLFFFFDDLDDDDDDBDDDDDDBRRRRRRBRRRRRR UBBBBBBUBBBBBBRDDLLDDRDDLLDDUDDLLDDUDDLLDDUDDLLDD DDFFFFFDDFFFFFLLFFFFFLLFFFFFLLLUULLLLLUULLLLLUULL UUBBBBRUUBBBBRUUBBBBDLLUULLDLLUULLFLLUULLFLLUULLF',
  },
  goal: { kind: 'solved' },
  referenceSolution:
    "L2 4Dw Rw' 3-4Bw'",
  bestKnownMoves: 4,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'constructed',
      note: "Four seeded moves (seed 81: the first seed, counting from the problem's number, whose result needs exactly four moves), stored as the picture they make (scripts/starter-recipes.ts).",
      verifiedBy: 'validate: a cube that turning can reach, and not solved. test: equal to what the recipe builds',
    },
    goal: {
      source: 'computed',
      note: 'The solved cube.',
    },
    reference: {
      source: 'constructed',
      note: 'The four moves taken back, last one first (scripts/starter-recipes.ts).',
      verifiedBy: 'validate: it solves the start, and trying every sequence of three moves finds none that does',
    },
  },
  hints: {
    nudge: 'One outer face has had a half turn by itself. It is the easiest of the four moves to see.',
    firstSteps:
      'That face is the left one: begin with L2. The next move turns the four bottom layers together.',
    explanation:
      '4Dw is the bottom face with the three layers above it. 3-4Bw is the third and fourth layers from the back, turned together. Each counts as one move.',
  },
};

export default problem;
