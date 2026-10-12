import type { MatchProblem } from '../../types';

const problem: MatchProblem = {
  id: '7x7-three-moves-away',
  number: 80,
  title: 'Three Moves Away on the 7x7',
  puzzle: '7x7',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    'A 7x7 has seven layers each way. This cube is three moves from solved: one move turned the right face with the two layers behind it, one turned the middle layer that lies between top and bottom, and one turned two inner layers near the front together. Solve it.',
  start: { kind: 'scramble', moves: "3Rw 4U' 2-3Fw" },
  goal: { kind: 'solved' },
  referenceSolution:
    "2-3Fw' 4U 3Rw'",
  bestKnownMoves: 3,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'memory',
      note: 'Three moves: three layers together, the middle layer and two inner layers together, chosen by hand as the definition of the problem (scripts/starter-recipes.ts).',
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
    nudge: 'The move made last turned a band of two inner layers, one step in from the front.',
    firstSteps:
      "Turn that band back: 2-3Fw'. Next is the middle layer, the fourth from the top, which is written 4U.",
    explanation:
      '2-3Fw is the second and third layers from the front, turned together. 4U is the fourth layer from the top, the middle one. 3Rw is the right face with the two layers behind it.',
  },
};

export default problem;
