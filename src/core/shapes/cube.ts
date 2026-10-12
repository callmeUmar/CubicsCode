/**
 * The geometry of a cube with `size` layers each way (2x2, 3x3, 4x4, ...).
 *
 * The grid: piece centres sit at whole numbers. To keep that true for even and
 * odd sizes alike, every coordinate is doubled, so along each axis the centres
 * are at -(size-1), -(size-3), ..., size-1 and the cuts between layers fall on
 * the numbers in between.
 *
 * Sticker order: the six faces in the order U R F D L B, each face row by row
 * as you look straight at it in this net. For size 3 this is exactly the
 * numbering of src/engine/layout.ts (a test compares them).
 *
 *            +---+
 *            | U |
 *        +---+---+---+---+
 *        | L | F | R | B |
 *        +---+---+---+---+
 *            | D |
 *            +---+
 *
 * Colours are named after the face they belong to on the solved cube.
 */
import type { AxisGeometry, PieceGeometry, PuzzleGeometry, StickerSite } from '../geometry';
import { quarterTurn, type Vec3 } from '../vectors';

export const CUBE_FACES = ['U', 'R', 'F', 'D', 'L', 'B'] as const;
export type CubeFace = (typeof CUBE_FACES)[number];

/** Outward direction of each face. */
export const CUBE_FACE_NORMAL: Record<CubeFace, Vec3> = {
  U: [0, 1, 0],
  R: [1, 0, 0],
  F: [0, 0, 1],
  D: [0, -1, 0],
  L: [-1, 0, 0],
  B: [0, 0, -1],
};

/** The three axes, with the face at the positive end and the face at the negative end of each. */
export const CUBE_AXES = [
  { name: 'x', positive: 'R', negative: 'L' },
  { name: 'y', positive: 'U', negative: 'D' },
  { name: 'z', positive: 'F', negative: 'B' },
] as const;

/**
 * The piece centre behind the sticker at (row, col) of each face of the net,
 * for a cube whose outermost coordinate is `edge` = size - 1.
 */
const FACE_GRID: Record<CubeFace, (row: number, col: number, edge: number) => Vec3> = {
  U: (r, c, e) => [2 * c - e, e, 2 * r - e],
  R: (r, c, e) => [e, e - 2 * r, e - 2 * c],
  F: (r, c, e) => [2 * c - e, e - 2 * r, e],
  D: (r, c, e) => [2 * c - e, -e, e - 2 * r],
  L: (r, c, e) => [-e, e - 2 * r, 2 * c - e],
  B: (r, c, e) => [e - 2 * c, e - 2 * r, -e],
};

/** The index of the sticker place at (row, col) of a face, in the order pictures use. */
export function cubeStickerIndex(size: number, face: CubeFace, row: number, col: number): number {
  return CUBE_FACES.indexOf(face) * size * size + row * size + col;
}

export function cubeGeometry(size: number): PuzzleGeometry {
  if (!Number.isInteger(size) || size < 2) throw new Error(`A cube needs at least 2 layers (got ${size}).`);
  const edge = size - 1;

  const sites: StickerSite[] = [];
  for (const face of CUBE_FACES) {
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        sites.push({ position: FACE_GRID[face](row, col, edge), normal: CUBE_FACE_NORMAL[face], face });
      }
    }
  }

  // A piece is any small cube that reaches the surface. It carries one sticker for each face it touches.
  const pieces: PieceGeometry[] = [];
  for (let x = -edge; x <= edge; x += 2) {
    for (let y = -edge; y <= edge; y += 2) {
      for (let z = -edge; z <= edge; z += 2) {
        const home: Vec3 = [x, y, z];
        const stickers = CUBE_FACES.filter((face) => {
          const n = CUBE_FACE_NORMAL[face];
          return n[0] * x + n[1] * y + n[2] * z === edge;
        }).map((face) => ({ normal: CUBE_FACE_NORMAL[face], colour: face }));
        if (stickers.length > 0) pieces.push({ home, stickers });
      }
    }
  }

  // Cuts fall halfway between neighbouring layers.
  const cuts: number[] = [];
  for (let cut = -edge + 1; cut < edge; cut += 2) cuts.push(cut);

  const axes: AxisGeometry[] = CUBE_AXES.map((axis, index) => ({
    name: axis.name,
    direction: CUBE_FACE_NORMAL[axis.positive],
    cuts,
    turnAngle: 90,
    step: quarterTurn(index as 0 | 1 | 2),
  }));

  // What to hold still. With an odd number of layers the six face centres never leave their places when a
  // face or any layer but the middle one turns, so they are held. With an even number there are no such
  // pieces, and one corner is held instead: the one at the left, bottom, back.
  const reference: Vec3[] =
    size % 2 === 1 ? CUBE_FACES.map((face) => CUBE_FACE_NORMAL[face].map((v) => v * edge) as unknown as Vec3) : [[-edge, -edge, -edge]];

  return { pieces, axes, sites, reference };
}
