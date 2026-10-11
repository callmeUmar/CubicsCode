/**
 * The puzzle model shared by every ordinary twisty puzzle.
 *
 * A piece is a solid object, and all that ever happens to it is that it is
 * turned along with a layer. So everything there is to know about a piece is
 * one thing: the rotation that carries it from its home to where it is now.
 * That rotation is the piece's POSE. It says both where the piece is and which
 * way it is turned.
 *
 *   - A state is one pose per piece.
 *   - A move looks at each piece: if the piece is in the turning layers, its
 *     pose is followed by the turn's rotation; otherwise it stays as it is.
 *
 * Pieces that can change places with each other form an ORBIT (corners with
 * corners, and so on). Within an orbit a pose is written as a rotation number
 * relative to one reference piece of the orbit, so that two pieces of an orbit
 * in the same place and turned the same way have the same pose number. A pose
 * is stored as `orbit * rotations + rotation number`.
 *
 * The model also tracks what cannot be seen. The centre of a cube face has
 * four poses in its place, one for each way it can be turned, even though they
 * look alike on a plain cube. Puzzles that show the difference (picture cubes,
 * many shape mods) are then the same model with a different look.
 *
 * Nothing in this file knows about cubes. It is built from a PuzzleGeometry.
 */
import {
  buildFrame,
  checkMove,
  layerAt,
  siteFinder,
  type PuzzleFrame,
  type PuzzleMove,
} from './frame';
import type { PuzzleGeometry, StickerGeometry } from './geometry';
import { rotate, sameVec, vecKey, type Vec3 } from './vectors';

export * from './frame';

export interface Piece {
  readonly index: number;
  /** Where the piece sits on the solved puzzle. */
  readonly home: Vec3;
  readonly orbit: number;
  /** The piece's pose on the solved puzzle. */
  readonly homePose: number;
  readonly stickers: readonly StickerGeometry[];
}

export interface Orbit {
  readonly index: number;
  /** The home of the orbit's reference piece. */
  readonly reference: Vec3;
  /** The pieces of the orbit, one for each place. */
  readonly pieces: readonly number[];
  /** How many ways a piece of this orbit can be turned without leaving its place. */
  readonly orientations: number;
  readonly stickersPerPiece: number;
}

/**
 * One pose per piece. States are never changed in place: every function that
 * moves a puzzle returns a new state.
 */
export interface PuzzleState {
  readonly length: number;
  readonly [piece: number]: number;
}

/** A puzzle: a frame with its pieces in it. */
export interface Puzzle extends PuzzleFrame {
  readonly pieces: readonly Piece[];
  readonly orbits: readonly Orbit[];
  /** Number of poses in all: orbits times rotations. */
  readonly poseCount: number;
  /** `poseLayer[axis][pose]`: the layer of that axis a piece with this pose is in. */
  readonly poseLayer: readonly Uint8Array[];
  /** `stickerPlaces[piece][rotation number * stickers + sticker]`: the place that sticker is shown at. */
  readonly stickerPlaces: readonly Uint16Array[];
  /**
   * The pieces held still when the puzzle is studied or solved, so that turning
   * the whole puzzle in space does not count as a change (see PuzzleGeometry).
   */
  readonly reference: readonly number[];
}

/**
 * Build the model of a puzzle from its geometry. Pass the puzzle's frame if it
 * has been built already; otherwise it is built here.
 */
export function buildPuzzle(
  id: string,
  name: string,
  geometry: PuzzleGeometry,
  frame: PuzzleFrame = buildFrame(id, name, geometry),
): Puzzle {
  const { rotations } = frame;
  const size = rotations.size;

  // --- Pieces and orbits. An orbit is found by turning one piece every possible way.
  const pieceAt = new Map(geometry.pieces.map((piece, index) => [vecKey(piece.home), index]));
  if (pieceAt.size !== geometry.pieces.length) throw new Error('Two pieces share a home.');
  const orbitOf = new Int32Array(geometry.pieces.length).fill(-1);
  const homeRotation = new Int32Array(geometry.pieces.length).fill(-1);
  const orbits: Orbit[] = [];
  geometry.pieces.forEach((reference, first) => {
    if (orbitOf[first] >= 0) return;
    const index = orbits.length;
    const members: number[] = [];
    let orientations = 0;
    rotations.elements.forEach((rotation, r) => {
      const place = rotate(rotation, reference.home);
      if (sameVec(place, reference.home)) orientations++;
      const piece = pieceAt.get(vecKey(place));
      if (piece === undefined) throw new Error(`Turning the puzzle carries the piece at ${vecKey(reference.home)} to ${vecKey(place)}, where there is no piece.`);
      if (orbitOf[piece] >= 0) return;
      // The first rotation that reaches a place is that piece's pose on the solved puzzle.
      orbitOf[piece] = index;
      homeRotation[piece] = r;
      members.push(piece);
      // The piece found there must be the same kind of piece: its stickers face where the turned reference's do.
      const expected = reference.stickers.map((s) => vecKey(rotate(rotation, s.normal))).sort();
      const found = geometry.pieces[piece].stickers.map((s) => vecKey(s.normal)).sort();
      if (expected.join('|') !== found.join('|')) {
        throw new Error(`The pieces at ${vecKey(reference.home)} and ${vecKey(place)} change places but are not the same shape.`);
      }
    });
    orbits.push({ index, reference: reference.home, pieces: members, orientations, stickersPerPiece: reference.stickers.length });
  });
  const pieces: Piece[] = geometry.pieces.map((piece, index) => ({
    index,
    home: piece.home,
    orbit: orbitOf[index],
    homePose: orbitOf[index] * size + homeRotation[index],
    stickers: piece.stickers,
  }));
  const poseCount = orbits.length * size;
  if (poseCount > 0xffff) throw new Error('Too many poses to store a pose in 16 bits.');

  // --- Which layer each pose is in, for each axis.
  const poseLayer = geometry.axes.map((axis) => {
    const layers = new Uint8Array(poseCount);
    orbits.forEach((orbit, o) => {
      rotations.elements.forEach((rotation, r) => {
        layers[o * size + r] = layerAt(rotate(rotation, orbit.reference), axis.direction, axis.cuts);
      });
    });
    return layers;
  });

  // --- The picture: where each sticker of each piece shows, for each pose of the piece.
  const siteOf = siteFinder(geometry.sites);
  const stickerPlaces = pieces.map((piece) => {
    const count = piece.stickers.length;
    const places = new Uint16Array(size * count);
    const undoHome = rotations.inverse[homeRotation[piece.index]];
    for (let r = 0; r < size; r++) {
      // The rotation that carries the piece from its home to this pose.
      const fromHome = rotations.elements[rotations.product[r][undoHome]];
      const position = rotate(fromHome, piece.home);
      piece.stickers.forEach((sticker, s) => {
        places[r * count + s] = siteOf(position, rotate(fromHome, sticker.normal));
      });
    }
    return places;
  });
  const stickerTotal = pieces.reduce((sum, piece) => sum + piece.stickers.length, 0);
  if (stickerTotal !== geometry.sites.length) {
    throw new Error(`The pieces carry ${stickerTotal} stickers but there are ${geometry.sites.length} sticker places.`);
  }

  const reference = geometry.reference.map((home) => {
    const piece = pieceAt.get(vecKey(home));
    if (piece === undefined) throw new Error(`The reference names ${vecKey(home)}, where there is no piece.`);
    return piece;
  });

  return { ...frame, pieces, orbits, poseCount, poseLayer, stickerPlaces, reference };
}

// --- States and moves --------------------------------------------------------

/** The solved puzzle: every piece at home. */
export function solvedState(puzzle: Puzzle): PuzzleState {
  return Uint16Array.from(puzzle.pieces, (piece) => piece.homePose);
}

/** True if every piece is in the same place and turned the same way, including pieces that look alike. */
export function sameState(a: PuzzleState, b: PuzzleState): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Apply one move, returning a new state. */
export function applyMove(puzzle: Puzzle, state: PuzzleState, move: PuzzleMove): PuzzleState {
  checkMove(puzzle, move);
  const size = puzzle.rotations.size;
  const layerOf = puzzle.poseLayer[move.axis];
  const turned = puzzle.rotations.product[puzzle.turnRotation[move.axis][move.turns]];
  const next = new Uint16Array(state.length);
  for (let piece = 0; piece < state.length; piece++) {
    const pose = state[piece];
    const layer = layerOf[pose];
    if (layer >= move.from && layer <= move.to) {
      const rotation = pose % size;
      next[piece] = pose - rotation + turned[rotation];
    } else {
      next[piece] = pose;
    }
  }
  return next;
}

/**
 * A move as a shuffle of all the poses: `table[pose]` is the pose a piece with
 * that pose has after the move. Applying a move to a state looks each piece up
 * in this table; the group tools work with the whole table.
 */
export function poseTable(puzzle: Puzzle, move: PuzzleMove): Uint16Array {
  checkMove(puzzle, move);
  const size = puzzle.rotations.size;
  const layerOf = puzzle.poseLayer[move.axis];
  const turned = puzzle.rotations.product[puzzle.turnRotation[move.axis][move.turns]];
  return Uint16Array.from({ length: puzzle.poseCount }, (_, pose) => {
    const layer = layerOf[pose];
    if (layer < move.from || layer > move.to) return pose;
    const rotation = pose % size;
    return pose - rotation + turned[rotation];
  });
}

/** Apply moves one after another, returning a new state. */
export function applyMoves(puzzle: Puzzle, state: PuzzleState, moves: readonly PuzzleMove[]): PuzzleState {
  return moves.reduce((current, move) => applyMove(puzzle, current, move), state);
}

/** The move that undoes `move`. */
export function invertMove(puzzle: Puzzle, move: PuzzleMove): PuzzleMove {
  checkMove(puzzle, move);
  return { axis: move.axis, from: move.from, to: move.to, turns: puzzle.axes[move.axis].order - move.turns };
}

/** The sequence that undoes `moves`: reversed order, each move inverted. */
export function invertMoves(puzzle: Puzzle, moves: readonly PuzzleMove[]): PuzzleMove[] {
  return moves.map((move) => invertMove(puzzle, move)).reverse();
}

/** Turn the whole puzzle in space by one of its rotations, returning a new state. */
export function rotateWhole(puzzle: Puzzle, state: PuzzleState, rotation: number): PuzzleState {
  const size = puzzle.rotations.size;
  const turned = puzzle.rotations.product[rotation];
  if (!turned) throw new Error(`The ${puzzle.name} has no rotation ${rotation}.`);
  return Uint16Array.from({ length: state.length }, (_, piece) => {
    const r = state[piece] % size;
    return state[piece] - r + turned[r];
  });
}

// --- The picture -------------------------------------------------------------

/**
 * What a state looks like: the colour showing at every sticker place, in the
 * puzzle's sticker order. Two states that differ only in pieces that look
 * alike, or in a turn that cannot be seen, have the same picture.
 */
export function picture(puzzle: Puzzle, state: PuzzleState): string[] {
  const size = puzzle.rotations.size;
  const colours = new Array<string>(puzzle.sites.length);
  puzzle.pieces.forEach((piece, index) => {
    const places = puzzle.stickerPlaces[index];
    const count = piece.stickers.length;
    const start = (state[index] % size) * count;
    for (let s = 0; s < count; s++) colours[places[start + s]] = piece.stickers[s].colour;
  });
  return colours;
}

// --- The solved rule ---------------------------------------------------------

const solvedTests = new WeakMap<Puzzle, (state: PuzzleState) => boolean>();

/**
 * The solved rule: a puzzle is solved when it looks like the solved puzzle
 * after some turn of the whole puzzle in space. For a cube that is "every face
 * is one colour". How the puzzle is held never matters, and pieces that look
 * alike may stand in for each other.
 */
export function isSolved(puzzle: Puzzle, state: PuzzleState): boolean {
  return solvedTest(puzzle)(state);
}

/**
 * The solved rule as a function made ready in advance, for code that asks the
 * question millions of times (a search). It gives the same answers as `isSolved`.
 *
 * How it is quick: the solved puzzle can be held in as many ways as it has
 * rotations, and each way is one picture. One piece is enough to tell which of
 * those pictures a state could possibly be (usually just one), and the other
 * pieces are then compared with that picture only, stopping at the first that
 * does not fit.
 */
export function solvedTest(puzzle: Puzzle): (state: PuzzleState) => boolean {
  const ready = solvedTests.get(puzzle);
  if (ready) return ready;
  const size = puzzle.rotations.size;
  const solved = solvedState(puzzle);
  const codes = new Map<string, number>();
  const codeOf = (colour: string) => {
    if (!codes.has(colour)) codes.set(colour, codes.size);
    return codes.get(colour)!;
  };
  const pieceColours = puzzle.pieces.map((piece) => Uint8Array.from(piece.stickers, (sticker) => codeOf(sticker.colour)));
  // The solved puzzle held each way, as colour codes by sticker place.
  const held = puzzle.rotations.elements.map((_, r) => Uint8Array.from(picture(puzzle, rotateWhole(puzzle, solved, r)), codeOf));
  const fits = (piece: number, pose: number, target: Uint8Array) => {
    const colours = pieceColours[piece];
    const places = puzzle.stickerPlaces[piece];
    const start = (pose % size) * colours.length;
    for (let s = 0; s < colours.length; s++) if (target[places[start + s]] !== colours[s]) return false;
    return true;
  };
  // Which of the ways of holding the solved puzzle each pose of the first piece is consistent with.
  const anchor = puzzle.reference[0] ?? 0;
  const candidates = Array.from({ length: size }, (_, rotation) => held.filter((target) => fits(anchor, rotation, target)));
  const test = (state: PuzzleState): boolean => {
    for (const target of candidates[state[anchor] % size]) {
      let all = true;
      for (let piece = 0; piece < state.length; piece++) {
        if (!fits(piece, state[piece], target)) {
          all = false;
          break;
        }
      }
      if (all) return true;
    }
    return false;
  };
  solvedTests.set(puzzle, test);
  return test;
}

// --- Describing a puzzle -----------------------------------------------------

export interface OrbitRow {
  readonly orbit: number;
  readonly pieces: number;
  readonly orientations: number;
  readonly stickersPerPiece: number;
  /** The home of the orbit's reference piece. */
  readonly reference: Vec3;
}

/** The orbit structure of a puzzle: how many pieces each orbit has and how many ways each can be turned in place. */
export function orbitTable(puzzle: Puzzle): OrbitRow[] {
  return puzzle.orbits.map((orbit) => ({
    orbit: orbit.index,
    pieces: orbit.pieces.length,
    orientations: orbit.orientations,
    stickersPerPiece: orbit.stickersPerPiece,
    reference: orbit.reference,
  }));
}
