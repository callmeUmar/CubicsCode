import type { MatchProblem } from '../types';

const SEQUENCE = "U D' R L' F B' U D'";

const problem: MatchProblem = {
  id: 'six-spots',
  number: 17,
  title: 'Six Spots',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Patterns'],
  description:
    'Start from a solved cube and give every face a spot: all eight outer stickers of a face in one colour, with the centre standing out in another. The centres never move, so it is everything around them that has to travel.',
  start: { kind: 'scramble', moves: '' },
  // The goal is whatever the engine makes of the remembered sequence.
  goal: { kind: 'moves', moves: SEQUENCE },
  pattern: { check: 'six-spots' },
  // The cubejs solver's way to the same state takes 16 moves, so the sequence itself is the reference.
  referenceSolution: SEQUENCE,
  bestKnownMoves: 8,
  provenance: {
    start: { source: 'computed', note: 'The solved cube.' },
    goal: {
      source: 'memory',
      note: 'The remembered sequence for this pattern, applied to the solved cube. It matches the sequence in published pattern lists.',
      verifiedBy: 'validate: the goal passes the pattern check "six-spots"',
    },
    reference: {
      source: 'memory',
      note: "The same sequence that defines the goal. scripts/pattern-references.ts compared it with the cubejs solver's way to the same state (16 moves) and kept the shorter.",
      verifiedBy: "validate: reaches the goal. test: the solver's way is not shorter (problems.test.ts)",
    },
  },
  hints: {
    nudge:
      'The six centres stay where they are. Picture the rest of the cube, every corner and edge together, as one shell that has been turned around the centres.',
    firstSteps:
      "Turn a pair of opposite faces together, one clockwise and one counterclockwise: U D'. Seen from above, both layers turn the same way, so it is the middle layer between them that has slipped against the rest. Do the same with the other two pairs of opposite faces.",
    explanation:
      "Each pair (U D', then R L', then F B') slips one middle layer a quarter turn against the rest, and a last U D' lines everything up. The corners and edges end up as one solid shell, turned around the six fixed centres. Doing the whole sequence three times brings the cube back to solved.",
  },
};

export default problem;
