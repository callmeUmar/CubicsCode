import type { MatchProblem } from '../types';

const SEQUENCE = "F2 B2 U D' R2 L2 U D'";

const problem: MatchProblem = {
  id: 'four-spots',
  number: 18,
  title: 'Four Spots',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Patterns'],
  description:
    'Start from a solved cube and make four spots. On the four side faces, the centre ends up surrounded by eight stickers in the colour of the opposite face. The top and bottom faces stay solved.',
  start: { kind: 'scramble', moves: '' },
  // The goal is whatever the engine makes of the remembered sequence.
  goal: { kind: 'moves', moves: SEQUENCE },
  pattern: { check: 'four-spots' },
  // The cubejs solver's way to the same state takes 16 moves, so the sequence itself is the reference.
  referenceSolution: SEQUENCE,
  bestKnownMoves: 8,
  provenance: {
    start: { source: 'computed', note: 'The solved cube.' },
    goal: {
      source: 'memory',
      note: 'The remembered sequence for this pattern, applied to the solved cube. It matches the sequence in published pattern lists.',
      verifiedBy: 'validate: the goal passes the pattern check "four-spots"',
    },
    reference: {
      source: 'memory',
      note: "The same sequence that defines the goal. scripts/pattern-references.ts compared it with the cubejs solver's way to the same state (16 moves) and kept the shorter.",
      verifiedBy: "validate: reaches the goal. test: the solver's way is not shorter (problems.test.ts)",
    },
  },
  hints: {
    nudge:
      'The top and bottom end up untouched, and each side face trades its outer stickers with the face opposite it. Half turns are what carry pieces to the opposite side.',
    firstSteps:
      "The sequence is two rounds of the same idea. A round is a half turn of two opposite faces, followed by U D', which turns the top and bottom layers the same way as seen from above. The first round uses the front and back faces: F2 B2 U D'.",
    explanation:
      "The second round does the same with the right and left faces: R2 L2 U D'. After both rounds every side face has its outer stickers from the face opposite, and the top and bottom are whole again. Doing the sequence twice returns the cube to solved.",
  },
};

export default problem;
