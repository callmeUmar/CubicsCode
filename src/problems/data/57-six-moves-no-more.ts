import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'six-moves-no-more',
  number: 57,
  title: 'Six Moves, No More',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Hard',
  difficultyNote:
    'Six moves would be Easy by the rule, but there is no slack at all: only a shortest solution counts, and it has to be found by thinking, not by trying.',
  tags: ['Shortest path'],
  description:
    'This cube is exactly six moves from solved, and six moves are all you get: a seventh ends the attempt. Undo does not give a move back, so plan the whole way before the first turn. Reset as often as you like.',
  start: { kind: 'scramble', moves: "D B D' F' U2 R" },
  goal: { kind: 'solved' },
  referenceSolution: "R' U2 F D B' D'",
  bestKnownMoves: 6,
  provenOptimal: true,
  // The limit is the proven optimum: there is no slack.
  constraints: { maxMoves: 6 },
  provenance: {
    start: {
      source: 'constructed',
      note: 'randomScramble of 6 moves with seed 1: the first seed, counting from 1, whose scramble cannot be undone in fewer moves than it has (scripts/hard-recipes.ts).',
      verifiedBy: 'validate: the reference takes it to solved. test: equal to what the recipe gives (problems.test.ts)',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'search',
      note: 'findShortestSolution with a depth cap of 6 (scripts/hard-recipes.ts).',
      verifiedBy: 'validate: reaches the goal, and the exhaustive search finds nothing shorter. test: equals the search output (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'Start by ruling things out. One of the six faces is not turned at all in the solution, and no face is turned twice in a row.',
    firstSteps:
      'The left face is the one that stays still. The first turn is of the right face, and it leaves six of the nine stickers on the front face green, where there were four. The turn after it makes that eight.',
    explanation:
      'The cube was scrambled with six moves, and no sequence of five or fewer undoes them. There is exactly one way home in six: the scramble played backwards.',
  },
};

export default problem;
