/**
 * Seeded scrambles: the same (length, seed) always gives the same sequence.
 */
import { FACES, OPPOSITE_FACE, type Face, type Move, type Turns } from './types';
import { formatMoves } from './notation';

/** Small deterministic random number generator (mulberry32). Returns values in [0, 1). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A scramble of `length` face turns in notation. No move repeats the previous
 * face, and a face is not turned again after only its opposite face (so
 * nothing like "R R'" or "R L R" that would cancel or merge).
 *
 * With `faces`, only those faces are turned (at least two are needed). Leaving
 * it out uses all six, and gives the same scrambles as before the option existed.
 */
export function randomScramble(length: number, seed: number, faces: readonly Face[] = FACES): string {
  if (length > 1 && new Set(faces).size < 2) throw new Error('A scramble needs at least two different faces.');
  const random = seededRandom(seed);
  const moves: Move[] = [];
  while (moves.length < length) {
    const face = faces[Math.floor(random() * faces.length)];
    const turns = (Math.floor(random() * 3) + 1) as Turns;
    const last = moves[moves.length - 1];
    const beforeLast = moves[moves.length - 2];
    if (last && face === last.face) continue;
    if (last && beforeLast && face === beforeLast.face && last.face === OPPOSITE_FACE[face]) continue;
    moves.push({ face, turns });
  }
  return formatMoves(moves);
}
