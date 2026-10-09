import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'opposite-faces',
  number: 12,
  title: 'Opposite Faces',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    "Two faces of a solved cube were turned: R L' (the right face clockwise, then the left face counterclockwise). Undo both. The right and left faces are opposite each other and share no pieces, so think about whether the order of your two moves matters.",
  start: { kind: 'scramble', moves: "R L'" },
  scrambleShown: 'plain',
  goal: { kind: 'solved' },
  referenceSolution: "R' L",
  bestKnownMoves: 2,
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
    nudge:
      'Each of the two turned faces can be put back without disturbing the other. Work out which way each one was turned.',
    firstSteps:
      "A clockwise turn is undone by a counterclockwise turn of the same face, and the other way round. So R is undone by R', and L' is undone by L.",
    explanation:
      "The same two moves in the other order, L R', work just as well. Opposite faces share no pieces, so their turns do not interfere and can be made in either order.",
  },
};

export default problem;
