import type { MatchProblem } from '../types';

const SEQUENCE = "L U B' U' R L' B R' F B' D R D' F'";

const problem: MatchProblem = {
  id: 'anaconda',
  number: 24,
  title: 'Anaconda',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  tags: ['Patterns'],
  description:
    "Start from a solved cube and wrap a snake around it. On every face the centre and two edge stickers keep the face's colour, bent into an L, while the other six stickers all take one other colour. The six L shapes join up into one closed loop, the anaconda, which crosses all six faces.",
  start: { kind: 'scramble', moves: '' },
  // The goal is whatever the engine makes of the remembered sequence.
  goal: { kind: 'moves', moves: SEQUENCE },
  pattern: {
    visualOnly:
      "No check was written for this pattern before its sequence was run. Look for: on every face the centre and two edge stickers keep the face's colour in an L, the other six stickers share one other colour, and the six L shapes join into one loop around the cube.",
  },
  // The cubejs solver's way to the same state takes 22 moves, so the sequence itself is the reference.
  referenceSolution: SEQUENCE,
  bestKnownMoves: 14,
  provenance: {
    start: { source: 'computed', note: 'The solved cube.' },
    goal: {
      source: 'memory',
      note: 'The remembered sequence for this pattern, applied to the solved cube. It matches the sequence in published pattern lists.',
      verifiedBy: 'Not checked by validate: visual check by the owner in review mode. test: it equals Six Spots except along a ring of six solved edges (problems.test.ts)',
    },
    reference: {
      source: 'memory',
      note: "The same sequence that defines the goal. scripts/pattern-references.ts compared it with the cubejs solver's way to the same state (22 moves) and kept the shorter.",
      verifiedBy: "validate: reaches the goal. test: the solver's way is not shorter (problems.test.ts)",
    },
  },
  hints: {
    nudge:
      'Compare the goal with Six Spots (problem 17). Every sticker that is not part of the snake is exactly where Six Spots puts it.',
    firstSteps:
      "So the task is Six Spots with six edges left at home: the edges the snake runs along. The first seven moves of the reference are L U B' U' R L' B.",
    explanation:
      'All eight corners and six of the edges end up where Six Spots would put them. The other six edges, which form a ring around the cube, come back to where they started. Doing the sequence three times returns the cube to solved.',
  },
};

export default problem;
