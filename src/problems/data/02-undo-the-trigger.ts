import type { Problem } from '../types';

const problem: Problem = {
  id: 'undo-the-trigger',
  number: 2,
  title: 'Undo the Trigger',
  cubeSize: '3x3',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    "The four moves R U R' U' were applied to a solved cube. Solvers call this sequence a \"trigger\" because it shows up inside so many longer ones. Undo it.",
  start: "R U R' U'",
  goal: { kind: 'solved' },
  referenceSolution: "U R U' R'",
  bestKnownMoves: 4,
  provenOptimal: true,
  hints: {
    nudge: 'To undo a sequence, undo its moves in reverse order: the last move made is the first one to take back.',
    firstSteps: "The last move made was U', so begin with U. The move before that was R', so R comes next.",
    explanation: "Reading R U R' U' backwards and flipping the direction of each move gives U R U' R'.",
  },
};

export default problem;
