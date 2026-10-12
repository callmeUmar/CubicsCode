import type { MatchProblem } from '../../types';

const problem: MatchProblem = {
  id: '4x4-five-moves',
  number: 67,
  title: 'Five Moves, Proven',
  puzzle: '4x4',
  kind: 'match',
  difficulty: 'Easy',
  tags: ['Shortest path'],
  description:
    'This 4x4 was mixed with five moves, which are not shown. Some of them turned several layers together. It can be solved in five moves and not in fewer: a computer has tried every sequence of four. Find a way back.',
  start: {
    kind: 'state',
    stickers: 'DUUUUDDDUDDDDDDU RRRLBBBFBBBFRLLL FFFFLLLRLLLRBBBB DDDUDUUUDUUUDUUU LRRRFFFBFFFBLLLR FFFFRRRLRRRLBBBB',
  },
  goal: { kind: 'solved' },
  referenceSolution:
    '2-3Uw 3Bw2 R2 3Dw2 F2',
  bestKnownMoves: 5,
  provenOptimal: true,
  provenance: {
    start: {
      source: 'constructed',
      note: "Five seeded moves (seed 67: the first seed, counting from the problem's number, whose result needs exactly five moves), stored as the picture they make (scripts/starter-recipes.ts).",
      verifiedBy: 'validate: a cube that turning can reach, and not solved. test: equal to what the recipe builds',
    },
    goal: {
      source: 'computed',
      note: 'The solved cube.',
    },
    reference: {
      source: 'constructed',
      note: 'The five moves taken back, last one first (scripts/starter-recipes.ts).',
      verifiedBy: 'validate: it solves the start, and trying every sequence of four moves finds none that does',
    },
  },
  hints: {
    nudge: 'A move that turns several layers together carries whole bands of colour off a face. Look for the bands before the single stickers.',
    firstSteps:
      'The reference starts with the two inner layers that lie between the top and the bottom, turned together. After that, every move left is a half turn.',
    explanation:
      '2-3Uw is the second and third layers from the top, turned together. 3Bw is the back face with the two layers in front of it. Any block of neighbouring layers turned together counts as one move, and five such moves is the proven minimum here.',
  },
};

export default problem;
