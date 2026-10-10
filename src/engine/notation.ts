/**
 * Standard move notation: a face letter (U D L R F B), optionally followed by
 * ' (counterclockwise) or 2 (half turn). Moves are separated by whitespace.
 */
import { FACES, OPPOSITE_FACE, type Face, type Move, type Turns } from './types';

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

const MIRROR_FACE: Record<Face, Face> = { R: 'L', L: 'R', U: 'U', D: 'D', F: 'F', B: 'B' };

/**
 * The left-right mirror image of a sequence: what the sequence looks like in a
 * mirror standing beside the cube. R and L trade places and every turn goes
 * the other way round (R -> L', L -> R', U -> U', D -> D', F -> F', B -> B').
 * A half turn stays a half turn.
 */
export function mirror(moves: string): string {
  return formatMoves(parseMoves(moves).map((move) => ({ face: MIRROR_FACE[move.face], turns: (4 - move.turns) as Turns })));
}

/**
 * How many moves a sequence counts as. This is the half-turn metric: R, R' and
 * R2 each count 1. A run of consecutive turns of the same face counts 1 in
 * total, however long it is and even if it cancels out, because it is one visit
 * to that face ("R R" is one move, like "R2").
 *
 *   R R -> 1     R2 R -> 1     R U R -> 3     R R' -> 1
 *
 * Stored reference solutions never repeat a face twice in a row, so for them
 * this is simply the number of turns.
 */
export function countMoves(moves: string | readonly Move[]): number {
  const list = toMoves(moves);
  let count = 0;
  for (let i = 0; i < list.length; i++) {
    if (i === 0 || list[i].face !== list[i - 1].face) count++;
  }
  return count;
}

/**
 * The shortest way to write a sequence without changing what it does, using
 * only two facts: turns of the same face add up (R R -> R2, R R2 -> R',
 * R R' -> nothing), and opposite faces do not disturb each other, so a turn can
 * be merged across turns of the opposite face (R L R' -> L).
 *
 * One pass is enough: the result is kept fully merged as each turn is added, so
 * simplifying it again changes nothing.
 */
export function simplifyMoves(moves: readonly Move[]): Move[] {
  const result: Move[] = [];
  for (const move of moves) {
    // The earlier turn this one merges with: the previous turn if it is the same
    // face, or the one before that if only the opposite face lies in between.
    let at = result.length - 1;
    if (at >= 1 && result[at].face === OPPOSITE_FACE[move.face] && result[at - 1].face === move.face) at -= 1;

    if (at < 0 || result[at].face !== move.face) {
      result.push(move);
      continue;
    }
    const turns = (result[at].turns + move.turns) % 4;
    if (turns === 0) result.splice(at, 1);
    else result[at] = { face: move.face, turns: turns as Turns };
  }
  return result;
}

/** simplifyMoves for notation: "R L R'" -> "L". */
export function simplify(moves: string): string {
  return formatMoves(simplifyMoves(parseMoves(moves)));
}

/**
 * Where each face ends up when the whole cube is turned upside down about the
 * axis through the front and back faces (the rotation written "z2"): top and
 * bottom swap, right and left swap, front and back stay.
 */
export const Z2_RELABEL: Record<Face, Face> = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'F', B: 'B' };

/**
 * Rewrite a sequence for a cube held in a different orientation. Each turn
 * keeps its direction and amount; only its face letter changes, following
 * `faceMap`. The map must describe a whole-cube rotation (such as Z2_RELABEL),
 * not a mirror image, or directions would have to flip as well.
 */
export function relabelMoves(moves: string, faceMap: Record<Face, Face>): string {
  return formatMoves(parseMoves(moves).map((move) => ({ face: faceMap[move.face], turns: move.turns })));
}

/**
 * A commutator: do A, do B, undo A, undo B. If A and B disturb almost entirely
 * different pieces, nearly everything they do is undone again, and only the few
 * pieces both of them touch end up moved. With a setup S it becomes
 * S A B A' B' S': S brings the pieces to where the commutator acts, and S' puts
 * everything back afterwards.
 *
 * The parts are joined as they are, with no merging at the joins, so the result
 * really is those six pieces in order.
 */
export function commutator(a: string, b: string, setup = ''): string {
  const parts = [setup, a, b, invert(a), invert(b), invert(setup)];
  return parts.filter((part) => part.trim().length > 0).join(' ');
}

/** All 18 moves, grouped by face in the order U D L R F B. */
export const ALL_MOVES: readonly Move[] = (['U', 'D', 'L', 'R', 'F', 'B'] as const).flatMap((face) =>
  ([1, 3, 2] as const).map((turns) => ({ face, turns })),
);
