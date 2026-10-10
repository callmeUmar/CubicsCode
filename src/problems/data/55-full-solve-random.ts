import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'full-solve-random',
  number: 55,
  title: 'Full Solve: A Random Cube',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Hard',
  tags: ['Decompose'],
  description:
    'A cube in a completely random position: every position that turning can reach was equally likely. Solve it. Any method will do, and there is no move limit.',
  start: { kind: 'state', stickers: 'FURFURUDU LDULRBBBB FLBUFBDFR FLDLDDLBU DRLDLRBUR FFLUBFRRD' },
  goal: { kind: 'solved' },
  referenceSolution: "U2 B2 R B L B R B2 U' F L2 D' B2 U' R2 F2 L2 U' F2 U' L2",
  bestKnownMoves: 21,
  provenance: {
    start: {
      source: 'constructed',
      note: 'randomState with seed 55 (scripts/hard-recipes.ts): a cube drawn evenly from every position that turning can reach.',
      verifiedBy: 'validate: a real cube that can be reached. test: equal to what the recipe builds (problems.test.ts)',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'solver',
      note: 'cubejs, through the solver bridge (run by scripts/hard-problems.ts). Short, but not guaranteed shortest.',
      verifiedBy: 'validate: takes the start to solved. test: equals the solver output (problems.test.ts)',
    },
  },
  hints: {
    nudge: 'There is no shortcut here. Build the cube up in layers, starting with the white cross on the bottom.',
    firstSteps:
      'The usual order is: the white cross, then the four bottom corners each with the edge above it, then the yellow cross, the yellow face, and last the places of the top layer\'s pieces. Problems 26 to 40 practise those steps one at a time.',
    explanation:
      "The reference is a computer's solution of 21 moves and does not go layer by layer. A solve by hand takes many times as many moves, and that is expected.",
  },
};

export default problem;
