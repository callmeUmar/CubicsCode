/**
 * TEST ORACLE. FROZEN. Do not edit, and never import this from app code.
 *
 * This is src/engine/layout.ts exactly as it was at commit 1099209, before the
 * 3x3 engine became a facade over the shared core (Stage 3, Step 1.2). It is
 * kept so that tests can compare the facade and the core against the old,
 * independent derivation. The only change from the original is this notice.
 * It is to be removed, with the owner's approval, at the Wave 1 gate.
 */
/**
 * Where each of the 54 stickers sits.
 *
 * Sticker index = faceIndex * 9 + row * 3 + col, with faces in the order
 * U R F D L B. Unfolded, the numbering looks like this (each face is read row
 * by row as you look straight at it in this net):
 *
 *                 +----------+
 *                 |  0  1  2 |
 *                 |  3  U  5 |
 *                 |  6  7  8 |
 *      +----------+----------+----------+----------+
 *      | 36 37 38 | 18 19 20 |  9 10 11 | 45 46 47 |
 *      | 39  L 41 | 21  F 23 | 12  R 14 | 48  B 50 |
 *      | 42 43 44 | 24 25 26 | 15 16 17 | 51 52 53 |
 *      +----------+----------+----------+----------+
 *                 | 27 28 29 |
 *                 | 30  D 32 |
 *                 | 33 34 35 |
 *                 +----------+
 *
 * This is the same facelet order used by Kociemba-style solvers (and the
 * `cubejs` package), which lets tests cross-check the engine against one.
 *
 * Each sticker also has a place in 3D: the cubie it is glued to and the
 * direction it faces. Axes: +x = right (R), +y = up (U), +z = front (F).
 * Cubie coordinates are -1, 0 or 1 on each axis. The move tables in moves.ts
 * and the 3D renderer are both derived from this one table.
 */
import { FACES, STICKER_COUNT, type Face } from './types';

export type Vec3 = readonly [number, number, number];

/** Outward direction of each face. */
export const FACE_NORMAL: Record<Face, Vec3> = {
  U: [0, 1, 0],
  R: [1, 0, 0],
  F: [0, 0, 1],
  D: [0, -1, 0],
  L: [-1, 0, 0],
  B: [0, 0, -1],
};

/** Cubie position of the sticker at (row, col) on each face of the net above. */
const FACE_GRID: Record<Face, (row: number, col: number) => Vec3> = {
  U: (r, c) => [c - 1, 1, r - 1],
  R: (r, c) => [1, 1 - r, 1 - c],
  F: (r, c) => [c - 1, 1 - r, 1],
  D: (r, c) => [c - 1, -1, 1 - r],
  L: (r, c) => [-1, 1 - r, c - 1],
  B: (r, c) => [1 - c, 1 - r, -1],
};

export interface StickerInfo {
  readonly index: number;
  readonly face: Face;
  readonly row: number;
  readonly col: number;
  /** Position of the cubie this sticker is on. */
  readonly cubie: Vec3;
  /** Direction the sticker faces. */
  readonly normal: Vec3;
}

export function stickerIndex(face: Face, row: number, col: number): number {
  return FACES.indexOf(face) * 9 + row * 3 + col;
}

export const STICKERS: readonly StickerInfo[] = Array.from({ length: STICKER_COUNT }, (_, index) => {
  const face = FACES[Math.floor(index / 9)];
  const row = Math.floor((index % 9) / 3);
  const col = index % 3;
  return { index, face, row, col, cubie: FACE_GRID[face](row, col), normal: FACE_NORMAL[face] };
});

export type PieceKind = 'center' | 'edge' | 'corner';

/** A cubie is a center, edge or corner depending on how many faces it touches. */
export function pieceKind(cubie: Vec3): PieceKind {
  const touching = cubie.filter((v) => v !== 0).length;
  return touching === 1 ? 'center' : touching === 2 ? 'edge' : 'corner';
}

/** True if the cubie lies in the layer that turns with `face`. */
export function inLayer(cubie: Vec3, face: Face): boolean {
  const n = FACE_NORMAL[face];
  return cubie[0] * n[0] + cubie[1] * n[1] + cubie[2] * n[2] === 1;
}

/** Indices of the six centre stickers. */
export const CENTER_INDICES: readonly number[] = FACES.map((face) => stickerIndex(face, 1, 1));
