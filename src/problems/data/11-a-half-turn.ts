import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'a-half-turn',
  number: 11,
  title: 'A Half Turn',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    'One face of a solved cube was given a half turn: turned twice in the same direction, so it ends up halfway round. A half turn is written with a 2, so F2 means the front face turned halfway round. Put the cube back.',
  start: { kind: 'scramble', moves: 'F2' },
  goal: { kind: 'solved' },
  referenceSolution: 'F2',
  bestKnownMoves: 1,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'memory',
      note: 'A single half turn, chosen by hand as the problem definition.',
      verifiedBy: 'validate: the reference solution takes this start to the goal',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'search',
      note: 'findShortestSolution with a depth cap of 6, run by scripts/find-references.ts.',
      verifiedBy: 'validate: reaches the goal. test: equals the search output (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'Find the one face whose nine stickers still all match. Every sticker that looks wrong sits in the ring of pieces around that face.',
    firstSteps:
      'A half turn has no direction: halfway round clockwise and halfway round counterclockwise end in the same place. So the move that undoes a half turn is the same half turn again.',
    explanation: 'Two half turns of the same face add up to a full turn, which changes nothing.',
  },
};

export default problem;
