import type { MatchProblem } from '../../types';

const problem: MatchProblem = {
  id: '2x2-random',
  number: 65,
  title: 'A Random 2x2',
  puzzle: '2x2',
  kind: 'match',
  difficulty: 'Hard',
  difficultyNote: 'Set by hand: a full solve needs a whole method, however few moves the shortest solution has.',
  tags: ['Decompose'],
  description:
    'A 2x2 in a completely random position: every position that turning can reach was equally likely. Solve it. Any method will do. The number to compare with is the shortest solution there is, which a computer has found.',
  start: {
    kind: 'state',
    stickers: 'RRUL FFBF BDLR BDDU FRLU DULB',
  },
  goal: { kind: 'solved' },
  referenceSolution:
    "F2 R' F U F2 U2 R' F",
  bestKnownMoves: 8,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'constructed',
      note: 'A random state drawn evenly from every state that turning can reach, with seed 65 (scripts/starter-recipes.ts).',
      verifiedBy: 'validate: a cube that turning can reach, and not solved. test: equal to what the recipe builds',
    },
    goal: {
      source: 'computed',
      note: 'The solved cube.',
    },
    reference: {
      source: 'solver',
      note: "The 2x2's exact solver, which returns a shortest solution.",
      verifiedBy: 'validate: it solves the start, and the exact solver finds nothing shorter',
    },
  },
  hints: {
    nudge: 'There is no scramble to undo. Build one layer first: four corners with the same colour on one face, and the colours round their sides matching.',
    firstSteps:
      'With one layer done, hold the cube so that it is at the bottom. The four corners on top can then be dealt with by sequences that leave the bottom layer as it was, such as the Sune of problem 6, which moves the corners of a 2x2 exactly as it moves those of a 3x3.',
    explanation:
      'The reference is the shortest solution there is. It does not build a layer first, and a solve by hand takes several times as many moves. That is expected.',
  },
};

export default problem;
