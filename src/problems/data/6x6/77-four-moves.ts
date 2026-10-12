import type { MatchProblem } from '../../types';

const problem: MatchProblem = {
  id: '6x6-four-moves',
  number: 77,
  title: 'Four Moves on the 6x6, Proven',
  puzzle: '6x6',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Shortest path'],
  description:
    'This 6x6 was mixed with four moves, which are not shown. It can be solved in four moves and not in fewer: a computer has tried every sequence of three. Find a way back.',
  start: {
    kind: 'state',
    stickers: 'DDDDRRDDDDRRDDDDRRUUUURRUUUULLUUUURR BFBBBBBFBBBBBFBBBBFFFFBFFFFFBFRRRRUU RRRRDDRRRRDDRRRRDDRRRRUULLLLUUBBBFFF UUUDDDUUUDDDUUUDDDUUUDDDLRLLLLLRLLLL BBBFFFFFFFFFBBBFFFBBBFFFBBBBBBDDLLLL UULLLLUURRRRUULLLLDDLLLLDDLLLLFFFFBF',
  },
  goal: { kind: 'solved' },
  referenceSolution:
    "5Uw' Bw' 3Lw2 2D2",
  bestKnownMoves: 4,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'constructed',
      note: "Four seeded moves (seed 77: the first seed, counting from the problem's number, whose result needs exactly four moves), stored as the picture they make (scripts/starter-recipes.ts).",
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
    nudge: 'One of the four moves turned everything except the bottom layer. Look at the bottom layer against the rest of the cube.',
    firstSteps:
      "The reference starts with 5Uw': the top five layers turned together, which leaves only the bottom layer behind. The next move turns two layers at the back.",
    explanation:
      'Five layers of six turned together are one move, like any block of neighbouring layers. 3Lw2 is a half turn of the left half of the cube, and 2D2 a half turn of the second layer from the bottom.',
  },
};

export default problem;
