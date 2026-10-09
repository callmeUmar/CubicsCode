import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'play-it-backwards',
  number: 14,
  title: 'Play It Backwards',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    "This sequence was applied to a solved cube: F R' U2 L. Undo it. It contains a counterclockwise turn (R') and a half turn (U2), so take care over how each kind of turn is reversed.",
  start: { kind: 'scramble', moves: "F R' U2 L" },
  scrambleShown: 'plain',
  goal: { kind: 'solved' },
  referenceSolution: "L' U2 R F'",
  bestKnownMoves: 4,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'memory',
      note: 'Four turns of four different faces, chosen by hand so that nothing cancels.',
      verifiedBy:
        'validate: the description shows this scramble, the reference solution takes it to the goal, and the search finds no solution shorter than the scramble',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'search',
      note: 'findShortestSolution with a depth cap of 6, run by scripts/find-references.ts.',
      verifiedBy: 'validate: reaches the goal. test: equals the search output (problems.test.ts)',
    },
  },
  hints: {
    nudge: 'Go through the sequence from its last turn to its first, and decide for each turn what undoes it.',
    firstSteps:
      "To reverse a turn: a plain letter gains a prime mark, a letter with a prime mark loses it, and a half turn stays as it is. The last turn made was L, so your first move is L'.",
    explanation:
      "The sequence read backwards is L, U2, R', F. Reversing each of those turns gives L', U2, R, F'.",
  },
};

export default problem;
