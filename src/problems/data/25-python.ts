import type { MatchProblem } from '../types';

const SEQUENCE = "F2 R' B' U R' L F' L F' B D' R B L2";

const problem: MatchProblem = {
  id: 'python',
  number: 25,
  title: 'Python',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  tags: ['Patterns'],
  description:
    "Start from a solved cube and wrap a second kind of snake around it. The snake is a closed loop of stickers that keep their own face's colour: it runs straight across the top and the bottom, and bends through an L on each of the four sides. Every other sticker of a face takes one single other colour.",
  start: { kind: 'scramble', moves: '' },
  // The goal is whatever the engine makes of the remembered sequence.
  goal: { kind: 'moves', moves: SEQUENCE },
  pattern: {
    visualOnly:
      "No check was written for this pattern before its sequence was run. Look for: a loop of stickers in their own face's colour that runs straight across the top and the bottom and bends through an L on each of the four sides; every other sticker of a face shares one other colour.",
  },
  // The cubejs solver's way to the same state takes 20 moves, so the sequence itself is the reference.
  referenceSolution: SEQUENCE,
  bestKnownMoves: 14,
  provenance: {
    start: { source: 'computed', note: 'The solved cube.' },
    goal: {
      source: 'memory',
      note: 'The remembered sequence for this pattern, applied to the solved cube. It matches the sequence in published pattern lists.',
      verifiedBy: 'Not checked by validate: visual check by the owner in review mode. test: the facts in the description and hints hold (problems.test.ts)',
    },
    reference: {
      source: 'memory',
      note: "The same sequence that defines the goal. scripts/pattern-references.ts compared it with the cubejs solver's way to the same state (20 moves) and kept the shorter.",
      verifiedBy: "validate: reaches the goal. test: the solver's way is not shorter (problems.test.ts)",
    },
  },
  hints: {
    nudge:
      'Away from the snake, the faces have swapped colours in pairs: top with bottom, front with right, and left with back. The snake itself is made of six edges that end up exactly where they started.',
    firstSteps:
      "Six edges stay home and everything else has to move, so no face may be left alone. The first seven moves of the reference are F2 R' B' U R' L F'.",
    explanation:
      'Six edges forming a ring around the cube come back to where they started. Everything else moves together as one piece and ends up half a turn away, which is why the faces trade colours in pairs. Doing the sequence twice returns the cube to solved.',
  },
};

export default problem;
