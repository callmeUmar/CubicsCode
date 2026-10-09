/**
 * The 3x3 cube as pieces instead of stickers.
 *
 * A sticker state says what colour is at each of 54 places. A cubie state says
 * which of the 8 corner pieces and 12 edge pieces sits in each position, and
 * how it is turned there. The two say the same thing for any real cube, and
 * converting from stickers to cubies is also where a sticker picture that no
 * physical cube could show gets rejected.
 *
 * Positions and pieces are named by the faces they touch, a corner as three
 * letters and an edge as two ("URF" is the corner where the top, right and
 * front faces meet). A piece is named after the position it occupies on a
 * solved cube.
 *
 * How a piece is turned is measured against one reference sticker per piece
 * and per position:
 *
 *  - Corners: the sticker on the top or bottom face. Twist 0 means the piece's
 *    top/bottom-coloured sticker faces up or down. Twist 1 means the piece has
 *    been turned one step clockwise from there (looking at the corner from
 *    outside), twist 2 two steps.
 *  - Edges: the top/bottom sticker for the eight edges of the top and bottom
 *    layers, and the front/back sticker for the four edges of the middle layer.
 *    Flip 0 means the piece's reference sticker is on the position's reference
 *    place; flip 1 means the edge is the other way round.
 *
 * In every name the reference face comes first, and corner names list their
 * faces clockwise.
 */
import { FACES, FACE_NORMAL, STICKERS, STICKER_COUNT, solvedState, type Color, type CubeState, type Face } from '../engine';

export const CORNER_NAMES = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'] as const;
export const EDGE_NAMES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'] as const;

export type CornerName = (typeof CORNER_NAMES)[number];
export type EdgeName = (typeof EDGE_NAMES)[number];

export type Twist = 0 | 1 | 2;
export type Flip = 0 | 1;

export interface CornerCubie {
  /** Which corner piece is here, as an index into CORNER_NAMES. */
  readonly piece: number;
  readonly twist: Twist;
}

export interface EdgeCubie {
  /** Which edge piece is here, as an index into EDGE_NAMES. */
  readonly piece: number;
  readonly flip: Flip;
}

/** The pieces at each position: `corners[i]` is what sits at CORNER_NAMES[i], and likewise for edges. */
export interface CubieState {
  readonly corners: readonly CornerCubie[];
  readonly edges: readonly EdgeCubie[];
}

/** One position: its faces in name order, and the sticker index on each of those faces. */
interface Slot {
  readonly name: string;
  readonly faces: readonly Face[];
  readonly stickers: readonly number[];
}

function slotFor(name: string): Slot {
  const faces = [...name] as Face[];
  const cubie = [0, 1, 2].map((k) => faces.reduce((sum, face) => sum + FACE_NORMAL[face][k], 0));
  const stickers = faces.map(
    (face) => STICKERS.find((s) => s.face === face && s.cubie.every((x, k) => x === cubie[k]))!.index,
  );
  return { name, faces, stickers };
}

export const CORNER_SLOTS: readonly Slot[] = CORNER_NAMES.map(slotFor);
export const EDGE_SLOTS: readonly Slot[] = EDGE_NAMES.map(slotFor);

const CENTERS: readonly { face: Face; sticker: number }[] = FACES.map((face) => ({
  face,
  sticker: STICKERS.find((s) => s.face === face && s.row === 1 && s.col === 1)!.index,
}));

const sameLetters = (a: string, b: string) => a.length === b.length && [...a].sort().join('') === [...b].sort().join('');

/** The index of a corner position or piece, from its name in any letter order ("UFR" is "URF"). */
export function cornerIndex(name: string): number {
  const index = CORNER_NAMES.findIndex((n) => sameLetters(n, name));
  if (index < 0) throw new Error(`"${name}" is not a corner. Corners are: ${CORNER_NAMES.join(', ')}.`);
  return index;
}

/** The index of an edge position or piece, from its name in either letter order ("FU" is "UF"). */
export function edgeIndex(name: string): number {
  const index = EDGE_NAMES.findIndex((n) => sameLetters(n, name));
  if (index < 0) throw new Error(`"${name}" is not an edge. Edges are: ${EDGE_NAMES.join(', ')}.`);
  return index;
}

export function solvedCubies(): CubieState {
  return {
    corners: CORNER_NAMES.map((_, piece) => ({ piece, twist: 0 })),
    edges: EDGE_NAMES.map((_, piece) => ({ piece, flip: 0 })),
  };
}

/** The sticker picture of a cubie state. Centres are always in place. */
export function fromCubies(cubies: CubieState): CubeState {
  const state = [...solvedState()];
  cubies.corners.forEach(({ piece, twist }, position) => {
    // The piece's k-th colour (in name order) sits `twist` places further round the corner.
    CORNER_SLOTS[piece].faces.forEach((color, k) => {
      state[CORNER_SLOTS[position].stickers[(twist + k) % 3]] = color;
    });
  });
  cubies.edges.forEach(({ piece, flip }, position) => {
    EDGE_SLOTS[piece].faces.forEach((color, k) => {
      state[EDGE_SLOTS[position].stickers[(flip + k) % 2]] = color;
    });
  });
  return state;
}

export type CubieReading =
  | { readonly ok: true; readonly cubies: CubieState }
  /** The stickers do not describe a physical cube; `problems` says why, in words. */
  | { readonly ok: false; readonly problems: readonly string[] };

/**
 * Read a sticker state as pieces. Fails, with reasons, for a picture no
 * physical cube could show: a centre in the wrong place, colours on one piece
 * that no real piece has, a corner whose colours run the wrong way round (a
 * mirror image), or the same piece in two places.
 */
export function readCubies(state: CubeState): CubieReading {
  const problems: string[] = [];
  if (state.length !== STICKER_COUNT || state.some((color) => !FACES.includes(color))) {
    return { ok: false, problems: [`a cube needs ${STICKER_COUNT} stickers, each one of ${FACES.join(' ')}`] };
  }
  for (const { face, sticker } of CENTERS) {
    if (state[sticker] !== face) problems.push(`the centre of face ${face} shows ${state[sticker]}; centres cannot move`);
  }

  const shown = (slot: Slot): Color[] => slot.stickers.map((i) => state[i]);

  const corners: (CornerCubie | null)[] = CORNER_SLOTS.map((slot) => {
    const colors = shown(slot);
    const piece = CORNER_SLOTS.findIndex((p) => sameLetters(p.name, colors.join('')));
    if (piece < 0) {
      problems.push(`the corner at ${slot.name} shows ${colors.join(', ')}, which no corner piece has`);
      return null;
    }
    const home = CORNER_SLOTS[piece].faces;
    const twist = colors.indexOf(home[0]) as Twist;
    // Going round the corner, the colours must follow in the piece's own order.
    if (colors[(twist + 1) % 3] !== home[1]) {
      problems.push(
        `the corner at ${slot.name} shows ${colors.join(', ')}: the colours of the ${CORNER_NAMES[piece]} piece, but in mirror-image order`,
      );
      return null;
    }
    return { piece, twist };
  });

  const edges: (EdgeCubie | null)[] = EDGE_SLOTS.map((slot) => {
    const colors = shown(slot);
    const piece = EDGE_SLOTS.findIndex((p) => sameLetters(p.name, colors.join('')));
    if (piece < 0) {
      problems.push(`the edge at ${slot.name} shows ${colors.join(', ')}, which no edge piece has`);
      return null;
    }
    return { piece, flip: colors.indexOf(EDGE_SLOTS[piece].faces[0]) as Flip };
  });

  const reportDuplicates = (found: readonly ({ piece: number } | null)[], names: readonly string[], kind: string) => {
    names.forEach((name, piece) => {
      const places = found.flatMap((cubie, position) => (cubie?.piece === piece ? [names[position]] : []));
      if (places.length > 1) problems.push(`the ${kind} piece ${name} appears ${places.length} times (at ${places.join(' and ')})`);
    });
  };
  reportDuplicates(corners, CORNER_NAMES, 'corner');
  reportDuplicates(edges, EDGE_NAMES, 'edge');

  if (problems.length > 0) return { ok: false, problems };
  return { ok: true, cubies: { corners: corners as CornerCubie[], edges: edges as EdgeCubie[] } };
}

/** readCubies for states that are known to be physical cubes. Throws otherwise. */
export function toCubies(state: CubeState): CubieState {
  const reading = readCubies(state);
  if (!reading.ok) throw new Error(`Not a physical cube: ${reading.problems.join('; ')}.`);
  return reading.cubies;
}
