import type { MatchProblem } from '../types';

const SEQUENCE = "U F B' L2 U2 L2 F' B U2 L2 U";

const problem: MatchProblem = {
  id: 'cross-on-every-face',
  number: 19,
  title: 'Cross on Every Face',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  tags: ['Patterns'],
  description:
    "Start from a solved cube and put a plus sign on every face: the centre and the four edge stickers keep the face's colour, while all four corner stickers change. Every edge (a piece with two stickers) ends up exactly where it started; only the eight corners move.",
  start: { kind: 'scramble', moves: '' },
  // The goal is whatever the engine makes of the remembered sequence.
  goal: { kind: 'moves', moves: SEQUENCE },
  pattern: { check: 'cross-on-every-face' },
  // The cubejs solver's way to the same state takes 18 moves, so the sequence itself is the reference.
  referenceSolution: SEQUENCE,
  bestKnownMoves: 11,
  provenance: {
    start: { source: 'computed', note: 'The solved cube.' },
    goal: {
      source: 'memory',
      note: 'The remembered sequence for this pattern, applied to the solved cube. It matches the sequence in published pattern lists.',
      verifiedBy: 'validate: the goal passes the pattern check "cross-on-every-face"',
    },
    reference: {
      source: 'memory',
      note: "The same sequence that defines the goal. scripts/pattern-references.ts compared it with the cubejs solver's way to the same state (18 moves) and kept the shorter.",
      verifiedBy: "validate: reaches the goal. test: the solver's way is not shorter (problems.test.ts)",
    },
  },
  hints: {
    nudge:
      'Nothing happens to the edges in the end, so whatever a turn does to them has to be put right again by a later turn. Only the corners are allowed to finish somewhere new.',
    firstSteps:
      "The sequence is built like a sandwich. It opens with U, then F B' as a set-up. The middle does the work with half turns of the left and top faces, L2 U2 L2, and then F' B takes the set-up back.",
    explanation:
      "After the sandwich, U2 L2 U finishes the job. The eight corners have traded places, so no corner sticker shows its own face's colour, while all twelve edges are back home. Doing the sequence twice returns the cube to solved.",
  },
};

export default problem;
