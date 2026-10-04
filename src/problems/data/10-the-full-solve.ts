import type { Problem } from '../types';

const problem: Problem = {
  id: 'the-full-solve',
  number: 10,
  title: 'The Full Solve',
  cubeSize: '3x3',
  difficulty: 'Hard',
  tags: ['Full solve'],
  description:
    'A fully scrambled cube. Solve all six faces with whatever method you know. There is no trick here, just the real thing.',
  // A seeded 20-move scramble: randomScramble(20, 2026).
  start: "F D2 U L' R U2 F R F' D R L' B' R F D' R' U F' L2",
  goal: { kind: 'solved' },
  // From the Kociemba two-phase solver in the `cubejs` package (scripts/find-references.ts).
  // Short, but not guaranteed to be the shortest possible.
  referenceSolution: "U' R' F' L' F2 L B' L2 U B L2 F2 D B2 U2 F2 R2 B2 L2 U' F2 U'",
  bestKnownMoves: 22,
  hints: {
    nudge:
      'Any method works: for example cross, first layer, middle layer, then the last layer. The reference is a computer solution of 22 moves; a solve by hand usually takes several times that.',
    firstSteps:
      "The reference begins U' R' F' L' F2 L B' L2 U B. These ten moves do not solve any face. They bring the cube into a state that can be finished using only U and D turns and half turns of the other faces.",
    explanation:
      "Found by a two-phase computer solver. The first ten moves reach a restricted state; the remaining twelve (L2 F2 D B2 U2 F2 R2 B2 L2 U' F2 U') finish from there using only U and D turns and half turns of the side faces. It is not how a person would solve it.",
  },
};

export default problem;
