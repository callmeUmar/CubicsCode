import type { MatchProblem } from '../../types';

const problem: MatchProblem = {
  id: '2x2-six-moves',
  number: 62,
  title: 'Six Moves, Proven',
  puzzle: '2x2',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Shortest path'],
  description:
    'This 2x2 was mixed with six turns, which are not shown. It can be solved in six moves and not in fewer: a computer has ruled out every shorter sequence. Find a way back. Any solution counts; six moves is the number to aim for.',
  start: {
    kind: 'state',
    stickers: 'RDDF DBRR BLBF UDLB FLFL RUUU',
  },
  goal: { kind: 'solved' },
  referenceSolution:
    "R B' R B2 R' B2",
  bestKnownMoves: 6,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'constructed',
      note: "Six seeded moves (seed 62: the first seed, counting from the problem's number, whose result needs exactly six moves), stored as the picture they make (scripts/starter-recipes.ts).",
      verifiedBy: 'validate: a cube that turning can reach, and not solved. test: equal to what the recipe builds',
    },
    goal: {
      source: 'computed',
      note: 'The solved cube.',
    },
    reference: {
      source: 'solver',
      note: "The 2x2's exact solver, which returns a shortest solution.",
      verifiedBy: "validate: it solves the start, and the 2x2's exact solver finds nothing shorter",
    },
  },
  hints: {
    nudge: 'Six moves is not many, but there is no scramble to read backwards. Look for a face that is nearly one colour already.',
    firstSteps:
      'The reference turns only two faces of the cube, the right one and the back one. Try to solve it without touching any other face.',
    explanation:
      'Six moves is the proven minimum for this position. The 2x2 is small enough for a computer to work out the shortest solution of any of its 3,674,160 positions.',
  },
};

export default problem;
