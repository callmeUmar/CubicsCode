import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'fewer-than-it-took',
  number: 16,
  title: 'Fewer Than It Took',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up', 'Shortest path'],
  description:
    "This six-move sequence was applied to a solved cube: B U D U D' L. Undo it in at most three moves. A fourth move ends the attempt, so work out the short way back before you start turning.",
  start: { kind: 'scramble', moves: "B U D U D' L" },
  scrambleShown: 'shortcut',
  goal: { kind: 'solved' },
  referenceSolution: "L' U2 B'",
  bestKnownMoves: 3,
  provenOptimal: true,
  // The limit is the proven optimum, not the length of the scramble: there is no slack.
  constraints: { maxMoves: 3 },
  provenance: {
    start: {
      source: 'memory',
      note: 'Chosen by hand: four turns of the top and bottom faces that shrink to a single half turn.',
      verifiedBy:
        'validate: the description shows this scramble, the reference solution takes it to the goal, and the reference is shorter than the scramble. test: the scramble is at least 2 moves longer than the proven optimum, which is the move limit (problems.test.ts)',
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
      'Four of the six turns are on the top and bottom faces, which share no pieces. Sort those four turns by face and see what each face ends up doing.',
    firstSteps:
      "Because top and bottom turns do not interfere, U D U D' can be reordered as U U D D'. The two D turns cancel, and the two U turns add up to a half turn. So the whole sequence does the same as B U2 L.",
    explanation:
      "The sequence shrinks to B U2 L. Undoing that takes three moves: L' first, then U2 (a half turn undoes itself), then B'.",
  },
};

export default problem;
