/**
 * The bridge from the 3x3 engine to the shared puzzle core.
 *
 * The 3x3 engine keeps its own vocabulary (54 stickers, six faces, face turns
 * only). Underneath, the cube itself is the one the core builds from its
 * description: this file holds that cube and translates a face turn into the
 * core's kind of move.
 */
import type { PuzzleMove } from '../core/frame';
import { cubeFrame } from '../core/puzzles/cubeFrames';
import { CUBE_AXES } from '../core/shapes/cube';
import type { Face, Move } from './types';

const SIZE = 3;
/** Quarter turns in a full turn of a face. */
const FULL_TURN = 4;

/**
 * The 3x3 as the core builds it: its frame, which is the layers, the sticker
 * places and how turns carry them. Its sticker order is the engine's. (The
 * engine works on stickers, so it has no use for the core's pieces and does not
 * load them.)
 */
export const CORE_CUBE = cubeFrame(SIZE);

interface FaceLayer {
  readonly axis: number;
  /** The layer of that axis this face is: the last one at the positive end, the first at the negative end. */
  readonly layer: number;
  readonly positive: boolean;
}

const FACE_LAYER = Object.fromEntries(
  CUBE_AXES.flatMap((axis, index) => [
    [axis.positive, { axis: index, layer: SIZE - 1, positive: true }],
    [axis.negative, { axis: index, layer: 0, positive: false }],
  ]),
) as Record<Face, FaceLayer>;

/**
 * A face turn as a move of the core. The core counts turns clockwise as seen
 * from the positive end of the axis (the R, U and F side). L, D and B are
 * turned clockwise as seen from their own side, which is the other way round.
 */
export function toCoreMove(move: Move): PuzzleMove {
  const { axis, layer, positive } = FACE_LAYER[move.face];
  return { axis, from: layer, to: layer, turns: positive ? move.turns : FULL_TURN - move.turns };
}
