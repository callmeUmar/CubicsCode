import type { MatchProblem } from '../../types';

const problem: MatchProblem = {
  id: '6x6-three-moves-away',
  number: 76,
  title: 'Three Moves Away on the 6x6',
  puzzle: '6x6',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    'A 6x6 has six layers each way and no middle layer. This cube is three moves from solved: one move turned the right half of the cube, three layers together; one turned two inner layers together; and one turned a single inner layer. Solve it.',
  start: { kind: 'scramble', moves: "3Rw 2-3Uw' 2F" },
  goal: { kind: 'solved' },
  referenceSolution:
    "2F' 2-3Uw 3Rw'",
  bestKnownMoves: 3,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'memory',
      note: 'Three moves: half the cube, two inner layers together and one inner layer, chosen by hand as the definition of the problem (scripts/starter-recipes.ts).',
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
    nudge: 'A single layer, one step in from the front, was turned last.',
    firstSteps:
      "Turn that layer back: 2F'. Then find the band of two inner layers just under the top face, and turn it back as well.",
    explanation:
      '3Rw is the right face with the two layers behind it: on a 6x6, exactly half the cube. 2-3Uw is the second and third layers from the top, turned together.',
  },
};

export default problem;
