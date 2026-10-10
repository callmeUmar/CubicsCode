import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'right-and-top-only',
  number: 56,
  title: 'Right and Top Only',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Hard',
  tags: ['Build a tool'],
  description:
    'This cube was scrambled by turning only the right face and the top, so it can be solved the same way. Here only R and U turns are allowed: the other four faces will not turn.',
  start: { kind: 'scramble', moves: "R2 U R2 U2 R U R U2 R U' R U' R2 U' R' U" },
  goal: { kind: 'solved' },
  referenceSolution: "U' R U R2 U R' U R' U2 R' U' R' U2 R2 U' R2",
  bestKnownMoves: 16,
  constraints: { allowedMoves: ['R', 'U'] },
  provenance: {
    start: {
      source: 'constructed',
      note: 'randomScramble with seed 56: 16 turns of R and U, never the same face twice in a row (scripts/hard-recipes.ts).',
      verifiedBy: 'validate: the reference takes it to solved. test: equal to what the recipe gives (problems.test.ts)',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'constructed',
      note: 'The scramble played backwards (scripts/hard-recipes.ts; seed 56). scripts/hard-problems.ts also searches every sequence of R and U turns up to 15 moves and finds none that solves it, so nothing shorter exists with these two faces; that is further than validation goes, so the problem does not claim to be proven optimal.',
      verifiedBy: 'validate: takes the start to solved and turns only R and U. test: the search finds nothing within 13 moves (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'With only these two faces, every piece that is in neither the right-hand layer nor the top layer is already home and stays there: two corners and five edges on the left and the bottom.',
    firstSteps:
      'Work upwards. First the pieces of the right-hand layer that belong below the top: the bottom-right edge, the two right-hand edges of the middle layer and the two bottom-right corners. Then the top layer. The Sune (problem 6) and the two U-perms (problems 37 and 38) turn only R and U, so they still work here.',
    explanation:
      'The reference is simply the scramble played backwards, 16 moves. No sequence of R and U turns with fewer moves solves this cube.',
  },
};

export default problem;
