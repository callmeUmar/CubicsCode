import type { PossibleProblem } from '../types';

const problem: PossibleProblem = {
  id: 'one-twisted-corner',
  number: 48,
  title: 'One Twisted Corner',
  puzzle: '3x3',
  kind: 'possible',
  difficulty: 'Easy',
  difficultyNote: 'Set by hand: the first guess is the right one, and a single rule about corners explains it.',
  tags: ['Impossible or not?'],
  description:
    'One corner, at the top front right, is twisted a third of a turn clockwise where it sits, so that its yellow sticker faces right. Everything else is solved. Could a solved cube get into this position just by turning its faces?',
  position: 'UUUUUUUUF URRRRRRRR FFRFFFFFF DDDDDDDDD LLLLLLLLL BBBBBBBBB',
  // The claim. The reachability checker has the last word, and validation fails if it disagrees.
  answer: 'impossible',
  explanation:
    'Impossible. Score every corner by its twist: 0 if its yellow or white sticker faces up or down, 1 if it is a third of a turn clockwise from that, 2 if counterclockwise. Turning the top or bottom face changes no score. A quarter turn of any other face twists four corners, two each way, which changes the total by a multiple of 3. So the total over all eight corners is always a multiple of 3. On a solved cube it is 0. Here it is 1.',
  provenance: {
    position: {
      source: 'constructed',
      note: 'buildEffect in src/cube3x3/effects.ts with one corner twist and the option that allows unreachable cubes (recipe in scripts/answer-recipes.ts; no seed).',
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
      'Imagine the last turn made before this position. Whichever face it was, how many corners did it move?',
    firstSteps:
      'Look for something that no turn can change. Give each corner a number for its twist: 0 if its yellow or white sticker faces up or down, 1 or 2 if it is a third of a turn away from that, clockwise or counterclockwise. Then ask what one turn does to the total of the eight numbers.',
    explanation:
      'Turning the top or bottom changes none of the numbers. A quarter turn of a side face changes four of them, two by one step each way, and the total moves by a multiple of 3. Work out the total for this position.',
  },
};

export default problem;
