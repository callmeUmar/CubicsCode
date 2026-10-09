import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'three-faces',
  number: 13,
  title: 'Three Faces',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    'Three faces of a solved cube were turned, one after another: R U F (right, then top, then front, each clockwise). Undo them. These three faces all touch each other, so this time the order of your moves matters.',
  start: { kind: 'scramble', moves: 'R U F' },
  scrambleShown: 'plain',
  goal: { kind: 'solved' },
  referenceSolution: "F' U' R'",
  bestKnownMoves: 3,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'memory',
      note: 'Given in the Stage 2 plan as the problem definition.',
      verifiedBy: 'validate: the description shows this scramble, and the reference solution takes it to the goal',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'search',
      note: 'findShortestSolution with a depth cap of 6, run by scripts/find-references.ts.',
      verifiedBy: 'validate: reaches the goal. test: equals the search output (problems.test.ts)',
    },
  },
  hints: {
    nudge: 'Think of taking off shoes and socks: whatever was done last has to be undone first.',
    firstSteps:
      "The last turn made was F, so begin by undoing it with F'. Then keep working backwards through the sequence, undoing one turn at a time.",
    explanation:
      'Read R U F from right to left and reverse each turn. Undoing the turns in their original order would fail, because each turn moved pieces that the next turn then carried somewhere else.',
  },
};

export default problem;
