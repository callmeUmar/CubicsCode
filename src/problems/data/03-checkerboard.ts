import type { Problem } from '../types';

const CHECKERBOARD = 'R2 L2 U2 D2 F2 B2';

const problem: Problem = {
  id: 'checkerboard',
  number: 3,
  title: 'Checkerboard',
  cubeSize: '3x3',
  difficulty: 'Easy',
  tags: ['Patterns'],
  description:
    'Start from a solved cube and make the classic checkerboard: every face alternates between its own colour and the colour of the opposite face.',
  start: '',
  goal: { kind: 'moves', moves: CHECKERBOARD },
  referenceSolution: CHECKERBOARD,
  bestKnownMoves: 6,
  provenOptimal: true,
  hints: {
    nudge: 'Every move in this pattern is a half turn, and every face gets turned.',
    firstSteps: 'Begin with a pair of opposite faces: R2 L2. Then treat the other two pairs the same way.',
    explanation: 'Half-turn each of the six faces once, one opposite pair at a time: right and left, up and down, front and back.',
  },
};

export default problem;
