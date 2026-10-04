import type { Color } from '../engine';

/** Sticker colours, shared by the 3D cube and the flat goal picture. */
export const STICKER_COLORS: Record<Color, string> = {
  U: '#f8f9fa', // white
  R: '#d6282f', // red
  F: '#1f9d4c', // green
  D: '#f5d312', // yellow
  L: '#f57f17', // orange
  B: '#1f5fd1', // blue
};

export const COLOR_NAMES: Record<Color, string> = {
  U: 'white',
  R: 'red',
  F: 'green',
  D: 'yellow',
  L: 'orange',
  B: 'blue',
};

/** Colour of "don't care" stickers in the goal picture. */
export const MASKED_COLOR = '#8b9099';
