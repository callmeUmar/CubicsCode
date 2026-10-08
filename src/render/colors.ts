import type { Color, Face } from '../engine';

export type ColorName = 'white' | 'yellow' | 'green' | 'blue' | 'red' | 'orange';

export const COLOR_HEX: Record<ColorName, string> = {
  white: '#f8f9fa',
  yellow: '#f5d312',
  green: '#1f9d4c',
  blue: '#1f5fd1',
  red: '#d6282f',
  orange: '#f57f17',
};

/**
 * The standard colour scheme as it is usually described: white on top, green
 * in front, red on the right (so yellow underneath, blue behind, orange left).
 */
export const STANDARD_SCHEME: Record<Face, ColorName> = {
  U: 'white',
  F: 'green',
  R: 'red',
  D: 'yellow',
  B: 'blue',
  L: 'orange',
};

/**
 * The colour of each face in this app: the standard scheme with the whole cube
 * turned upside down about the front-back axis (z2). White is on the bottom,
 * where the first layer is built, and yellow is on top, where last-layer
 * algorithms act. Green stays in front, and red and orange change sides too:
 * swapping only top and bottom would give a mirror-image cube that no real
 * cube matches. A test checks this table against the standard scheme.
 */
export const COLOR_NAMES: Record<Color, ColorName> = {
  U: 'yellow',
  D: 'white',
  F: 'green',
  B: 'blue',
  R: 'orange',
  L: 'red',
};

/** Sticker colours, shared by the 3D cube and the flat pictures. */
export const STICKER_COLORS: Record<Color, string> = {
  U: COLOR_HEX[COLOR_NAMES.U],
  R: COLOR_HEX[COLOR_NAMES.R],
  F: COLOR_HEX[COLOR_NAMES.F],
  D: COLOR_HEX[COLOR_NAMES.D],
  L: COLOR_HEX[COLOR_NAMES.L],
  B: COLOR_HEX[COLOR_NAMES.B],
};

/** Colour of "don't care" stickers in the goal picture. */
export const MASKED_COLOR = '#8b9099';
