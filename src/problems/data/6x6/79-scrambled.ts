import type { MatchProblem } from '../../types';

const problem: MatchProblem = {
  id: '6x6-scrambled',
  number: 79,
  title: 'A Scrambled 6x6',
  puzzle: '6x6',
  kind: 'match',
  difficulty: 'Hard',
  tags: ['Decompose'],
  description:
    'A 6x6 scrambled with 80 random moves, which is how the biggest cubes are scrambled in competitions. Solve it. Any method will do, and there is no move target: nobody knows the shortest solution of a position like this.',
  start: { kind: 'scramble', moves: "R2 3Fw' B' U' Bw Lw R' Rw' 3Rw Uw2 Lw B F2 3Uw2 D2 3Fw' Lw Rw' B U' Bw2 Uw' R2 3Fw' L' 3Uw' Bw R' Fw2 3Uw' Bw 3Fw Lw Bw2 Uw2 U Lw2 3Fw2 Rw' L B Uw Rw Fw' R Bw' Uw D 3Rw2 Lw2 Dw2 F2 3Uw L Uw 3Rw' Bw2 Rw D2 Lw R Rw U2 Lw' Dw2 Lw2 3Rw' 3Fw' Fw' Rw R2 F R' L' Uw' L' D Bw2 R' Lw'" },
  goal: { kind: 'solved' },
  referenceSolution:
    "Lw R Bw2 D' L Uw L R F' R2 Rw' Fw 3Fw 3Rw Lw2 Dw2 Lw U2 Rw' R' Lw' D2 Rw' Bw2 3Rw Uw' L' 3Uw' F2 Dw2 Lw2 3Rw2 D' Uw' Bw R' Fw Rw' Uw' B' L' Rw 3Fw2 Lw2 U' Uw2 Bw2 Lw' 3Fw' Bw' 3Uw Fw2 R Bw' 3Uw L 3Fw R2 Uw Bw2 U B' Rw Lw' 3Fw D2 3Uw2 F2 B' Lw' Uw2 3Rw' Rw R Lw' Bw' U B 3Fw R2",
  bestKnownMoves: 80,
  target: 'none',
  provenance: {
    start: {
      source: 'constructed',
      note: 'Eighty seeded random moves (seed 79), each a face or a face with layers behind it, never the same layers twice running (scripts/starter-recipes.ts).',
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
    nudge: 'The usual way is to make a 3x3 of it: first bring the sixteen centre pieces of each face together, then join the four pieces of each edge.',
    firstSteps:
      'A 6x6 has no piece in the very middle of a face, so nothing fixes which colour goes where: build the centres in the order the corners show. When the centres are done and the edges are joined, turn only the outer faces and solve it like a 3x3.',
    explanation:
      'The reference is simply the scramble played backwards. It proves that the cube can be solved, and it is nothing to aim for: nobody could find it without knowing the scramble.',
  },
};

export default problem;
