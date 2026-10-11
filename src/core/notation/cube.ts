/**
 * Move notation for cubes of any size.
 *
 * Face turns, outer blocks and whole-cube turns are written as the WCA
 * Regulations define them (Article 12a, version of April 1, 2026):
 *
 *   12a1)  Face Moves (outer slice): F, B, R, L, U, D clockwise 90 degrees;
 *          F', B', ... counter-clockwise; F2, B2, ... 180 degrees.
 *   12a2)  Outer Block Moves (outer slice with adjacent inner slices). n is the
 *          total number of slices to move, which must be in the range
 *          1 < n < N (where N is the number of layers in the puzzle). n may
 *          also be omitted, for an implicit value of n = 2 slices.
 *          nFw, nBw, nRw, nLw, nUw, nDw, with ' and 2 as above.
 *   12a4)  Rotations (entire puzzle): x (same direction as R or L'),
 *          y (same direction as U or D'), z (same direction as F or B').
 *
 * "Clockwise" is as seen looking at that face from outside.
 *
 * The Regulations have no way to write one inner layer on its own, which is
 * what dragging an inner layer does. For that there is one extension (the same
 * spelling the cubing.js library uses):
 *
 *   2R      the second layer in from the right, alone; 3R the third; and so on
 *   2-3Rw   the block of layers 2 to 3 counted in from the right
 *
 * Several spellings can mean the same move ("2Rw" and "Rw"; on a 4x4, "3R" and
 * "2L'"). Parsing accepts them all. Formatting always gives one canonical
 * spelling:
 *
 *   - a block that touches a face is named from that face ("R", "Rw", "3Rw");
 *   - an inner layer or inner block is named from the face it is nearer to,
 *     and from R, U or F when it is exactly in the middle;
 *   - a two-layer outer block is written without its 2 ("Rw", not "2Rw");
 *   - a turn of every layer is written as a rotation (x, y, z).
 */
import type { PuzzleMove } from '../frame';
import { CUBE_AXES } from '../shapes/cube';

export interface Notation {
  /** Parse moves separated by spaces. Throws on anything that is not a move of this puzzle. */
  parse(text: string): PuzzleMove[];
  /** The canonical spelling of one move. */
  formatMove(move: PuzzleMove): string;
  /** The canonical spelling of a sequence, moves separated by single spaces. */
  format(moves: readonly PuzzleMove[]): string;
}

/** Quarter turns in a full turn of a cube layer. */
const ORDER = 4;

const FACE_END = new Map<string, { axis: number; positive: boolean }>(
  CUBE_AXES.flatMap((axis, index) => [
    [axis.positive, { axis: index, positive: true }],
    [axis.negative, { axis: index, positive: false }],
  ]),
);
const ROTATION_AXIS = new Map<string, number>(CUBE_AXES.map((axis, index) => [axis.name, index]));

const BLOCK_PATTERN = /^(?:([1-9]\d*)(?:-([1-9]\d*))?)?([URFDLB])(w)?(2|'|’)?$/;
const ROTATION_PATTERN = /^([xyz])(2|'|’)?$/;

const turnsOf = (suffix: string | undefined) => (suffix === undefined ? 1 : suffix === '2' ? 2 : 3);
const suffixOf = (turns: number) => (turns === 1 ? '' : turns === 2 ? '2' : "'");

/** The notation of the cube with `size` layers each way. */
export function cubeNotation(size: number): Notation {
  const label = `${size}x${size}`;

  const fail = (token: string, why: string): never => {
    throw new Error(`Invalid move "${token}" on the ${label}: ${why}`);
  };

  /** Layers `shallow` to `deep`, counted in from a face (1 is the face itself), as a move. */
  const block = (face: string, shallow: number, deep: number, turns: number): PuzzleMove => {
    const end = FACE_END.get(face)!;
    return end.positive
      ? { axis: end.axis, from: size - deep, to: size - shallow, turns }
      : { axis: end.axis, from: shallow - 1, to: deep - 1, turns: ORDER - turns };
  };

  const parseToken = (token: string): PuzzleMove => {
    const rotation = ROTATION_PATTERN.exec(token);
    if (rotation) return { axis: ROTATION_AXIS.get(rotation[1])!, from: 0, to: size - 1, turns: turnsOf(rotation[2]) };

    const match = BLOCK_PATTERN.exec(token);
    if (!match) {
      return fail(token, "expected a face (U D L R F B), optionally with a layer number, w for a wide turn, and ' or 2; or a rotation x, y or z.");
    }
    const [, first, second, face, wide, suffix] = match;
    const turns = turnsOf(suffix);
    if (first === undefined) {
      if (!wide) return block(face, 1, 1, turns);
      if (size <= 2) return fail(token, `a wide turn moves 2 or more layers and must leave at least one still, so the ${label} has none.`);
      return block(face, 1, 2, turns);
    }
    const a = Number(first);
    if (second === undefined) {
      if (wide) {
        if (a <= 1 || a >= size) return fail(token, `a wide turn moves more than 1 and fewer than ${size} layers.`);
        return block(face, 1, a, turns);
      }
      if (a < 2 || a > size - 1) return fail(token, `a single inner layer is numbered from 2 to ${size - 1}, counted in from the face.`);
      return block(face, a, a, turns);
    }
    const b = Number(second);
    if (!wide) return fail(token, 'a range of layers is written with w, as in 2-3Rw.');
    if (a < 2 || b > size - 1 || a >= b) return fail(token, `a range of inner layers runs from 2 up to ${size - 1} at most, smaller number first.`);
    return block(face, a, b, turns);
  };

  const formatMove = (move: PuzzleMove): string => {
    const axis = CUBE_AXES[move.axis];
    const valid =
      axis !== undefined &&
      Number.isInteger(move.from) &&
      Number.isInteger(move.to) &&
      move.from >= 0 &&
      move.from <= move.to &&
      move.to < size &&
      Number.isInteger(move.turns) &&
      move.turns >= 1 &&
      move.turns < ORDER;
    if (!valid) throw new Error(`Not a move of the ${label}: ${JSON.stringify(move)}`);

    if (move.from === 0 && move.to === size - 1) return axis.name + suffixOf(move.turns);

    // Layers left untouched on the positive side and on the negative side of the block.
    const beyond = size - 1 - move.to;
    const before = move.from;
    const fromPositive = beyond <= before;
    const face = fromPositive ? axis.positive : axis.negative;
    const suffix = suffixOf(fromPositive ? move.turns : ORDER - move.turns);
    const shallow = (fromPositive ? beyond : before) + 1;
    const deep = fromPositive ? size - move.from : move.to + 1;

    if (shallow === 1) {
      const width = deep;
      return (width === 1 ? face : width === 2 ? `${face}w` : `${width}${face}w`) + suffix;
    }
    return (shallow === deep ? `${shallow}${face}` : `${shallow}-${deep}${face}w`) + suffix;
  };

  return {
    parse: (text) =>
      text
        .split(/\s+/)
        .filter((token) => token.length > 0)
        .map(parseToken),
    formatMove,
    format: (moves) => moves.map(formatMove).join(' '),
  };
}
