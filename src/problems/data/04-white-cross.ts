import { crossMask } from '../../engine';
import type { Problem } from '../types';

const problem: Problem = {
  id: 'white-cross',
  number: 4,
  title: 'White Cross',
  cubeSize: '3x3',
  difficulty: 'Easy',
  tags: ['First layer', 'Edges'],
  description:
    'Build the white cross on top: the four white edges around the white centre, each one also matching the centre of the side face it touches. Nothing else matters here. Grey stickers in the goal picture can end up any colour.',
  // An 8-move scramble: randomScramble(8, 3).
  start: "L F L2 F R2 L2 D' B",
  goal: { kind: 'solved' },
  mask: crossMask('U'),
  // Shortest possible, found by scripts/find-references.ts.
  referenceSolution: "D B' R2 F2 L'",
  bestKnownMoves: 5,
  provenOptimal: true,
  hints: {
    nudge:
      'Find the four white edges first. Two of them are in the bottom layer with white facing down: once such an edge sits under its matching centre, a half turn of that side lifts it straight into the cross.',
    firstSteps:
      "Start with D B'. The D turn slides the two bottom edges under the red and green centres, and B' lifts the first white edge into the top.",
    explanation:
      "D lines up the two bottom edges. B' brings the back edge up. R2 and F2 lift the two bottom edges into place, and along the way they carry the last white edge round to the front-left, where L' turns it up into the cross.",
  },
};

export default problem;
