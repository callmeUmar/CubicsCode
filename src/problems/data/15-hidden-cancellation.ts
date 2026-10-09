import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'hidden-cancellation',
  number: 15,
  title: 'Hidden Cancellation',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    "This five-move sequence was applied to a solved cube: R U D U' F. It can be undone in fewer than five moves, because two of its turns cancel each other out. Find the short way back.",
  start: { kind: 'scramble', moves: "R U D U' F" },
  scrambleShown: 'shortcut',
  goal: { kind: 'solved' },
  referenceSolution: "F' D' R'",
  bestKnownMoves: 3,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'memory',
      note: "Chosen by hand: U and U' with only the opposite face, D, between them.",
      verifiedBy:
        'validate: the description shows this scramble, the reference solution takes it to the goal, and the reference is shorter than the scramble',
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
      'Two of the five turns are the same face turned in opposite directions. Look at what sits between them.',
    firstSteps:
      "U and U' are separated only by D. The top and bottom faces share no pieces, so D does not get in the way: U D U' does exactly what D alone does. Write the sequence out again without that pair, then undo what is left.",
    explanation:
      "With U and U' cancelled, the sequence is just R D F. Read backwards with each turn reversed, that is F' D' R'.",
  },
};

export default problem;
