import type { MatchProblem } from '../types';

const problem: MatchProblem = {
  id: 'undo-the-trigger',
  number: 2,
  title: 'Undo the Trigger',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Warm-up'],
  description:
    "The four moves R U R' U' were applied to a solved cube. Solvers call this sequence a \"trigger\" because it shows up inside so many longer ones. Undo it.",
  start: { kind: 'scramble', moves: "R U R' U'" },
  goal: { kind: 'solved' },
  referenceSolution: "U R U' R'",
  bestKnownMoves: 4,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'memory',
      note: 'The four-move "trigger", given in the original problem list.',
      verifiedBy: 'validate: the reference solution takes this start to the goal',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'memory',
      note: 'The start read backwards with each turn reversed, typed by hand.',
      verifiedBy: 'validate: reaches the goal, and the exhaustive search finds nothing shorter',
    },
  },
  hints: {
    nudge: 'To undo a sequence, undo its moves in reverse order: the last move made is the first one to take back.',
    firstSteps: "The last move made was U', so begin with U. The move before that was R', so R comes next.",
    explanation: "Reading R U R' U' backwards and flipping the direction of each move gives U R U' R'.",
  },
};

export default problem;
