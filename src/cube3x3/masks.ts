/**
 * Masks for partial goals on the 3x3 cube, written in terms of pieces.
 *
 * A mask says which stickers count. The engine's own helpers describe a cross
 * or a whole layer; the goals here need finer shapes: "these particular pieces",
 * or "only the stickers on this face". The six centres always count, as in the
 * engine's masks.
 *
 * The named groups follow the layer convention: the first layer is the bottom
 * (D, white) and the last layer is the top (U, yellow).
 */
import { STICKERS, pieceKind, type Face, type Mask } from '../engine';
import { CORNER_NAMES, CORNER_SLOTS, EDGE_NAMES, EDGE_SLOTS, cornerIndex, edgeIndex } from './cubies';

/** The four edges of the bottom layer: the white cross. */
export const CROSS = ['DF', 'DR', 'DB', 'DL'] as const;
/** The four corners of the bottom layer. */
export const FIRST_LAYER_CORNERS = ['DFR', 'DLF', 'DBL', 'DRB'] as const;
/** The whole bottom layer. */
export const FIRST_LAYER = [...CROSS, ...FIRST_LAYER_CORNERS] as const;
/** The four edges of the middle layer. */
export const MIDDLE_EDGES = ['FR', 'FL', 'BL', 'BR'] as const;
/** The bottom and middle layers together. */
export const FIRST_TWO_LAYERS = [...FIRST_LAYER, ...MIDDLE_EDGES] as const;

const CENTERS: readonly number[] = STICKERS.filter((s) => pieceKind(s.cubie) === 'center').map((s) => s.index);

function maskOf(stickers: Iterable<number>): Mask {
  const counted = new Set<number>([...CENTERS, ...stickers]);
  return STICKERS.map((s) => counted.has(s.index));
}

/** The sticker indices of a piece, named by its faces in any order. */
export function stickersOfPiece(name: string): readonly number[] {
  return name.length === 3 ? CORNER_SLOTS[cornerIndex(name)].stickers : EDGE_SLOTS[edgeIndex(name)].stickers;
}

/** Every sticker of each named piece (and the six centres). Pieces are named by their faces, e.g. "DF", "DFR". */
export function piecesMask(pieces: readonly string[]): Mask {
  return maskOf(pieces.flatMap(stickersOfPiece));
}

/**
 * The stickers on one face that belong to its edges, its corners, or both (and
 * the six centres). The other stickers of those pieces, on the neighbouring
 * faces, do not count: this asks what a face shows, not where pieces are.
 */
export function faceMask(face: Face, parts: readonly ('edges' | 'corners')[]): Mask {
  const wanted = parts.map((part) => (part === 'edges' ? 'edge' : 'corner'));
  return maskOf(
    STICKERS.filter((s) => s.face === face && wanted.includes(pieceKind(s.cubie) as 'edge' | 'corner')).map((s) => s.index),
  );
}

/** A mask that counts every sticker any of the given masks counts. */
export function combineMasks(...masks: readonly Mask[]): Mask {
  return STICKERS.map((s) => masks.some((mask) => mask[s.index]));
}

/** The pieces that have at least one sticker counted by a mask (centres aside). */
export function piecesTouchedBy(mask: Mask): string[] {
  const touched = (slots: typeof CORNER_SLOTS, names: readonly string[]) =>
    names.filter((_, i) => slots[i].stickers.some((sticker) => mask[sticker]));
  return [...touched(CORNER_SLOTS, CORNER_NAMES), ...touched(EDGE_SLOTS, EDGE_NAMES)];
}
