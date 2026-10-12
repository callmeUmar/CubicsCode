import type { MatchProblem } from '../../types';

const problem: MatchProblem = {
  id: '4x4-wide-and-inner-layers',
  number: 66,
  title: 'Wide and Inner Layers',
  puzzle: '4x4',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    'A 4x4 has four layers each way, so there is more to turn than faces. This cube is three moves from solved: one move turned the right face together with the layer behind it, one was a half turn of the top face, and one turned a single inner layer. Solve it. You can drag any piece to turn the layer it is in, or type the moves.',
  start: { kind: 'scramble', moves: "Rw U2 2F'" },
  goal: { kind: 'solved' },
  referenceSolution:
    "2F U2 Rw'",
  bestKnownMoves: 3,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'memory',
      note: 'Three moves: a wide turn, a half turn and an inner layer, chosen by hand as the definition of the problem (scripts/starter-recipes.ts).',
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
    nudge: 'Look for the one layer that is out of line with its neighbours. It was turned last.',
    firstSteps:
      'The second layer from the front was turned last. In notation that layer is 2F. Turn it back clockwise, then look at the top face.',
    explanation:
      '2F is the second layer from the front, alone. Rw is the right face and the layer behind it, turned as one. Each move is undone by its opposite, in the opposite order.',
  },
};

export default problem;
