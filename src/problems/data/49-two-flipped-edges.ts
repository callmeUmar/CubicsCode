import type { PossibleProblem } from '../types';

const problem: PossibleProblem = {
  id: 'two-flipped-edges',
  number: 49,
  title: 'Two Flipped Edges',
  puzzle: '3x3',
  kind: 'possible',
  difficulty: 'Medium',
  difficultyNote: 'Set by hand: the tempting answer is the wrong one, and the rule that settles it takes some care to state.',
  tags: ['Impossible or not?'],
  description:
    'Two edges of the top layer, at the front and at the right, are each flipped over where they sit: yellow faces the side, and the side colour faces up. Everything else is solved. Could a solved cube get into this position just by turning its faces?',
  position: 'UUUUURUFU RURRRRRRR FUFFFFFFF DDDDDDDDD LLLLLLLLL BBBBBBBBB',
  // The claim. The reachability checker has the last word, and validation fails if it disagrees.
  answer: 'possible',
  explanation:
    'Possible. There is a way of saying, for every edge wherever it sits, whether it counts as flipped, under which turning the top, bottom, right or left face flips nothing and a quarter turn of the front or back face flips exactly four edges. So the number of flipped edges is always even. One flipped edge alone can never happen; two can. Nothing has moved and no corner is twisted, so no other rule is broken, and the sequence below does solve it. Finding such a sequence by hand is what problem 41 is about.',
  referenceSolution: "R L F R2 F R L B2 R2 D' B2 L2 F2 U2 R2 U' R2",
  provenance: {
    position: {
      source: 'constructed',
      note: 'buildEffect in src/cube3x3/effects.ts with two edge flips (recipe in scripts/answer-recipes.ts; no seed).',
      verifiedBy: 'validate: a cube put together from real pieces. test: equal to what the recipe builds (problems.test.ts)',
    },
    answer: {
      source: 'memory',
      note: 'The owner expected possible.',
      verifiedBy: 'validate: the reachability checker gives the same answer',
    },
    reference: {
      source: 'solver',
      note: 'cubejs, through the solver bridge (run by scripts/answer-problems.ts). Run only because the checker says the position can be reached.',
      verifiedBy: 'validate: takes the position to the solved cube. test: equals the solver output (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'No single turn flips just one edge, or just two. That does not settle whether a longer sequence could leave exactly two flipped.',
    firstSteps:
      'Look for something that no turn can change. Count the flipped edges, using a rule that says for every edge, wherever it is, whether it counts as flipped. Then ask what one turn does to the count.',
    explanation:
      'With the right rule, turning the top, bottom, right or left face flips no edge, and a quarter turn of the front or back face flips exactly four. So the count only ever changes by an even number. Is the count here odd or even?',
  },
};

export default problem;
