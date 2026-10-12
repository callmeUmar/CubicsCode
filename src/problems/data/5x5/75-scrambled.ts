import type { MatchProblem } from '../../types';

const problem: MatchProblem = {
  id: '5x5-scrambled',
  number: 75,
  title: 'A Scrambled 5x5',
  puzzle: '5x5',
  kind: 'match',
  difficulty: 'Hard',
  tags: ['Decompose'],
  description:
    'A 5x5 scrambled with 60 random moves, which is how the biggest cubes are scrambled in competitions. Solve it. Any method will do, and there is no move target: nobody knows the shortest solution of a position like this.',
  start: { kind: 'scramble', moves: "Rw' R2 Fw2 R U' Dw2 Bw R2 L2 U' D B2 F Bw' D' B F2 Rw F2 Dw' Uw2 Fw2 Lw2 Rw' L2 Fw' Bw' R Lw2 Dw' Rw' U2 D Bw Uw' Lw U2 Dw D F2 L F' Uw2 D' L' D2 Uw' Lw Bw2 F2 L' R' D' Dw' F2 Rw F' Rw2 Fw2 Rw2" },
  goal: { kind: 'solved' },
  referenceSolution:
    "Rw2 Fw2 Rw2 F Rw' F2 Dw D R L F2 Bw2 Lw' Uw D2 L D Uw2 F L' F2 D' Dw' U2 Lw' Uw Bw' D' U2 Rw Dw Lw2 R' Bw Fw L2 Rw Lw2 Fw2 Uw2 Dw F2 Rw' F2 B' D Bw F' B2 D' U L2 R2 Bw' Dw2 U R' Fw2 R2 Rw",
  bestKnownMoves: 60,
  target: 'none',
  provenance: {
    start: {
      source: 'constructed',
      note: 'Sixty seeded random moves (seed 75), each a face or a face with layers behind it, never the same layers twice running (scripts/starter-recipes.ts).',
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
    nudge: 'The usual way is to make a 3x3 of it: first bring the nine centre pieces of each face together, then join the three pieces of each edge.',
    firstSteps:
      'The piece in the very middle of each face never moves against the others, so it tells you which colour each face must be. When the centres are done and the edges are joined, turn only the outer faces and solve it like a 3x3.',
    explanation:
      'The reference is simply the scramble played backwards. It proves that the cube can be solved, and it is nothing to aim for: nobody could find it without knowing the scramble.',
  },
};

export default problem;
