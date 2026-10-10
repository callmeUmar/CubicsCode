/**
 * Building a whole cube from what one face has to show.
 *
 * A mosaic counts only one face of each cube, but a goal still has to be
 * written as a whole cube, and the solver can only solve whole cubes. This
 * builds one: a cube that turning can reach, whose chosen face shows nine given
 * stickers, with everything else filled in from a seed.
 */
import { FACES, STICKERS, seededRandom, type CubeState, type Face } from '../engine';
import {
  CORNER_NAMES,
  CORNER_SLOTS,
  EDGE_NAMES,
  EDGE_SLOTS,
  fromCubies,
  type CornerCubie,
  type EdgeCubie,
  type Flip,
  type Twist,
} from './cubies';
import { checkInvariants, permutationParity } from './invariants';

interface Slot {
  readonly name: string;
  readonly faces: readonly Face[];
  readonly stickers: readonly number[];
}

/** The items in a random order, decided by the generator. */
function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Put a piece in every place of one kind (corners or edges). A place on the
 * face gets a piece that has the wanted colour, turned so that the colour
 * shows on the face; the other places get the pieces left over, turned at
 * random. `ways` is how many ways a piece can sit: 3 for a corner, 2 for an edge.
 */
function fill(slots: readonly Slot[], face: Face, wanted: (sticker: number) => Face, ways: 2 | 3, random: () => number) {
  const order = shuffled(slots.map((_, piece) => piece), random);
  const onFace = slots.flatMap((slot, position) => (slot.faces.includes(face) ? [position] : []));
  const placed = new Map<number, { piece: number; turn: number }>();
  const used = new Set<number>();

  // Choose a different piece for each place on the face. With six colours this always works
  // out, but a first choice can still block a later place, so step back when it does.
  const choose = (k: number): boolean => {
    if (k === onFace.length) return true;
    const position = onFace[k];
    const slotIndex = slots[position].faces.indexOf(face);
    const colour = wanted(slots[position].stickers[slotIndex]);
    for (const piece of order) {
      const pieceIndex = slots[piece].faces.indexOf(colour);
      if (used.has(piece) || pieceIndex < 0) continue;
      used.add(piece);
      // The piece's colour number `pieceIndex` has to land on the place's sticker number `slotIndex`.
      placed.set(position, { piece, turn: (slotIndex - pieceIndex + ways) % ways });
      if (choose(k + 1)) return true;
      used.delete(piece);
      placed.delete(position);
    }
    return false;
  };
  if (!choose(0)) throw new Error(`No ${ways === 3 ? 'corner' : 'edge'} pieces can show those colours on face ${face}.`);

  const rest = order.filter((piece) => !used.has(piece));
  const offFace = slots.flatMap((_, position) => (placed.has(position) ? [] : [position]));
  offFace.forEach((position, i) => placed.set(position, { piece: rest[i], turn: Math.floor(random() * ways) }));

  // The turns have to add up to a whole number of full turns. Put that right on a place off the face.
  const total = [...placed.values()].reduce((sum, { turn }) => sum + turn, 0);
  const last = placed.get(offFace[offFace.length - 1])!;
  last.turn = (((last.turn - total) % ways) + ways) % ways;

  return { cubies: slots.map((_, position) => placed.get(position)!), offFace };
}

/**
 * A cube that turning can reach, whose `face` shows the given stickers: three
 * rows of three face letters, read as the face is seen head on (as in the
 * unfolded picture). The middle one must be the face's own letter, because
 * centres never move. The rest of the cube is filled in at random from `seed`,
 * so different seeds give different cubes that all show the same face.
 */
export function cubeShowingFace(face: Face, rows: readonly string[], seed: number): CubeState {
  if (rows.length !== 3 || rows.some((row) => row.length !== 3 || [...row].some((letter) => !FACES.includes(letter as Face)))) {
    throw new Error(`A face is three rows of three letters, each one of ${FACES.join(' ')}.`);
  }
  if (rows[1][1] !== face) throw new Error(`The middle of face ${face} must be ${face}: centres never move.`);
  const wanted = (sticker: number) => rows[STICKERS[sticker].row][STICKERS[sticker].col] as Face;
  const random = seededRandom(seed);

  const corners = fill(CORNER_SLOTS, face, wanted, 3, random);
  const edges = fill(EDGE_SLOTS, face, wanted, 2, random);
  const cornerCubies: CornerCubie[] = corners.cubies.map(({ piece, turn }) => ({ piece, twist: turn as Twist }));
  const edgeCubies: EdgeCubie[] = edges.cubies.map(({ piece, turn }) => ({ piece, flip: turn as Flip }));

  // Corners and edges must have been swapped an even number of times each, or an odd number each.
  // If they differ, trade two edges that are not on the face.
  if (permutationParity(cornerCubies.map((c) => c.piece)) !== permutationParity(edgeCubies.map((e) => e.piece))) {
    const [a, b] = edges.offFace;
    [edgeCubies[a], edgeCubies[b]] = [edgeCubies[b], edgeCubies[a]];
  }

  const cubies = { corners: cornerCubies, edges: edgeCubies };
  if (!checkInvariants(cubies).reachable) throw new Error('The cube that was built cannot be reached by turning; this is a bug.');
  return fromCubies(cubies);
}

/** The nine stickers a face shows, as three rows of three letters, read head on. */
export function faceRows(state: CubeState, face: Face): string[] {
  const rows = ['', '', ''];
  for (const sticker of STICKERS) if (sticker.face === face) rows[sticker.row] += state[sticker.index];
  return rows;
}

/** The names of the pieces that have a sticker on a face: four corners and four edges. */
export function piecesOnFace(face: Face): string[] {
  return [...CORNER_NAMES, ...EDGE_NAMES].filter((name) => name.includes(face));
}
