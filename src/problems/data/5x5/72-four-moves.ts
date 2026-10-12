import type { MatchProblem } from '../../types';

const problem: MatchProblem = {
  id: '5x5-four-moves',
  number: 72,
  title: 'Four Moves on the 5x5, Proven',
  puzzle: '5x5',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Shortest path'],
  description:
    'This 5x5 was mixed with four moves, which are not shown. It can be solved in four moves and not in fewer: a computer has tried every sequence of three. Find a way back.',
  start: {
    kind: 'state',
    stickers: 'UUBUBRRRRBRRRRBRRRRBUUBUB RRRRRFFUFRFFUFRDDFDDRRRRR FFUFULUUULLBBBLFFUFRFFUFU DDFDFLLLLFLLLLFLLLLFDDFDF LUUULLBDBBLBDBBLUUULLUUUL DBDBBDDFDDDDFDDLBDBBDBDBB',
  },
  goal: { kind: 'solved' },
  referenceSolution:
    '2-3Uw R 2-4Fw 3R',
  bestKnownMoves: 4,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'constructed',
      note: "Four seeded moves (seed 72: the first seed, counting from the problem's number, whose result needs exactly four moves), stored as the picture they make (scripts/starter-recipes.ts).",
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
    nudge: 'The move made last turned two inner layers together: the second and third from the top.',
    firstSteps:
      'Undo that with 2-3Uw. The next move to undo is a plain quarter turn of the right face.',
    explanation:
      '2-4Fw is the three layers between the front face and the back face, turned together; 3R is the middle layer between left and right, alone. Any block of neighbouring layers turned together counts as one move.',
  },
};

export default problem;
