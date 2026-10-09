import type { MatchProblem } from '../types';

const SEQUENCE = "L R F B U' D' L' R'";

const problem: MatchProblem = {
  id: 'tetris',
  number: 23,
  title: 'Tetris',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Patterns'],
  description:
    'Start from a solved cube and fill every face with two interlocking Tetris pieces. Each face keeps only its centre. Its eight outer stickers are split four and four between two other colours, and each group of four makes an L-shaped piece.',
  start: { kind: 'scramble', moves: '' },
  // The goal is whatever the engine makes of the remembered sequence.
  goal: { kind: 'moves', moves: SEQUENCE },
  pattern: {
    visualOnly:
      'No check was written for this pattern before its sequence was run, because its exact picture was not known in advance. Look for: on every face the centre keeps its colour and the eight outer stickers are split four and four between the two colours of one pair of opposite faces, each four in the shape of an L.',
  },
  // The cubejs solver's way to the same state takes 16 moves, so the sequence itself is the reference.
  referenceSolution: SEQUENCE,
  bestKnownMoves: 8,
  provenance: {
    start: { source: 'computed', note: 'The solved cube.' },
    goal: {
      source: 'memory',
      note: 'The remembered sequence for this pattern, applied to the solved cube. It matches the sequence in published pattern lists.',
      verifiedBy: 'Not checked by validate: visual check by the owner in review mode. test: the facts in the description hold (problems.test.ts)',
    },
    reference: {
      source: 'memory',
      note: "The same sequence that defines the goal. scripts/pattern-references.ts compared it with the cubejs solver's way to the same state (16 moves) and kept the shorter.",
      verifiedBy: "validate: reaches the goal. test: the solver's way is not shorter (problems.test.ts)",
    },
  },
  hints: {
    nudge:
      'No face keeps any of its own colour except the centre, and the two colours a face ends up with always belong to a pair of opposite faces. Turning opposite faces together is all the sequence does.',
    firstSteps:
      "The sequence turns the three pairs of opposite faces one after another: L R, then F B, then U' D'. One more pair of turns finishes it.",
    explanation:
      "The last two turns take back the first two: L' R' undoes L R. So the whole sequence is F B U' D' carried out between a set-up and its undoing.",
  },
};

export default problem;
