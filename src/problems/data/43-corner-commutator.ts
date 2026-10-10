import { commutator } from '../../engine';
import type { MatchProblem } from '../types';

/** A changes only one piece of the bottom layer; B turns the bottom layer and nothing else. */
const PARTS = { a: "R U R'", b: 'D' };

const problem: MatchProblem = {
  id: 'corner-commutator',
  number: 43,
  title: 'Corner Commutator',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Medium',
  difficultyNote:
    'Eight moves would be Easy by the rule, but they cannot be found by trial: the solution has to be built from an idea (do, change, undo, change back).',
  tags: ['Build a tool'],
  description:
    'Everything is solved except three corners, which have traded places in a cycle: one in the top layer, at the front right, and two in the bottom layer, at the front left and front right. Send each one home without disturbing anything else. There is a general recipe for jobs like this, called a commutator: do one thing, do another, undo the first, undo the second.',
  // Built from the written effect below, not from the reference solution.
  start: { kind: 'state', stickers: 'UUUUUUUUR DRRRRRFRR FFFFFFUFL RDDDDDDDD LLLLLLLLF BBBBBBBBB' },
  effect: {
    says: 'Three corners have traded places in a cycle: the top-front-right corner has gone to the bottom front left, the bottom-front-left corner to the bottom front right, and the bottom-front-right corner up to the top front right. The corner now at the bottom front right has its white sticker facing down. The corner now at the bottom front left is twisted, with its yellow sticker facing the front. The corner now on top is twisted the other way, with its white sticker facing right. Nothing else has moved or turned.',
    effect: {
      cornerCycles: [['URF', 'DLF', 'DFR']],
      cornerTwists: { DLF: 'counterclockwise', URF: 'clockwise' },
    },
    shape: 'corner-3-cycle-outside-top',
  },
  goal: { kind: 'solved' },
  commutator: PARTS,
  referenceSolution: commutator(PARTS.a, PARTS.b),
  bestKnownMoves: 8,
  provenance: {
    start: {
      source: 'constructed',
      note: "Built by the effect builder from the written effect, never from the reference solution (scripts/tool-problems.ts; no seed). Which corners the commutator of R U R' and D cycles, and how they end up turned, was worked out by hand, one move at a time.",
      verifiedBy: 'validate: the start is the state the written effect builds, and it is of the kind "corner-3-cycle-outside-top"',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'constructed',
      note: "Generated in the problem file as A B A' B' from the stored parts A = R U R' and B = D (no seed). The parts are a textbook example of a commutator. A search of every sequence up to 7 moves finds no solution, so 8 is the fewest possible, but that is one move beyond what validation proves.",
      verifiedBy: 'validate: takes the effect-built start to solved, and is exactly the commutator of its stored parts',
    },
  },
  hints: {
    nudge:
      'Look for a short sequence that changes only one piece of the bottom layer, however much it changes elsewhere. Turning the bottom layer then puts a different piece into that spot.',
    firstSteps:
      "Take A = R U R'. In the bottom layer it changes only the corner at the front right. Take B = D, which turns the bottom layer and nothing else. Then do A, then B, then A undone, then B undone.",
    explanation:
      "A swaps a new corner into the bottom front-right spot and scrambles the top two layers. D turns a different bottom corner into that spot. Undoing A unscrambles the top two layers exactly, but the corner it takes out of the spot is now a different one. Undoing D turns the bottom layer back. Everything A did above has been undone, and three corners have moved round.",
  },
};

export default problem;
