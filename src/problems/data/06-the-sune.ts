import { invert } from '../../engine';
import type { Problem } from '../types';

const SUNE = "R U R' U R U2 R'";

const problem: Problem = {
  id: 'the-sune',
  number: 6,
  title: 'The Sune',
  cubeSize: '3x3',
  difficulty: 'Medium',
  tags: ['Last layer', 'Corners'],
  description:
    'Everything is solved except the top layer. One of the best-known sequences in cubing, the Sune, fixes this position in seven moves using only the right and top faces.',
  start: invert(SUNE),
  goal: { kind: 'solved' },
  referenceSolution: SUNE,
  bestKnownMoves: 7,
  difficultyNote:
    'Seven moves would be Easy by the rule, but nothing in the position suggests them: this is a sequence to know or work out, like the other last-layer algorithms.',
  hints: {
    nudge:
      'Only R and U turns are needed. The right face goes up and comes back down twice, with the top turning in the same direction in between.',
    firstSteps: "It begins R U R' U. After that, the right face goes up one more time.",
    explanation:
      "R U R' U R U2 R'. The right face lifts a block out and puts it back twice; the U turns in between change which pieces it comes back to.",
  },
};

export default problem;
