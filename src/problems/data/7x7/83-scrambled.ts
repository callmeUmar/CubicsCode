import type { MatchProblem } from '../../types';

const problem: MatchProblem = {
  id: '7x7-scrambled',
  number: 83,
  title: 'A Scrambled 7x7',
  puzzle: '7x7',
  kind: 'match',
  difficulty: 'Hard',
  tags: ['Decompose'],
  description:
    'A 7x7 scrambled with 100 random moves, which is how the biggest cubes are scrambled in competitions. Solve it. Any method will do, and there is no move target: nobody knows the shortest solution of a position like this.',
  start: { kind: 'scramble', moves: "F' 3Rw2 3Uw F U' Lw U2 Rw2 3Fw2 Dw' Bw' Dw2 Uw2 L' Fw F' 3Uw2 Uw D Lw2 Uw' Fw' L2 Lw2 3Uw2 Rw' B Bw' F' 3Bw' L 3Bw2 3Rw L2 3Bw L' D Bw2 D Lw' Bw U2 Rw2 3Dw' 3Bw Lw2 F' D Bw2 Dw2 R D2 3Bw Uw 3Lw' U' Uw2 F2 3Lw2 L2 3Fw' Rw2 F 3Lw Lw2 Fw' 3Bw Bw 3Uw F' 3Bw' 3Lw U Bw 3Dw2 Lw2 Rw' R2 B2 Dw' 3Bw2 B2 Lw D Dw Rw' Uw' Bw2 3Fw2 3Dw' B2 3Fw 3Rw' Lw2 R Bw Rw Bw 3Rw2 3Bw'" },
  goal: { kind: 'solved' },
  referenceSolution:
    "3Bw 3Rw2 Bw' Rw' Bw' R' Lw2 3Rw 3Fw' B2 3Dw 3Fw2 Bw2 Uw Rw Dw' D' Lw' B2 3Bw2 Dw B2 R2 Rw Lw2 3Dw2 Bw' U' 3Lw' 3Bw F 3Uw' Bw' 3Bw' Fw Lw2 3Lw' F' Rw2 3Fw L2 3Lw2 F2 Uw2 U 3Lw Uw' 3Bw' D2 R' Dw2 Bw2 D' F Lw2 3Bw' 3Dw Rw2 U2 Bw' Lw D' Bw2 D' L 3Bw' L2 3Rw' 3Bw2 L' 3Bw F Bw B' Rw 3Uw2 Lw2 L2 Fw Uw Lw2 D' Uw' 3Uw2 F Fw' L Uw2 Dw2 Bw Dw 3Fw2 Rw2 U2 Lw' U F' 3Uw' 3Rw2 F",
  bestKnownMoves: 100,
  target: 'none',
  provenance: {
    start: {
      source: 'constructed',
      note: 'A hundred seeded random moves (seed 83), each a face or a face with layers behind it, never the same layers twice running (scripts/starter-recipes.ts).',
      verifiedBy: 'validate: a cube that turning can reach, and not solved. test: equal to what the recipe builds',
    },
    goal: {
      source: 'computed',
      note: 'The solved cube.',
    },
    reference: {
      source: 'constructed',
      note: 'The scramble played backwards. It is proof that the start can be solved, not a solution to aim for, and the problem shows no move target.',
      verifiedBy: 'validate: it solves the start',
    },
  },
  hints: {
    nudge: 'The usual way is to make a 3x3 of it: first bring the twenty-five centre pieces of each face together, then join the five pieces of each edge.',
    firstSteps:
      'The piece in the very middle of each face never moves against the others, so it tells you which colour each face must be. When the centres are done and the edges are joined, turn only the outer faces and solve it like a 3x3.',
    explanation:
      'The reference is simply the scramble played backwards. It proves that the cube can be solved, and it is nothing to aim for: nobody could find it without knowing the scramble.',
  },
};

export default problem;
