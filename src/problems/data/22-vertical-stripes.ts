import type { MatchProblem } from '../types';

const SEQUENCE = "F U F R L2 B D' R D2 L D' B R2 L F U F";

const problem: MatchProblem = {
  id: 'vertical-stripes',
  number: 22,
  title: 'Vertical Stripes',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Hard',
  tags: ['Patterns'],
  description:
    'Start from a solved cube and paint vertical stripes on its four sides. Every side face shows three columns: its own colour in the middle and other colours on the left and right. The top and bottom faces stay solved.',
  start: { kind: 'scramble', moves: '' },
  // The goal is whatever the engine makes of the remembered sequence.
  goal: { kind: 'moves', moves: SEQUENCE },
  pattern: { check: 'vertical-stripes' },
  // The cubejs solver's way to the same state takes 22 moves, so the sequence itself is the reference.
  referenceSolution: SEQUENCE,
  bestKnownMoves: 17,
  provenance: {
    start: { source: 'computed', note: 'The solved cube.' },
    goal: {
      source: 'memory',
      note: 'The remembered sequence for this pattern, applied to the solved cube. It matches the sequence in published pattern lists.',
      verifiedBy: 'validate: the goal passes the pattern check "vertical-stripes"',
    },
    reference: {
      source: 'memory',
      note: "The same sequence that defines the goal. scripts/pattern-references.ts compared it with the cubejs solver's way to the same state (22 moves) and kept the shorter.",
      verifiedBy: "validate: reaches the goal. test: the solver's way is not shorter (problems.test.ts)",
    },
  },
  hints: {
    nudge:
      "The top and bottom end up whole, and so does the middle column of every side. What moves are the four upright columns of three pieces that stand at the cube's vertical edges.",
    firstSteps:
      "Those four columns move as units: each one finishes in another column's place with its three pieces still stacked in order. The first nine moves of the reference are F U F R L2 B D' R D2.",
    explanation:
      'The column at the front left trades places with the one at the back left, and the front right trades with the back right. Everything else returns to where it started. Doing the sequence twice returns the cube to solved.',
  },
};

export default problem;
