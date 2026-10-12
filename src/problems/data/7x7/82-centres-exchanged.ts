import type { PossibleProblem } from '../../types';

const problem: PossibleProblem = {
  id: '7x7-centres-exchanged',
  number: 82,
  title: 'Centres Exchanged on the 7x7',
  puzzle: '7x7',
  kind: 'possible',
  difficulty: 'Medium',
  difficultyNote: 'Set by hand: the twin of problem 78, with the opposite answer.',
  tags: ['Impossible or not?'],
  description:
    'This 7x7 is solved except for the middles of two faces: the twenty-five centre pieces of the top face are white and those of the bottom face are yellow, as if the two blocks had changed places. Every corner and every edge is where it belongs. Could a solved 7x7 be turned into this? Problem 78 asks the same about a 6x6.',
  position:
    'UUUUUUUUDDDDDUUDDDDDUUDDDDDUUDDDDDUUDDDDDUUUUUUUU RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF DDDDDDDDUUUUUDDUUUUUDDUUUUUDDUUUUUDDUUUUUDDDDDDDD LLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLL BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  answer: 'impossible',
  breaks: 'the 6 pieces with 1 sticker that are held still',
  explanation:
    'It is impossible, because of one piece on each face. On a cube with an odd number of layers the piece in the very middle of each face is fixed to the core: a turn can spin it where it sits, and turning the whole cube carries all six round together, but nothing moves one of them against the others. Yellow and white face each other on the solved cube, with the other four colours in a fixed order round them. Exchanging just those two gives the mirror image of that arrangement, which no way of holding the cube produces. The other twenty-four centre pieces of each face could change places, as on the 6x6. The middle one cannot.',
  provenance: {
    position: {
      source: 'constructed',
      note: "The solved cube with the twenty-five centre stickers of the top face and of the bottom face given each other's colour (scripts/starter-recipes.ts).",
      verifiedBy: 'validate: the cube put together from its real pieces; the checker decides whether turning can reach it. test: equal to what the recipe builds',
    },
  },
  hints: {
    nudge: 'Is there any piece on a 7x7 that can never leave its face?',
    firstSteps:
      'The piece in the very middle of each face lies in no inner layer: only the face it is on, and whole turns of the cube, ever move it. So think of the six of them together.',
    explanation:
      'Hold the solved cube and the cube in the picture so that their top and bottom middle pieces agree. Now look at the four side faces: can any way of holding the cube make all six agree at once?',
  },
};

export default problem;
