import type { MatchProblem } from '../../types';

const problem: MatchProblem = {
  id: '2x2-three-turns-away',
  number: 61,
  title: 'Three Turns Away',
  puzzle: '2x2',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    'A 2x2 cube has only corners: eight pieces with three stickers each. This one is three turns away from solved. Solve it: make every face one colour. It does not matter which way round the cube ends up, and turning the whole cube costs nothing.',
  start: { kind: 'scramble', moves: "R U' F" },
  goal: { kind: 'solved' },
  referenceSolution:
    "F' U R'",
  bestKnownMoves: 3,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'memory',
      note: 'Three turns, chosen by hand as the definition of the problem (scripts/starter-recipes.ts).',
      verifiedBy: 'validate: a cube that turning can reach, and not solved. test: equal to what the recipe builds',
    },
    goal: {
      source: 'computed',
      note: 'The solved cube.',
    },
    reference: {
      source: 'constructed',
      note: 'Those moves taken back, last one first (scripts/starter-recipes.ts).',
      verifiedBy: "validate: it solves the start, and the 2x2's exact solver finds nothing shorter",
    },
  },
  hints: {
    nudge: 'Three turns were made. The one made last is the first to take back.',
    firstSteps:
      "The front face was turned last, a quarter turn clockwise. Turn it back the other way, which is written F', and then look at the top face.",
    explanation:
      "Each turn is undone by the opposite turn, in the opposite order: F' undoes F, U undoes U', and R' undoes R.",
  },
};

export default problem;
