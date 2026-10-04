import { layerMask } from '../../engine';
import type { Problem } from '../types';

const problem: Problem = {
  id: 'first-layer',
  number: 5,
  title: 'First Layer',
  cubeSize: '3x3',
  difficulty: 'Medium',
  tags: ['First layer', 'Edges', 'Corners'],
  description:
    'Solve the whole white layer on top: the white face, plus the top row of every side face matching its centre. The two layers below can be left in any state.',
  // A 10-move scramble: randomScramble(10, 5).
  start: "L' R2 U2 L2 B L' D F B L'",
  goal: { kind: 'solved' },
  mask: layerMask('U'),
  // Shortest possible, found by scripts/find-references.ts.
  referenceSolution: "U' R D' R' F' U2 R F L",
  bestKnownMoves: 9,
  hints: {
    nudge:
      'Work in two stages if you like: first the white cross, then the four white corners. Any solution counts. The reference is a computer-found shortest solution, so do not expect to match its move count.',
    firstSteps:
      "The reference begins U' R D' R' F'. These five moves do not finish any piece. They line the white pieces up so that a few single turns can bring them home together.",
    explanation:
      "The first five moves are set-up. Then U2 puts the back edge in place, R adds the right edge together with the back-right corner, F adds the front edge with the front-right corner, and L brings in the left edge with both left corners.",
  },
};

export default problem;
