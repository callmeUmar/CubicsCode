import type { MatchProblem } from '../../types';

const problem: MatchProblem = {
  id: '4x4-random',
  number: 70,
  title: 'A Random 4x4',
  puzzle: '4x4',
  kind: 'match',
  difficulty: 'Hard',
  tags: ['Decompose'],
  description:
    'A 4x4 in a completely random position: every position that turning can reach was equally likely. Solve it. Any method will do, and there is no move target: nobody knows the shortest solution of a position like this.',
  start: {
    kind: 'state',
    stickers: 'RRFRDFRLDFBRLRRU BBUDLDDUFBURLLLF UUURULLBBDRDDFRU LLFBUBUFUFLBDLFR DLBFLFLBRBRDLBFF BDBFFRUDDUDDURUB',
  },
  goal: { kind: 'solved' },
  referenceSolution:
    "R U' F2 U F' R2 U' R U' 2L' 2U2 L' D L 2U2 L' D' L B' L 2B2 L' B L 2B2 L' F L 2B2 L' F' L 2B2 L' F2 L 2F2 L' F2 L 2F2 L' R F R' 2F' R F' R' 2F D2 R' 2D' R D2 R' 2D R 2L2 D' L2 D 2L2 D' L2 D L2 D L' 2U2 L D' L' 2U2 D' L' 2U2 L D L' 2U2 D R D' 2R' D R' D' 2R D' 2L2 D R D' 2L2 D R' 2L2 2R' F2 2R B 2R' F2 2R B' 2L2 L' 2U2 L 2B L' 2U2 L 2B' 2D 2R' U2 2R 2D' 2R' U2 2R 2D L' 2B' L 2D' L' 2B L R' L' 2U L 2B2 L' 2U' L 2B2 R 2U L' 2F' L 2U' L' 2F L 2L' U2 2L 2U2 2L' U2 2L 2U2 2L 2B 2L' F2 2L 2B' 2L' F2 D2 2F2 2L' B' 2L 2F2 2L' B 2L D2",
  bestKnownMoves: 175,
  target: 'none',
  provenance: {
    start: {
      source: 'constructed',
      note: 'A random state drawn evenly from every state that turning can reach, with seed 70 (scripts/starter-recipes.ts).',
      verifiedBy: 'validate: a cube that turning can reach, and not solved. test: equal to what the recipe builds',
    },
    goal: {
      source: 'computed',
      note: 'The solved cube.',
    },
    reference: {
      source: 'solver',
      note: 'The site\'s own 4x4 solver, whose label is "reference": the corners by the exact 2x2 solver, then every other piece home three at a time. Correct, and long. It is proof that the start can be solved, not a solution to aim for, and the problem shows no move target.',
      verifiedBy: 'validate: it solves the start',
    },
  },
  hints: {
    nudge: 'The usual way is to make a 3x3 of it: first bring the four centre pieces of each face together, then pair up the two pieces of each edge.',
    firstSteps:
      'Once the centres are done and the edges are paired, turn only the outer faces and solve it like a 3x3. Two things can turn up at the end that never happen on a 3x3: one edge flipped (problem 69), or two edges exchanged. Both are possible on a 4x4, and each needs a sequence of its own.',
    explanation:
      'The reference was found by a computer that solves the corners first and then moves the other pieces home three at a time. It is correct, and very long. It shows that the position can be solved; it is not a solution to learn from.',
  },
};

export default problem;
