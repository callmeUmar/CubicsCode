/**
 * Counting moves: the block turn metric.
 *
 * One move is one block of neighbouring layers of one axis, turned together by
 * any amount. A face turn, a wide turn and a single inner layer each count 1.
 * Turning every layer of an axis is a turn of the whole puzzle and counts 0.
 *
 * On a 2x2, and on a 3x3 turned by its faces only, this is the half-turn
 * metric the 3x3 track has always used.
 *
 * As there, a run of consecutive turns of the same block counts 1 in total,
 * however long it is and even if it cancels out: it is one visit to that block.
 * A turn of the whole puzzle ends a run, because after it the same layers hold
 * different pieces.
 */
import { isWholeTurn, type PuzzleFrame, type PuzzleMove } from './frame';

/** True if two moves turn the same block of layers (by any amounts). */
export function sameBlock(a: PuzzleMove, b: PuzzleMove): boolean {
  return a.axis === b.axis && a.from === b.from && a.to === b.to;
}

/** How many moves a sequence counts as, in the block turn metric. */
export function countMoves(puzzle: PuzzleFrame, moves: readonly PuzzleMove[]): number {
  let count = 0;
  moves.forEach((move, i) => {
    if (isWholeTurn(puzzle, move)) return;
    if (i === 0 || !sameBlock(move, moves[i - 1])) count++;
  });
  return count;
}

/**
 * The same sequence with every run of turns of one block merged into a single
 * turn, and runs that cancel out removed. Does exactly what the original does.
 */
export function simplifyMoves(puzzle: PuzzleFrame, moves: readonly PuzzleMove[]): PuzzleMove[] {
  const out: PuzzleMove[] = [];
  for (const move of moves) {
    const last = out[out.length - 1];
    if (!last || !sameBlock(last, move)) {
      out.push(move);
      continue;
    }
    // Removing a run that cancels may bring two turns of one block together; they are merged in their turn.
    out.pop();
    const turns = (last.turns + move.turns) % puzzle.axes[move.axis].order;
    if (turns !== 0) out.push({ ...move, turns });
  }
  return out;
}
