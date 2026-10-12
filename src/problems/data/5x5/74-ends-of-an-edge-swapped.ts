import type { PossibleProblem } from '../../types';

const problem: PossibleProblem = {
  id: '5x5-ends-of-an-edge-swapped',
  number: 74,
  title: 'The Ends of an Edge, Swapped',
  puzzle: '5x5',
  kind: 'possible',
  difficulty: 'Medium',
  difficultyNote: 'Set by hand: the twin of problem 73, with the opposite answer.',
  tags: ['Impossible or not?'],
  description:
    'This 5x5 is solved except for the edge between the top and the front: its two outer pieces show green on top and yellow in front, while the middle piece between them is as it should be. In problem 73 it was the middle piece that looked wrong. Could a solved 5x5 be turned into this?',
  position:
    'UUUUUUUUUUUUUUUUUUUUUFUFU RRRRRRRRRRRRRRRRRRRRRRRRR FUFUFFFFFFFFFFFFFFFFFFFFF DDDDDDDDDDDDDDDDDDDDDDDDD LLLLLLLLLLLLLLLLLLLLLLLLL BBBBBBBBBBBBBBBBBBBBBBBBB',
  answer: 'possible',
  explanation:
    "It is possible. The two outer pieces are not flipped: they have changed places, and each one shows its colours the other way round when it sits in the other one's place, like the two halves of an edge on a 4x4 (problem 69). A quarter turn of an inner layer moves four such pieces round a loop, which is an odd number of exchanges, so a single exchange can be reached. The middle piece obeys a different rule (problem 73), which is why two positions that look so alike have opposite answers.",
  referenceSolution:
    "2L' U2 2R' D2 2R U2 2R' D2 2R D' L' F' L 2B' L' F L 2B D B' 2R D' 2R' 2U2 2R D 2R' 2U2 B 2R 2U2 2R' U2 2R 2U2 2R' U2 B 2R D 2R' 2D2 2R D' 2R' 2D2 B' 2R 2D2 2R' U2 2R 2D2 2R' U2 3F L' 3U L 2U2 L' 3U' L 2U2 3F' 2R 3F2 2R' B2 2R 3F2 2R' B2",
  provenance: {
    position: {
      source: 'constructed',
      note: 'The solved cube with the four stickers of the two outer pieces of the top-front edge written the other way round (scripts/starter-recipes.ts).',
      verifiedBy: 'validate: the cube put together from its real pieces; the checker decides whether turning can reach it. test: equal to what the recipe builds',
    },
    reference: {
      source: 'solver',
      note: 'The site\'s own 5x5 solver, whose label is "reference": correct, and long. It was given a state that shows this picture and that turning can reach.',
      verifiedBy: 'validate: it solves the position',
    },
  },
  hints: {
    nudge: 'The two outer pieces of an edge are not the middle piece. Are they flipped, or somewhere they do not belong?',
    firstSteps:
      "Each outer piece of an edge has a twin on the same edge. Ask what each of them would look like in the other one's place.",
    explanation:
      'Count what a quarter turn of the layer next to a face does to the outer edge pieces in it: four of them go round a loop. Is that an even or an odd number of exchanges?',
  },
};

export default problem;
