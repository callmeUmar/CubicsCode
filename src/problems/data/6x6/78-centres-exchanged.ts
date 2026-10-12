import type { PossibleProblem } from '../../types';

const problem: PossibleProblem = {
  id: '6x6-centres-exchanged',
  number: 78,
  title: 'Centres Exchanged on the 6x6',
  puzzle: '6x6',
  kind: 'possible',
  difficulty: 'Medium',
  difficultyNote: 'Set by hand: one idea, that a cube with an even number of layers has no fixed centres.',
  tags: ['Impossible or not?'],
  description:
    'This 6x6 is solved except for the middles of two faces: the sixteen centre pieces of the top face are white and those of the bottom face are yellow, as if the two blocks had changed places. Every corner and every edge is where it belongs. Could a solved 6x6 be turned into this? Problem 82 asks the same about a 7x7.',
  position:
    'UUUUUUUDDDDUUDDDDUUDDDDUUDDDDUUUUUUU RRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRRR FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF DDDDDDDUUUUDDUUUUDDUUUUDDUUUUDDDDDDD LLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLLL BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
  answer: 'possible',
  explanation:
    'It is possible. On a cube with an even number of layers no centre piece is fixed: every one of them can be carried from face to face by turning inner layers, and it is the corners and the edges alone that say which colour a face should be. The sequence below, found by computer, moves the two blocks across and puts everything else back.',
  referenceSolution:
    "2L' B' 2L 2F2 2L' B 2L 2F2 2B2 2L' B 2L 2B2 2L' B' F 2L 2F2 2L' F' 2L 2F2 2B2 2L' F' 2L 2B2 2L' F 2L D' 2L2 D 3R2 D' 2L2 D 3R2 3B2 D' 2L2 D 3B2 D' 2L2 3L2 D 2L2 D' 3L2 D 2L2 D' 2R2 D 3L2 D' 2R2 D 3L2 D' 2L2 D 3L2 D' 2L2 D 3L2 3F2 D' 2L2 D 3F2 D' 2L2 3R2 D 2L2 D' 3R2 D 2L2 D' 2R2 D 3R2 D' 2R2 D 3R2 3L' B' 3L 3F2 3L' B 3L 3F2 3B2 3L' B 3L 3B2 3L' B' F 3L 3F2 3L' F' 3L 3F2 3B2 3L' F' 3L 3B2 3L' F 3L",
  provenance: {
    position: {
      source: 'constructed',
      note: "The solved cube with the sixteen centre stickers of the top face and of the bottom face given each other's colour (scripts/starter-recipes.ts).",
      verifiedBy: 'validate: the cube put together from its real pieces; the checker decides whether turning can reach it. test: equal to what the recipe builds',
    },
    reference: {
      source: 'solver',
      note: 'The site\'s own 6x6 solver, whose label is "reference": correct, and long. It was given a state that shows this picture and that turning can reach.',
      verifiedBy: 'validate: it solves the position',
    },
  },
  hints: {
    nudge: 'What tells you which colour a face of a 6x6 should be? Look for a piece that cannot leave its face.',
    firstSteps:
      'There is no such piece. An inner layer carries centre pieces from one face to the next, and every centre piece lies in some inner layer.',
    explanation:
      'So the centres of a 6x6 can be anywhere. Decide whether two whole blocks can change places with nothing else disturbed, and compare with a cube that has a middle layer.',
  },
};

export default problem;
