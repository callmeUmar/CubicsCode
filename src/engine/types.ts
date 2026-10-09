/**
 * Core types for the 3x3 cube engine.
 *
 * The cube is held in the standard orientation: white on top (U), green in
 * front (F). Centers never move, so a face and the colour of its centre are the
 * same thing, and colours are named after their home face.
 */

/** The six faces, in the order their stickers are stored in a CubeState. */
export const FACES = ['U', 'R', 'F', 'D', 'L', 'B'] as const;

export type Face = (typeof FACES)[number];

/** A sticker colour, named after the face it belongs to on a solved cube. */
export type Color = Face;

/**
 * 54 stickers: 6 faces x 9, in FACES order, each face row by row.
 * See layout.ts for the exact position of every index.
 */
export type CubeState = readonly Color[];

/** Number of clockwise quarter turns: 1 = "R", 2 = "R2", 3 = "R'". */
export type Turns = 1 | 2 | 3;

export interface Move {
  readonly face: Face;
  readonly turns: Turns;
}

/**
 * 54 booleans, parallel to CubeState. `true` means the sticker counts when
 * comparing against a goal; `false` means "don't care".
 */
export type Mask = readonly boolean[];

export const STICKER_COUNT = 54;

/** The face on the other side of the cube. Opposite faces share no pieces. */
export const OPPOSITE_FACE: Record<Face, Face> = { U: 'D', D: 'U', L: 'R', R: 'L', F: 'B', B: 'F' };
