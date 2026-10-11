import type { PossibleProblem } from '../../types';

const problem: PossibleProblem = {
  id: '5x5-middle-of-an-edge-flipped',
  number: 73,
  title: 'The Middle of an Edge, Flipped',
  puzzle: '5x5',
  kind: 'possible',
  difficulty: 'Medium',
  difficultyNote: 'Set by hand: one idea, that the middle pieces of a 5x5 are a 3x3.',
  tags: ['Impossible or not?'],
  description:
    'This 5x5 is solved except for one piece: the middle piece of the edge between the top and the front is flipped, green on top and yellow in front. The two pieces either side of it are as they should be. Could a solved 5x5 be turned into this?',
  position:
    'UUUUUUUUUUUUUUUUUUUUUUFUU RRRRRRRRRRRRRRRRRRRRRRRRR FFUFFFFFFFFFFFFFFFFFFFFFF DDDDDDDDDDDDDDDDDDDDDDDDD LLLLLLLLLLLLLLLLLLLLLLLLL BBBBBBBBBBBBBBBBBBBBBBBBB',
  answer: 'impossible',
  breaks: 'the total twist of the 12 pieces with 2 stickers',
  explanation:
    'It is impossible. The middle piece of each edge is one of twelve, and each of the twelve sits in its place either the right way round or flipped. Every turn flips an even number of them, so the number that are flipped is always even. Here exactly one is. Those twelve pieces, the corners and the pieces in the very middle of the faces move exactly like a 3x3, and on a 3x3 a single flipped edge is impossible for the same reason.',
  provenance: {
    position: {
      source: 'constructed',
      note: 'The solved cube with the two stickers of the middle piece of the top-front edge written the other way round (scripts/starter-recipes.ts).',
      verifiedBy: 'validate: the cube put together from its real pieces; the checker decides whether turning can reach it. test: equal to what the recipe builds',
    },
  },
  hints: {
    nudge: 'An edge of a 5x5 is three pieces. Think about the middle one by itself: which pieces of a smaller cube is it like?',
    firstSteps:
      'Leave out every piece except the corners, the middle piece of each edge and the piece in the very middle of each face. What puzzle is left?',
    explanation:
      'Count how many middle edge pieces a quarter turn flips, for a face and for an inner layer. Can the number that are flipped ever change from even to odd?',
  },
};

export default problem;
