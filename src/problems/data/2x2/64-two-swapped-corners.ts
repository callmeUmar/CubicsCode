import type { PossibleProblem } from '../../types';

const problem: PossibleProblem = {
  id: '2x2-two-swapped-corners',
  number: 64,
  title: 'Two Swapped Corners',
  puzzle: '2x2',
  kind: 'possible',
  difficulty: 'Medium',
  difficultyNote: 'Set by hand: the answer turns on one idea, counting exchanges.',
  tags: ['Impossible or not?'],
  description:
    'This 2x2 is solved except that two corners next to each other on the top have changed places. Could a solved 2x2 be turned into this? On a 3x3, two pieces can never change places by themselves (problem 50).',
  position:
    'UUUU FRRR RLFF DDDD LFLL BBBB',
  answer: 'possible',
  explanation:
    'It is possible. A quarter turn of a face moves four corners round a loop, which is the same as three exchanges of two corners: an odd number. On a 3x3 the same turn also moves four edges round a loop, another odd number, and the two always happen together, so a single exchange can never be left over. A 2x2 has no edges to keep in step with, so any two corners can be exchanged.',
  referenceSolution:
    "R U' R U R2 F2 R F R' F2",
  provenance: {
    position: {
      source: 'constructed',
      note: "The solved cube with the stickers of the two front corners of the top written as if each corner had been carried round the top to the other's place (scripts/starter-recipes.ts).",
      verifiedBy: 'validate: the cube put together from its real pieces; the checker decides whether turning can reach it. test: equal to what the recipe builds',
    },
    reference: {
      source: 'solver',
      note: "The 2x2's exact solver, which returns a shortest solution.",
      verifiedBy: 'validate: it solves the position',
    },
  },
  hints: {
    nudge: 'Count what one quarter turn does to the corners. A loop of four is how many exchanges of two?',
    firstSteps:
      'A loop of four is three exchanges, so every quarter turn changes the number of exchanges from even to odd or back. Ask what stops a single exchange on a 3x3.',
    explanation:
      'On a 3x3 every turn moves edges as well as corners, and the two are tied together. Decide whether anything on a 2x2 plays the part of the edges.',
  },
};

export default problem;
