import type { MatchProblem } from '../types';

const CHECKERBOARD = 'R2 L2 U2 D2 F2 B2';

const problem: MatchProblem = {
  id: 'checkerboard',
  number: 3,
  title: 'Checkerboard',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Patterns'],
  description:
    'Start from a solved cube and make the classic checkerboard: every face alternates between its own colour and the colour of the opposite face.',
  start: { kind: 'scramble', moves: '' },
  goal: { kind: 'moves', moves: CHECKERBOARD },
  pattern: { check: 'checkerboard' },
  referenceSolution: CHECKERBOARD,
  bestKnownMoves: 6,
  provenOptimal: true,
  provenance: {
    start: { source: 'computed', note: 'The solved cube.' },
    goal: {
      source: 'memory',
      note: 'The well-known six half turns, applied to the solved cube.',
      verifiedBy: 'validate: the goal passes the pattern check "checkerboard"',
    },
    reference: {
      source: 'memory',
      note: 'The same six half turns that define the goal.',
      verifiedBy: 'validate: reaches the goal, and the exhaustive search finds nothing shorter',
    },
  },
  hints: {
    nudge: 'Every move in this pattern is a half turn, and every face gets turned.',
    firstSteps: 'Begin with a pair of opposite faces: R2 L2. Then treat the other two pairs the same way.',
    explanation: 'Half-turn each of the six faces once, one opposite pair at a time: right and left, up and down, front and back.',
  },
};

export default problem;
