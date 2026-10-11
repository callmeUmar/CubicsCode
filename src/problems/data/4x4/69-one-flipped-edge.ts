import type { PossibleProblem } from '../../types';

const problem: PossibleProblem = {
  id: '4x4-one-flipped-edge',
  number: 69,
  title: 'One Flipped Edge',
  puzzle: '4x4',
  kind: 'possible',
  difficulty: 'Hard',
  difficultyNote: 'Set by hand: it needs the idea that an edge of a 4x4 is two pieces, which nothing on a 3x3 prepares for.',
  tags: ['Impossible or not?'],
  description:
    'This 4x4 is solved except for one edge, the one between the top and the front: its two pieces show their colours the wrong way round, green on top and yellow in front. On a 3x3 a single flipped edge is impossible, because edges only flip in pairs (problem 49). Could a solved 4x4 be turned into this?',
  position:
    'UUUUUUUUUUUUUFFU RRRRRRRRRRRRRRRR FUUFFFFFFFFFFFFF DDDDDDDDDDDDDDDD LLLLLLLLLLLLLLLL BBBBBBBBBBBBBBBB',
  answer: 'possible',
  explanation:
    "It is possible. On a 4x4 what looks like one edge is two separate pieces. Neither of them is flipped: they have changed places, and each one shows its colours the other way round when it sits in the other one's place. A quarter turn of an inner layer moves four such pieces round a loop, which is three exchanges, an odd number, so a single exchange can be reached. The sequence below does it in 15 moves and leaves everything else looking as it did.",
  referenceSolution:
    "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2",
  provenance: {
    position: {
      source: 'constructed',
      note: 'The solved cube with the four stickers of the top-front edge written the other way round (scripts/starter-recipes.ts).',
      verifiedBy: 'validate: the cube put together from its real pieces; the checker decides whether turning can reach it. test: equal to what the recipe builds',
    },
    reference: {
      source: 'memory',
      note: 'A sequence cubers use for exactly this position, written with single inner layers (2R, 2L). It is a candidate from memory: the same sequence written with wide turns (Rw, Lw) was tried first and does not solve the position.',
      verifiedBy: 'validate: applied to the position, which is built from stickers and owes nothing to the sequence, it gives a solved cube',
    },
  },
  hints: {
    nudge: 'On a 4x4, is an edge one piece or two?',
    firstSteps:
      'Take the two halves of the edge as separate pieces and ask where each of them came from. Could they simply have changed places?',
    explanation:
      'Count what a quarter turn of one inner layer does to the edge pieces in it: it moves four of them round a loop. Is that an even or an odd number of exchanges?',
  },
};

export default problem;
