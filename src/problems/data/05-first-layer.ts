import { layerMask } from '../../engine';
import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'first-layer',
  number: 5,
  title: 'First Layer',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  tags: ['Decompose'],
  description:
    'Solve the whole white layer on the bottom: the white face, plus the bottom row of every side face matching its centre. The white face is underneath, so drag the cube to look at it. The two layers above can be left in any state.',
  // A 10-move scramble: randomScramble(10, 5), relabelled through z2 so the layer is on the bottom.
  start: { kind: 'scramble', moves: "R' L2 D2 R2 B R' U F B R'" },
  goal: { kind: 'solved' },
  mask: layerMask('D'),
  // Shortest for the search in scripts/find-references.ts; too long for validation to re-prove.
  referenceSolution: "D' L U' L' F' D2 L F R",
  bestKnownMoves: 9,
  provenance: {
    start: {
      source: 'constructed',
      note: 'scripts/find-references.ts: randomScramble(10, seed 5), relabelled through z2 (U<->D, R<->L) to move the layer from the top to the bottom.',
      verifiedBy: 'test: equals the relabelled seeded scramble (problems.test.ts)',
    },
    goal: { source: 'computed', note: 'The solved cube; layerMask("D") keeps the bottom layer and the six centres.' },
    reference: {
      source: 'constructed',
      note: 'scripts/find-references.ts: its distance-table search on the top-layer version of the same seeded scramble, relabelled through z2. Shortest for that search; at 9 moves it is beyond what validation can re-prove.',
      verifiedBy: 'validate: reaches the goal',
    },
  },
  hints: {
    nudge:
      'Work in two stages if you like: first the white cross, then the four white corners. Any solution counts. The reference is a computer-found shortest solution, so do not expect to match its move count.',
    firstSteps:
      "The reference begins D' L U' L' F'. After these five moves no piece is finished yet. They line the white pieces up so that a few single turns can bring them home together.",
    explanation:
      'The first five moves are set-up. Then D2 puts the back edge in place, L adds the left edge together with the back-left corner, F adds the front edge with the front-left corner, and R brings in the right edge with both right corners.',
  },
};

export default problem;
