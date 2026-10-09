/**
 * Pattern checks for the 3x3 cube.
 *
 * A pattern problem's goal is whatever a remembered move sequence produces, and
 * a remembered sequence can be wrong. Each check here states, in plain words,
 * what the named pattern looks like, and tests a cube state against that. The
 * validator runs the check on the goal, so a wrong sequence fails validation
 * instead of quietly becoming a different picture.
 *
 * The checks were written from what each pattern is, before any sequence was
 * run. They must not be loosened to make a sequence pass.
 *
 * This file is specific to the 3x3 cube: it reads faces as 3-by-3 grids.
 */
import {
  FACES,
  FACE_NORMAL,
  OPPOSITE_FACE,
  STICKERS,
  flipAllEdges,
  pieceKind,
  solvedState,
  type Color,
  type CubeState,
  type Face,
  type StickerInfo,
  type Vec3,
} from '../engine';

export interface PatternCheck {
  /** What the pattern looks like, in plain language. This is what the test checks. */
  readonly says: string;
  test(state: CubeState): boolean;
}

// --- Reading a face ---------------------------------------------------------

const stickersOn = (face: Face): StickerInfo[] => STICKERS.filter((s) => s.face === face);
const colorsOf = (state: CubeState, stickers: readonly StickerInfo[]): Color[] => stickers.map((s) => state[s.index]);
const allSame = (colors: readonly Color[]) => colors.every((c) => c === colors[0]);

/** The stickers of a face by the kind of piece they are on. */
function parts(face: Face) {
  const all = stickersOn(face);
  return {
    corners: all.filter((s) => pieceKind(s.cubie) === 'corner'),
    edges: all.filter((s) => pieceKind(s.cubie) === 'edge'),
    outer: all.filter((s) => pieceKind(s.cubie) !== 'center'),
  };
}

/** The colour shared by a face's eight outer stickers, or null if they are not all the same. */
function outerColor(state: CubeState, face: Face): Color | null {
  const colors = colorsOf(state, parts(face).outer);
  return allSame(colors) ? colors[0] : null;
}

const SIDE_FACES: readonly Face[] = ['F', 'R', 'B', 'L'];

/** The colours of one column of a face, top to bottom, as the face is drawn in the net. */
function column(state: CubeState, face: Face, col: number): Color[] {
  return colorsOf(
    state,
    stickersOn(face)
      .filter((s) => s.col === col)
      .sort((a, b) => a.row - b.row),
  );
}

// --- Regions around a corner, for the nested-cube patterns --------------------

/** The eight corners of the cube, as cubie positions. */
const CORNERS: readonly Vec3[] = STICKERS.filter((s) => pieceKind(s.cubie) === 'corner')
  .map((s) => s.cubie)
  .filter((c, i, all) => all.findIndex((other) => other.every((x, k) => x === c[k])) === i);

const facesAt = (corner: Vec3): Face[] =>
  FACES.filter((face) => FACE_NORMAL[face].reduce((sum, n, k) => sum + n * corner[k], 0) === 1);

/**
 * A face seen from one of its corners, split into three nested regions: the
 * corner sticker itself, the other three stickers of the 2x2 block touching that
 * corner (two edges and the centre), and the five remaining stickers, which form
 * an L along the two far sides.
 */
function regionsFrom(corner: Vec3, face: Face) {
  const normal = FACE_NORMAL[face];
  const inPlane = [0, 1, 2].filter((k) => normal[k] === 0);
  const all = stickersOn(face);
  const block = all.filter((s) => inPlane.every((k) => s.cubie[k] !== -corner[k]));
  return {
    cornerSticker: block.filter((s) => pieceKind(s.cubie) === 'corner'),
    restOfBlock: block.filter((s) => pieceKind(s.cubie) !== 'corner'),
    border: all.filter((s) => !block.includes(s)),
  };
}

// --- The checks -------------------------------------------------------------

export const PATTERN_CHECKS = {
  checkerboard: {
    says: "On every face the centre and the four corners show the face's own colour, and the four edge stickers show the colour of the opposite face.",
    test: (state) =>
      FACES.every((face) => {
        const { corners, edges } = parts(face);
        return (
          colorsOf(state, corners).every((c) => c === face) &&
          colorsOf(state, edges).every((c) => c === OPPOSITE_FACE[face])
        );
      }),
  },

  superflip: {
    says: 'Every edge is in its place but flipped, and every corner is solved.',
    test: (state) => {
      const superflip = flipAllEdges(solvedState());
      return state.every((color, i) => color === superflip[i]);
    },
  },

  'six-spots': {
    says: 'On every face the eight outer stickers share one colour, and that colour is different from the centre.',
    test: (state) =>
      FACES.every((face) => {
        const outer = outerColor(state, face);
        return outer !== null && outer !== face;
      }),
  },

  'four-spots': {
    says: 'On every face the eight outer stickers share one colour. On four faces that colour differs from the centre (a spot); the other two faces are opposite each other and fully solved.',
    test: (state) => {
      if (FACES.some((face) => outerColor(state, face) === null)) return false;
      const solid = FACES.filter((face) => outerColor(state, face) === face);
      return solid.length === 2 && OPPOSITE_FACE[solid[0]] === solid[1];
    },
  },

  'cross-on-every-face': {
    says: "On every face the centre and the four edge stickers show the face's own colour (a plus sign), and none of the four corner stickers do.",
    test: (state) =>
      FACES.every((face) => {
        const { corners, edges } = parts(face);
        return (
          colorsOf(state, edges).every((c) => c === face) && colorsOf(state, corners).every((c) => c !== face)
        );
      }),
  },

  'cube-in-a-cube': {
    says: 'Around one corner of the cube, each of the three faces shows a 2x2 block in its own colour (the block touching that corner) and, along its two far sides, an L of five stickers that are all one other colour.',
    test: (state) =>
      CORNERS.some((corner) =>
        facesAt(corner).every((face) => {
          const { cornerSticker, restOfBlock, border } = regionsFrom(corner, face);
          const block = colorsOf(state, [...cornerSticker, ...restOfBlock]);
          const frame = colorsOf(state, border);
          return block.every((c) => c === face) && allSame(frame) && frame[0] !== face;
        }),
      ),
  },

  'cube-in-a-cube-in-a-cube': {
    says: "Around one corner of the cube, each of the three faces shows three nested regions in three different colours: the corner sticker, then the rest of the 2x2 block in the face's own colour, then an L of five stickers along the two far sides.",
    test: (state) =>
      CORNERS.some((corner) =>
        facesAt(corner).every((face) => {
          const { cornerSticker, restOfBlock, border } = regionsFrom(corner, face);
          const [inner] = colorsOf(state, cornerSticker);
          const middle = colorsOf(state, restOfBlock);
          const frame = colorsOf(state, border);
          return (
            middle.every((c) => c === face) &&
            inner !== face &&
            allSame(frame) &&
            frame[0] !== face &&
            frame[0] !== inner
          );
        }),
      ),
  },

  'vertical-stripes': {
    says: "On each of the four side faces the three columns are each a single colour from top to bottom: the middle column in the face's own colour, and the two outer columns in other colours.",
    test: (state) =>
      SIDE_FACES.every((face) => {
        const columns = [0, 1, 2].map((col) => column(state, face, col));
        return (
          columns.every(allSame) && columns[1][0] === face && columns[0][0] !== face && columns[2][0] !== face
        );
      }),
  },
} satisfies Record<string, PatternCheck>;

export type PatternId = keyof typeof PATTERN_CHECKS;

export function isPatternId(value: unknown): value is PatternId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PATTERN_CHECKS, value);
}
