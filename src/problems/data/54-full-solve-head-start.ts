import { piecesMask, CROSS } from '../../cube3x3';
import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'full-solve-head-start',
  number: 54,
  title: 'Full Solve with a Head Start',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  difficultyNote:
    "The reference has 22 moves, which the rule calls Hard, but it is a computer's solution. By hand this is the gentlest of the full solves: the cross and one of the four corner-and-edge pairs are already done.",
  tags: ['Decompose'],
  description:
    'A scrambled cube with a head start: the white cross is already solved on the bottom, and so is the front-right corner of the bottom layer together with the edge above it. Solve the rest of the cube. Any method will do, and there is no move limit.',
  start: { kind: 'state', stickers: 'UFLUURLLB UBDRRURRU DULBFFDFF RDDDDDBDL RRBLLLULB FUFBBFFBR' },
  alreadySolved: [
    { what: 'the white cross', mask: piecesMask(CROSS) },
    { what: 'the front-right corner of the bottom layer together with the edge above it', mask: piecesMask(['DFR', 'FR']) },
  ],
  goal: { kind: 'solved' },
  referenceSolution: "U B2 R' U2 D R2 F2 D B' L D' R2 F2 R2 B2 L2 U F2 R2 U B2 L2",
  bestKnownMoves: 22,
  provenance: {
    start: {
      source: 'constructed',
      note: 'randomStateHolding with seed 54 and the cross, the DFR corner and the FR edge held solved (scripts/hard-recipes.ts): every other piece is placed at random.',
      verifiedBy: 'validate: a real cube, and the promised pieces are solved. test: equal to what the recipe builds (problems.test.ts)',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'solver',
      note: 'cubejs, through the solver bridge (run by scripts/hard-problems.ts). Short, but not guaranteed shortest.',
      verifiedBy: 'validate: takes the start to solved. test: equals the solver output (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'Keep the head start. The white cross and the finished pair at the front right can stay where they are while you work on the other three corners of the bottom layer and their edges.',
    firstSteps:
      'Carry on in layers. Finish the bottom two layers one corner-and-edge pair at a time (problems 30 and 31 show how). Then make the yellow cross and the yellow face (problems 32 and 33), and last put the pieces of the top layer in their places.',
    explanation:
      "The reference is a computer's solution and does not go layer by layer, so do not expect to follow its logic. It shows that 22 moves are enough. A solve by hand takes several times as many, and that is fine.",
  },
};

export default problem;
