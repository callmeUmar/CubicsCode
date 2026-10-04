import type { Problem } from '../types';

const problem: Problem = {
  id: 'one-twist-away',
  number: 1,
  title: 'One Twist Away',
  cubeSize: '3x3',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    'A solved cube had exactly one face turned. Turn it back. This is a good place to get used to the controls and to how move letters work.',
  start: 'R',
  goal: { kind: 'solved' },
  referenceSolution: "R'",
  bestKnownMoves: 1,
  provenOptimal: true,
  hints: {
    nudge: 'Only one face is out of place. Work out which one, and which way it was turned.',
    firstSteps: 'The right face (R) was turned clockwise. You need the same face, turned the other way.',
    explanation: "R' is the right face turned counterclockwise, which exactly undoes R.",
  },
};

export default problem;
