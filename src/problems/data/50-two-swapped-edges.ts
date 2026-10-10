import type { PossibleProblem } from '../types';

const problem: PossibleProblem = {
  id: 'two-swapped-edges',
  number: 50,
  title: 'Two Swapped Edges',
  puzzle: '3x3',
  kind: 'possible',
  difficulty: 'Medium',
  difficultyNote: 'Set by hand: nothing is twisted or flipped, so the answer needs the rule about swaps, the least obvious of the three.',
  tags: ['Impossible or not?'],
  description:
    'Two edges of the top layer, at the front and at the right, have traded places. Both still have yellow on top, and everything else is solved. Could a solved cube get into this position just by turning its faces?',
  position: 'UUUUUUUUU RFRRRRRRR FRFFFFFFF DDDDDDDDD LLLLLLLLL BBBBBBBBB',
  // The claim. The reachability checker has the last word, and validation fails if it disagrees.
  answer: 'impossible',
  explanation:
    'Impossible. A quarter turn of a face moves four edges round in a loop and four corners round in a loop, and a loop of four is the same as three swaps. So each quarter turn swaps edges an odd number of times and corners an odd number of times, and after any number of turns the two counts are both even or both odd. Here the edges are one swap from solved and the corners none.',
  provenance: {
    position: {
      source: 'constructed',
      note: 'buildEffect in src/cube3x3/effects.ts with one swap of two edges and the option that allows unreachable cubes (recipe in scripts/answer-recipes.ts; no seed).',
      verifiedBy: 'validate: a cube put together from real pieces. test: equal to what the recipe builds (problems.test.ts)',
    },
    answer: {
      source: 'memory',
      note: 'The owner expected impossible.',
      verifiedBy: 'validate: the reachability checker gives the same answer',
    },
  },
  hints: {
    nudge:
      'A turn never moves just two pieces. Count, in swaps, what one quarter turn does to the edges, and what it does to the corners.',
    firstSteps:
      'Moving four pieces round in a loop can be done with three swaps. A quarter turn does that to four edges and to four corners at the same moment.',
    explanation:
      'So every quarter turn makes an odd number of swaps among the edges and an odd number among the corners. After any number of turns the two totals are both even or both odd. Count the swaps in this position.',
  },
};

export default problem;
