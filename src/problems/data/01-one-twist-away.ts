import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'one-twist-away',
  number: 1,
  title: 'One Twist Away',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    'A solved cube had exactly one face turned. Turn it back. This is a good place to get used to the controls and to how move letters work.',
  start: { kind: 'scramble', moves: 'R' },
  goal: { kind: 'solved' },
  referenceSolution: "R'",
  bestKnownMoves: 1,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'memory',
      note: 'A single turn, chosen by hand as the problem definition.',
      verifiedBy: 'validate: the reference solution takes this start to the goal',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'memory',
      note: 'The inverse of the one turn, typed by hand.',
      verifiedBy: 'validate: reaches the goal, and the exhaustive search finds nothing shorter',
    },
  },
  hints: {
    nudge: 'Only one face is out of place. Work out which one, and which way it was turned.',
    firstSteps: 'The right face (R) was turned clockwise. You need the same face, turned the other way.',
    explanation: "R' is the right face turned counterclockwise, which exactly undoes R.",
  },
};

export default problem;
