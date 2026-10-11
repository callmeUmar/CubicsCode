import type { MatchProblem } from '../../types';

const problem: MatchProblem = {
  id: '5x5-three-moves-away',
  number: 71,
  title: 'Three Moves Away on the 5x5',
  puzzle: '5x5',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    'A 5x5 has a middle layer in every direction. This cube is three moves from solved: one move turned the right face together with the layer behind it, one turned the middle layer that lies between top and bottom, and one turned a single inner layer near the front. Solve it.',
  start: { kind: 'scramble', moves: "Rw 3U 2F'" },
  goal: { kind: 'solved' },
  referenceSolution:
    "2F 3U' Rw'",
  bestKnownMoves: 3,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'memory',
      note: 'Three moves: a wide turn, the middle layer and an inner layer, chosen by hand as the definition of the problem (scripts/starter-recipes.ts).',
      verifiedBy: 'validate: a cube that turning can reach, and not solved. test: equal to what the recipe builds',
    },
    goal: {
      source: 'computed',
      note: 'The solved cube.',
    },
    reference: {
      source: 'constructed',
      note: 'Those moves taken back, last one first (scripts/starter-recipes.ts).',
      verifiedBy: 'validate: it solves the start, and trying every sequence of two moves finds none that does',
    },
  },
  hints: {
    nudge: 'Find the layer that was turned last: a single layer, one step in from the front.',
    firstSteps:
      'That layer is 2F, the second layer from the front. Turn it back clockwise. Next comes the middle layer, which is written 3U: the third layer from the top.',
    explanation:
      '3U is the third layer from the top, which on a 5x5 is the middle one. The middle pieces of the four side faces go round with it. However the cube is then held, it counts as solved when every face is one colour.',
  },
};

export default problem;
