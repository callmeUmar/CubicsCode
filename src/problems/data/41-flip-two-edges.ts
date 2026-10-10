import { commutator, simplify } from '../../engine';
import type { MatchProblem } from '../types';

/**
 * A sequence that flips the front top edge and leaves the rest of the top layer
 * exactly as it was, at the price of scrambling the two layers below. Found by
 * findShortestSolution, which finds nothing of 7 moves or fewer that does this
 * (`npm run tool-problems` re-runs that search; it takes about 10 seconds).
 */
const FLIP_ONE = "U L U D' B2 U2 D2 F";

const problem: MatchProblem = {
  id: 'flip-two-edges',
  number: 41,
  title: 'Flip Two Edges',
  puzzle: '3x3',
  kind: 'match',
  difficulty: 'Hard',
  tags: ['Build a tool'],
  description:
    'Everything is solved except two edges of the top layer, at the front and at the back. Each is in its own place but flipped over: its yellow sticker faces the side and its side colour faces up. Flip them both back without disturbing anything else. A single edge can never be flipped alone, so they have to be done as a pair.',
  // Built from the written effect below, not from the reference solution.
  start: { kind: 'state', stickers: 'UBUUUUUFU RRRRRRRRR FUFFFFFFF DDDDDDDDD LLLLLLLLL BUBBBBBBB' },
  effect: {
    says: 'The front and back top edges are each flipped over where they sit: their yellow stickers face the side and their side colours face up. Nothing else has moved or turned.',
    effect: { edgeFlips: ['UF', 'UB'] },
    shape: 'two-edges-flipped',
  },
  goal: { kind: 'solved' },
  // Do FLIP_ONE, turn the top halfway, undo FLIP_ONE, turn the top back. The last two
  // turns of that (U' then U2) are both of the top, so they merge into one U.
  referenceSolution: simplify(commutator(FLIP_ONE, 'U2')),
  bestKnownMoves: 17,
  provenance: {
    start: {
      source: 'constructed',
      note: 'Built by the effect builder from the written effect, never from the reference solution (scripts/tool-problems.ts; no seed). The effect is the problem itself: two edges flipped in place.',
      verifiedBy: 'validate: the start is the state the written effect builds, and it is of the kind "two-edges-flipped"',
    },
    goal: { source: 'computed', note: 'The solved cube.' },
    reference: {
      source: 'constructed',
      note: "Built in the problem file as a commutator of a searched part with a half turn of the top (no seed). The part, U L U D' B2 U2 D2 F, is the output of findShortestSolution for 'flip the front top edge, keep the rest of the top layer'. No remembered algorithm was used. The cubejs solver's solution of the same start takes 21 moves.",
      verifiedBy: 'validate: takes the effect-built start to solved. test: the part does what is said of it, and nothing of 6 moves or fewer does (problems.test.ts). npm run tool-problems: re-runs the search that found the part',
    },
  },
  hints: {
    nudge:
      'Flipping one top edge is easy if you are allowed to wreck the two layers below. The art is to get that wreckage undone again for free.',
    firstSteps:
      "Find a sequence, call it A, that flips the front top edge and leaves the rest of the top layer exactly as it was, whatever it does below. Then do A, turn the top to bring the second edge to the front, undo A, and turn the top back. Here A is U L U D' B2 U2 D2 F.",
    explanation:
      "A flips the front edge and scrambles the bottom two layers. U2 brings the back edge round to the front. Undoing A puts the bottom two layers back exactly as they were, and flips the edge that is now at the front. A last U2 turns the top back; it merges with the final move of the undoing, U', into a single U.",
  },
};

export default problem;
