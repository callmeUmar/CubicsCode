import { crossMask } from '../../engine';
import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'white-cross',
  number: 4,
  title: 'White Cross',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Decompose'],
  description:
    'Build the white cross on the bottom: the four white edges (the pieces with two stickers) around the white centre, each one also matching the centre of the side face it touches. The white face is underneath, so drag the cube to look at it. Nothing else matters here. Grey stickers in the goal picture can end up any colour.',
  // An 8-move scramble: randomScramble(8, 3), relabelled through z2 so the cross is on the bottom.
  start: { kind: 'scramble', moves: "R F R2 F L2 R2 U' B" },
  goal: { kind: 'solved' },
  mask: crossMask('D'),
  // Shortest possible, found by findShortestSolution (scripts/find-references.ts).
  referenceSolution: "U B' L2 F2 R'",
  bestKnownMoves: 5,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'constructed',
      note: 'scripts/find-references.ts: randomScramble(8, seed 3), relabelled through z2 (U<->D, R<->L) to move the cross from the top layer to the bottom.',
      verifiedBy: 'test: equals the relabelled seeded scramble (problems.test.ts)',
    },
    goal: { source: 'computed', note: 'The solved cube; crossMask("D") keeps the white cross and the six centres.' },
    reference: {
      source: 'search',
      note: 'findShortestSolution with a depth cap of 6, run by scripts/find-references.ts.',
      verifiedBy: 'validate: reaches the goal, and the exhaustive search finds nothing shorter',
    },
  },
  hints: {
    nudge:
      'Find the four white edges first. Two of them are in the top layer with white facing up: once such an edge sits directly above its matching centre, a half turn of that side drops it straight into the cross.',
    firstSteps:
      "Start with U B'. The U turn slides the two top edges over the green and red centres, and B' turns the first white edge down into the bottom.",
    explanation:
      "U lines up the two top edges over their centres. B' turns the back-right edge down into place. L2 and F2 each drop a top edge straight down, and along the way they carry the last white edge round to the front-right, where R' turns it down into the cross.",
  },
};

export default problem;
