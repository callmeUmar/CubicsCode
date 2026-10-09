import type { MatchProblem } from '../types';

const SEQUENCE = "F L F U' R U F2 L2 U' L' B D' B' L2 U";

const problem: MatchProblem = {
  id: 'cube-in-a-cube',
  number: 20,
  title: 'Cube in a Cube',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Hard',
  tags: ['Patterns'],
  description:
    'Start from a solved cube and make a small cube appear inside the big one. Around the corner where the top, front and right faces meet, each face keeps a 2x2 block in its own colour, framed by an L of five stickers in another colour. The corner diagonally opposite shows the same picture.',
  start: { kind: 'scramble', moves: '' },
  // The goal is whatever the engine makes of the remembered sequence.
  goal: { kind: 'moves', moves: SEQUENCE },
  pattern: { check: 'cube-in-a-cube' },
  // The cubejs solver's way to the same state takes 22 moves, so the sequence itself is the reference.
  referenceSolution: SEQUENCE,
  bestKnownMoves: 15,
  provenance: {
    start: { source: 'computed', note: 'The solved cube.' },
    goal: {
      source: 'memory',
      note: 'The remembered sequence for this pattern, applied to the solved cube. It matches the sequence in published pattern lists.',
      verifiedBy: 'validate: the goal passes the pattern check "cube-in-a-cube"',
    },
    reference: {
      source: 'memory',
      note: "The same sequence that defines the goal. scripts/pattern-references.ts compared it with the cubejs solver's way to the same state (22 moves) and kept the shorter.",
      verifiedBy: "validate: reaches the goal. test: the solver's way is not shorter (problems.test.ts)",
    },
  },
  hints: {
    nudge:
      'Look at what does not change: the 2x2 blocks. They are made of pieces that stay solved, at two opposite corners of the cube. Every turn that disturbs them has to be put right again later.',
    firstSteps:
      "Each of those two corners keeps its corner piece and the three edges next to it. The other six corners and six edges form a belt between them, and every piece of the belt moves. The first eight moves of the reference are F L F U' R U F2 L2.",
    explanation:
      'The sequence carries the belt pieces round while the two corner blocks are taken apart and put back together. Doing it three times in a row returns the cube to solved, so the belt pieces travel in cycles of three.',
  },
};

export default problem;
