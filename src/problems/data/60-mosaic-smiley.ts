import { faceMask } from '../../cube3x3';
import type { MultiProblem } from '../types';

/** Only the front face of each cube counts: its eight outer stickers (the centre never moves). */
const FRONT_FACE = faceMask('F', ['edges', 'corners']);

const problem: MultiProblem = {
  id: 'mosaic-smiley',
  number: 60,
  title: 'Mosaic: A Smiley',
  puzzle: '3x3',
  kind: 'multi',
  difficulty: 'Hard',
  tags: ['Work backwards', 'Patterns'],
  description:
    'Four cubes sit in a square, and their four front faces together make one picture of six stickers by six. All four start solved, so the picture starts all green. Turn the cubes, one at a time, until the picture shows a green smiley on a yellow background. Only the front faces count: the rest of each cube can end up any way at all.',
  // The goals are whole cubes because a goal has to be one; under the mask only their front faces matter.
  cubes: [
    // Cube 1, top left: its front face must show UUU / UFU / UUU.
    {
      start: { kind: 'scramble', moves: '' },
      goal: { kind: 'state', stickers: 'LFFRUFRRR FDDBRDFFB UUUUFUUUU LFLBDLRDD FDBRLLDLB RRDBBBLLB' },
      mask: FRONT_FACE,
      provenOptimal: true,
    },
    // Cube 2, top right: its front face must show UUU / UFU / UUU.
    {
      start: { kind: 'scramble', moves: '' },
      goal: { kind: 'state', stickers: 'LBFRUBLRL BRLLRBRFF UUUUFUUUU BFFLDDBLD DDFFLBRFR DLBDBRRDD' },
      mask: FRONT_FACE,
      provenOptimal: true,
    },
    // Cube 3, bottom left: its front face must show FUU / UFF / UUU.
    {
      start: { kind: 'scramble', moves: '' },
      goal: { kind: 'state', stickers: 'RLBRUFDLB RLDDRDRBL FUUUFFUUU LRFRDDUBD BFRULFLBB LDDRBBFLF' },
      mask: FRONT_FACE,
      provenOptimal: true,
    },
    // Cube 4, bottom right: its front face must show UUF / FFU / UUU.
    {
      start: { kind: 'scramble', moves: '' },
      goal: { kind: 'state', stickers: 'FLLDUBRBR DLBLRULRL UUFFFUUUU RFBRDFDLF DBBBLDBDF DDLRBRUFR' },
      mask: FRONT_FACE,
      provenOptimal: true,
    },
  ],
  moveMode: 'independent',
  // One per cube, in the same order.
  referenceSolutions: [
    "F B R' L U' D'",
    "F B R' L U' D'",
    "R B L U' R' F'",
    "R' L U F B2 R'",
  ],
  provenance: {
    cubes: {
      source: 'constructed',
      note: 'The picture is drawn in scripts/mosaic-recipe.ts around the four front centres, which cannot move and so stay green. Each goal is a whole cube that shows its quarter of the picture on the front face, built by cubeShowingFace in src/cube3x3/faces.ts with seeds 60 to 63; the mask counts the front face only. Every cube starts solved.',
      verifiedBy: 'validate: real cubes, and each counts stickers on the face it shows. test: the four front faces are the picture, and each goal is what the recipe builds (problems.test.ts)',
    },
    reference: {
      source: 'search',
      note: 'findShortestSolution for each cube, counting only the front face, with a depth cap of 7 (scripts/mosaic-recipe.ts). It found a 6-move solution for every cube, so the solver was not needed.',
      verifiedBy: 'validate: each reference takes its cube to its goal, and the search finds nothing shorter for any of them. test: equal to the search output (problems.test.ts)',
    },
  },
  hints: {
    nudge:
      'The centre of a face never moves, so the four green centres are fixed points of the picture: they are the two eyes and the two ends of the mouth. The picture has to be built around them.',
    firstSteps:
      'Start with the two top cubes, which need the same thing: all eight stickers around the green centre yellow. Yellow is the colour of the top face, so its four corners and four edges have to come round to the front, each with its yellow side forward. The other faces do not matter, which leaves a lot of freedom.',
    explanation:
      'Each cube takes six moves, and none can be done in fewer. On the two bottom cubes, two of the stickers around the centre are green in the picture, as they are at the start, so only six stickers there have to become yellow.',
  },
};

export default problem;
