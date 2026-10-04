/**
 * Standard move notation: a face letter (U D L R F B), optionally followed by
 * ' (counterclockwise) or 2 (half turn). Moves are separated by whitespace.
 */
import { FACES, type Face, type Move, type Turns } from './types';

const MOVE_PATTERN = /^([URFDLB])(2|'|’)?$/;

/** Parse a string like "R U R' U'" into moves. Throws on anything unrecognised. */
export function parseMoves(text: string): Move[] {
  return text
    .split(/\s+/)
    .filter((token) => token.length > 0)
    .map((token) => {
      const match = MOVE_PATTERN.exec(token);
      if (!match) {
        throw new Error(`Invalid move "${token}". Expected one of ${FACES.join(' ')} with an optional ' or 2.`);
      }
      const turns: Turns = match[2] === undefined ? 1 : match[2] === '2' ? 2 : 3;
      return { face: match[1] as Face, turns };
    });
}

export function formatMove(move: Move): string {
  return move.face + (move.turns === 1 ? '' : move.turns === 2 ? '2' : "'");
}

export function formatMoves(moves: readonly Move[]): string {
  return moves.map(formatMove).join(' ');
}

/** Accept either notation or already-parsed moves. */
export function toMoves(moves: string | readonly Move[]): readonly Move[] {
  return typeof moves === 'string' ? parseMoves(moves) : moves;
}

export function invertMove(move: Move): Move {
  return { face: move.face, turns: (4 - move.turns) as Turns };
}

export function invertMoves(moves: readonly Move[]): Move[] {
  return moves.map(invertMove).reverse();
}

/** The sequence that undoes `moves`: reversed order, each move inverted. */
export function invert(moves: string): string {
  return formatMoves(invertMoves(parseMoves(moves)));
}

/** Length in the half-turn metric: every face turn counts as one, including "2" moves. */
export function countMoves(moves: string | readonly Move[]): number {
  return toMoves(moves).length;
}

/** All 18 moves, grouped by face in the order U D L R F B. */
export const ALL_MOVES: readonly Move[] = (['U', 'D', 'L', 'R', 'F', 'B'] as const).flatMap((face) =>
  ([1, 3, 2] as const).map((turns) => ({ face, turns })),
);
