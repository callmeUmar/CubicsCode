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
 * Cubie coordinates are -1, 0 or 1 on each axis.
 *
 * None of this is written out here any more. The numbering and the places are
 * those of the 3x3 that the shared core builds (src/core/shapes/cube.ts, whose
 * sticker order for a cube of any size is the one drawn above). This file hands
 * them on in the 3x3 engine's own terms.
 */
import { CUBE_FACE_NORMAL, cubeStickerIndex } from '../core/shapes/cube';
import { CORE_CUBE } from './core3x3';
import { FACES, STICKER_COUNT, type Face } from './types';

export type Vec3 = readonly [number, number, number];

/** Outward direction of each face. */
export const FACE_NORMAL: Record<Face, Vec3> = CUBE_FACE_NORMAL;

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
  return cubeStickerIndex(3, face, row, col);
}

if (CORE_CUBE.sites.length !== STICKER_COUNT) throw new Error('The core 3x3 does not have 54 sticker places.');

/** The core measures in half cubies, so that cubes with an even number of layers also sit on whole numbers. */
const halved = ([x, y, z]: Vec3): Vec3 => [x / 2, y / 2, z / 2];

export const STICKERS: readonly StickerInfo[] = CORE_CUBE.sites.map((site, index) => ({
  index,
  face: site.face as Face,
  row: Math.floor((index % 9) / 3),
  col: index % 3,
  cubie: halved(site.position),
  normal: site.normal,
}));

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
