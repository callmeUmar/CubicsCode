/**
 * TEST ORACLE. FROZEN. Do not edit, and never import this from app code.
 *
 * This is src/engine/moves.ts exactly as it was at commit 1099209, before the
 * 3x3 engine became a facade over the shared core (Stage 3, Step 1.2). It is
 * kept so that tests can compare the facade and the core against the old,
 * independent derivation. The only change from the original is this notice.
 * It is to be removed, with the owner's approval, at the Wave 1 gate.
 */
/**
 * Move tables.
 *
 * A face turn is a permutation of the 54 stickers. Instead of writing the six
 * permutations out by hand, they are derived from the 3D layout: a clockwise
 * quarter turn of a face rotates every sticker in that layer by 90 degrees
 * about the face's axis, and each rotated sticker lands exactly where another
 * sticker used to be.
 *
 * Tables are stored as `source[dest]`: after the move, the sticker at index
 * `dest` is the one that was at index `source[dest]`.
 */
import { FACES, type CubeState, type Face, type Move, type Turns } from './types';
import { STICKERS, inLayer, type Vec3 } from './layout';

/**
 * Rotate a vector by a quarter turn, clockwise as seen from outside `face`.
 * (Clockwise seen from outside is -90 degrees about the outward axis.)
 */
export function rotateQuarter([x, y, z]: Vec3, face: Face): Vec3 {
  switch (face) {
    case 'R':
      return [x, z, -y];
    case 'L':
      return [x, -z, y];
    case 'U':
      return [-z, y, x];
    case 'D':
      return [z, y, -x];
    case 'F':
      return [y, -x, z];
    case 'B':
      return [-y, x, z];
  }
}

/** One number per (cubie, normal) pair, used to find the sticker at a 3D spot. */
function spotKey(cubie: Vec3, normal: Vec3): number {
  const pack = ([x, y, z]: Vec3) => (x + 1) * 9 + (y + 1) * 3 + (z + 1);
  return pack(cubie) * 27 + pack(normal);
}

const INDEX_AT_SPOT = new Map(STICKERS.map((s) => [spotKey(s.cubie, s.normal), s.index]));

function buildQuarterTurn(face: Face): number[] {
  const source = STICKERS.map((s) => s.index);
  for (const s of STICKERS) {
    if (!inLayer(s.cubie, face)) continue;
    const dest = INDEX_AT_SPOT.get(spotKey(rotateQuarter(s.cubie, face), rotateQuarter(s.normal, face)));
    if (dest === undefined) throw new Error(`No sticker found after turning ${face}`);
    source[dest] = s.index;
  }
  return source;
}

function compose(first: readonly number[], second: readonly number[]): number[] {
  // Applying `first` then `second`: the sticker ending at i came from first[second[i]].
  return second.map((i) => first[i]);
}

function buildTables(): Record<Face, Record<Turns, readonly number[]>> {
  const tables = {} as Record<Face, Record<Turns, readonly number[]>>;
  for (const face of FACES) {
    const quarter = buildQuarterTurn(face);
    const half = compose(quarter, quarter);
    tables[face] = { 1: quarter, 2: half, 3: compose(half, quarter) };
  }
  return tables;
}

/** Permutation table for each of the 18 moves. */
export const MOVE_TABLES = buildTables();

/** Apply a single move, returning a new state. */
export function applyMove(state: CubeState, move: Move): CubeState {
  const source = MOVE_TABLES[move.face][move.turns];
  return source.map((from) => state[from]);
}
