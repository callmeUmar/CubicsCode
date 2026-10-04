/**
 * Masks say which stickers count when checking a goal. Stickers that do not
 * count are "don't care" and are drawn grey in the goal picture.
 */
import { STICKER_COUNT, type Face, type Mask } from './types';
import { STICKERS, inLayer, pieceKind } from './layout';

/** Every sticker counts. */
export function fullMask(): Mask {
  return new Array<boolean>(STICKER_COUNT).fill(true);
}

/** The four edges of `face` (both stickers of each) plus all six centers. */
export function crossMask(face: Face): Mask {
  return STICKERS.map((s) => {
    const kind = pieceKind(s.cubie);
    return kind === 'center' || (kind === 'edge' && inLayer(s.cubie, face));
  });
}

/** Every sticker on the nine cubies of `face`'s layer, plus all six centers. */
export function layerMask(face: Face): Mask {
  return STICKERS.map((s) => pieceKind(s.cubie) === 'center' || inLayer(s.cubie, face));
}

/**
 * Write a mask by hand: 54 characters in sticker order, "." for don't care and
 * any other character for a sticker that counts. Whitespace is ignored.
 */
export function maskFromString(text: string): Mask {
  const chars = text.replace(/\s+/g, '').split('');
  if (chars.length !== STICKER_COUNT) {
    throw new Error(`A mask needs ${STICKER_COUNT} entries, got ${chars.length}.`);
  }
  return chars.map((c) => c !== '.');
}
