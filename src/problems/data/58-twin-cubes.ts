import type { MultiProblem } from '../types';

/** The sequence of problem 19, Cross on Every Face. Done twice, it brings a cube back to where it was. */
const CROSSES = "U F B' L2 U2 L2 F' B U2 L2 U";

const problem: MultiProblem = {
  id: 'twin-cubes',
  number: 58,
  title: 'Twin Cubes',
  puzzle: '3x3',
  kind: 'multi',
  difficulty: 'Medium',
  tags: ['Work backwards'],
  description:
    'Two cubes are turned together: every turn you make is made on both of them. The first shows a cross on every face and has to be solved. The second starts solved and has to end up showing that same pattern. Find one sequence that does both.',
  cubes: [
    { start: { kind: 'scramble', moves: CROSSES }, goal: { kind: 'solved' } },
    { start: { kind: 'scramble', moves: '' }, goal: { kind: 'moves', moves: CROSSES } },
  ],
  moveMode: 'shared',
  referenceSolutions: [CROSSES],
  provenance: {
    cubes: {
      source: 'constructed',
      note: 'Built in this file from one sequence S, the reference of problem 19 (recipe in scripts/hard-recipes.ts; no seed). The first cube starts where S leaves a solved cube and must be solved; the second starts solved and must end where S leaves it. Because S done twice changes nothing, the first cube starts as the picture the second must make.',
      verifiedBy: 'validate: real cubes that are not the same puzzle. test: S is the reference of problem 19 and undoes itself (problems.test.ts)',
    },
    reference: {
      source: 'memory',
      note: 'S itself, which problem 19 already holds as a remembered sequence verified by a pattern check.',
      verifiedBy: 'validate: the one sequence takes each cube to its own goal',
    },
  },
  hints: {
    nudge: 'Put the two starts next to the two goals. Each cube has to become what the other one is now.',
    firstSteps:
      'You have made this pattern before, in problem 19, and the sequence that makes it on a solved cube will do for the second cube. The question is what that same sequence does to a cube that already shows the pattern.',
    explanation:
      'Doing the sequence of problem 19 twice brings a cube back to where it was. So done once, it takes the patterned cube to solved at the same time as it takes the solved cube to the pattern.',
  },
};

export default problem;
