/**
 * Move tables.
 *
 * A face turn is a permutation of the 54 stickers. The six permutations are not
 * written out by hand, and since Stage 3 they are not worked out here either:
 * they are the sticker tables of the 3x3 that the shared core builds from its
 * description (src/core). The core turns a layer by rotating every sticker
 * place in it about the layer's axis and seeing where each one lands.
 *
 * Tables are stored as `source[dest]`: after the move, the sticker at index
 * `dest` is the one that was at index `source[dest]`.
 */
import { stickerTable } from '../core/frame';
import { rotate } from '../core/vectors';
import { CORE_CUBE, toCoreMove } from './core3x3';
import { FACES, type CubeState, type Face, type Move, type Turns } from './types';
import type { Vec3 } from './layout';

/**
 * Rotate a vector by a quarter turn, clockwise as seen from outside `face`.
 * (Clockwise seen from outside is -90 degrees about the outward axis.)
 */
export function rotateQuarter(v: Vec3, face: Face): Vec3 {
  const move = toCoreMove({ face, turns: 1 });
  const [x, y, z] = rotate(CORE_CUBE.rotations.elements[CORE_CUBE.turnRotation[move.axis][move.turns]], v);
  // Adding zero turns a "minus zero" into a plain zero.
  return [x + 0, y + 0, z + 0];
}

function buildTables(): Record<Face, Record<Turns, readonly number[]>> {
  const table = (face: Face, turns: Turns) => Array.from(stickerTable(CORE_CUBE, toCoreMove({ face, turns })));
  const tables = {} as Record<Face, Record<Turns, readonly number[]>>;
  for (const face of FACES) tables[face] = { 1: table(face, 1), 2: table(face, 2), 3: table(face, 3) };
  return tables;
}

/** Permutation table for each of the 18 moves. */
export const MOVE_TABLES = buildTables();

/** Apply a single move, returning a new state. */
export function applyMove(state: CubeState, move: Move): CubeState {
  const source = MOVE_TABLES[move.face][move.turns];
  return source.map((from) => state[from]);
}
