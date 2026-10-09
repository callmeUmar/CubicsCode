/**
 * How many times a sequence must be repeated before the cube is back where it
 * started, found the plain way: by doing it and counting.
 *
 * src/cube3x3/cycles.ts finds the same number a second, independent way, from
 * how the pieces move. Tests require the two to agree.
 */
import { applyMoves, isSolved, solvedState } from './cube';
import { parseMoves } from './notation';

/**
 * A stop for the loop below. Every sequence does come back, because the cube
 * has finitely many positions, so this only guards against a broken engine.
 */
const REPEAT_LIMIT = 100_000;

/**
 * The smallest number of repeats (at least 1) of `sequence` that takes a
 * solved cube back to solved. A sequence that does nothing has order 1.
 */
export function orderByRepeating(sequence: string): number {
  const moves = parseMoves(sequence);
  let state = solvedState();
  for (let repeats = 1; repeats <= REPEAT_LIMIT; repeats++) {
    state = applyMoves(state, moves);
    if (isSolved(state)) return repeats;
  }
  throw new Error(`"${sequence}" did not return to solved within ${REPEAT_LIMIT} repeats.`);
}
