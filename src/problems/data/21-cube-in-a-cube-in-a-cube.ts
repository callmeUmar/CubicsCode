import type { MatchProblem } from '../types';

const SEQUENCE = "U' L' U' F' R2 B' R F U B2 U B' L U' F U R F'";

const problem: MatchProblem = {
  id: 'cube-in-a-cube-in-a-cube',
  number: 21,
  title: 'Cube in a Cube in a Cube',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Hard',
  tags: ['Patterns'],
  description:
    "Start from a solved cube and nest three cubes inside each other. Around the corner where the top, front and right faces meet, each face shows three layers of colour: the single corner sticker, then the rest of a 2x2 block in the face's own colour, then an L of five stickers in a third colour.",
  start: { kind: 'scramble', moves: '' },
  // The goal is whatever the engine makes of the remembered sequence.
  goal: { kind: 'moves', moves: SEQUENCE },
  pattern: { check: 'cube-in-a-cube-in-a-cube' },
  // The cubejs solver's way to the same state takes 21 moves, so the sequence itself is the reference.
  referenceSolution: SEQUENCE,
  bestKnownMoves: 18,
  provenance: {
    start: { source: 'computed', note: 'The solved cube.' },
    goal: {
      source: 'memory',
      note: 'The remembered sequence for this pattern, applied to the solved cube. It matches the sequence in published pattern lists.',
      verifiedBy: 'validate: the goal passes the pattern check "cube-in-a-cube-in-a-cube"',
    },
    reference: {
      source: 'memory',
      note: "The same sequence that defines the goal. scripts/pattern-references.ts compared it with the cubejs solver's way to the same state (21 moves) and kept the shorter.",
      verifiedBy: "validate: reaches the goal. test: the solver's way is not shorter (problems.test.ts)",
    },
  },
  hints: {
    nudge:
      'Compare the goal with Cube in a Cube (problem 20). The 2x2 blocks are there again, with one difference: the corner piece at the tip of each block has been twisted where it sits.',
    firstSteps:
      "As in problem 20, the three edges next to each of two opposite corners stay solved, and the six corners and six edges between them all move. The first nine moves of the reference are U' L' U' F' R2 B' R F U.",
    explanation:
      'The two corner pieces at the tips are twisted in place, the three edges beside each stay solved, and every piece in the belt between them changes place. Doing the sequence three times returns the cube to solved.',
  },
};

export default problem;
