/**
 * What a shape hands to the model.
 *
 * A puzzle is described by its shape (for example "a cube with four layers").
 * A shape module turns that into the plain facts below: where each piece sits
 * and what colours it carries, and how the layers are cut and turn. The model
 * (model.ts) is built from these facts alone and knows nothing about cubes.
 *
 * Everything here is data. Positions are whole numbers on a grid chosen by the
 * shape module.
 */
import type { Mat3, Vec3 } from './vectors';

/** One coloured face of a piece, as it is on the solved puzzle. */
export interface StickerGeometry {
  /** The direction the sticker faces. */
  readonly normal: Vec3;
  readonly colour: string;
}

export interface PieceGeometry {
  /** Where the piece sits on the solved puzzle. */
  readonly home: Vec3;
  readonly stickers: readonly StickerGeometry[];
}

/** One direction along which the puzzle is cut into layers that turn. */
export interface AxisGeometry {
  readonly name: string;
  readonly direction: Vec3;
  /**
   * The cuts along the axis, from the negative end to the positive end. A piece
   * is in layer 0 if it is below every cut, in layer 1 if it is above the first
   * cut only, and so on. "Below" and "above" compare `direction · position`
   * with the cut.
   */
  readonly cuts: readonly number[];
  /** The angle of one step of a turn, in degrees. */
  readonly turnAngle: number;
  /** One step of a turn, clockwise as seen from the positive end. */
  readonly step: Mat3;
}

/** One place where a sticker can be. The picture of a state lists these in order. */
export interface StickerSite {
  readonly position: Vec3;
  readonly normal: Vec3;
  /** The name of the face of the puzzle this place is on. */
  readonly face: string;
}

export interface PuzzleGeometry {
  readonly pieces: readonly PieceGeometry[];
  readonly axes: readonly AxisGeometry[];
  /** Every sticker place, in the order pictures use. */
  readonly sites: readonly StickerSite[];
  /**
   * The homes of the pieces to hold still when the puzzle is studied or solved,
   * so that turning the whole puzzle in space does not count as a change. On a
   * cube with an odd number of layers these are the six face centres; on one
   * with an even number, where nothing stays put, one corner.
   */
  readonly reference: readonly Vec3[];
}
