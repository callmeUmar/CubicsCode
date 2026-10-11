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
import type { PuzzleGeometry, StickerGeometry, StickerSite } from './geometry';
import { closeRotations, type RotationGroup } from './rotations';
import { dot, rotate, sameVec, vecKey, type Vec3 } from './vectors';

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

export interface Axis {
  readonly index: number;
  readonly name: string;
  readonly direction: Vec3;
  readonly layerCount: number;
  /** Degrees in one step of a turn. */
  readonly turnAngle: number;
  /** Steps in a full turn: 360 divided by the turn angle. */
  readonly order: number;
}

/**
 * One move: a block of neighbouring layers of one axis, turned together.
 *
 * Layers are numbered from 0 at the negative end of the axis. `turns` counts
 * steps clockwise as seen from the positive end, from 1 to one less than the
 * axis's order. A block of every layer is a turn of the whole puzzle.
 */
export interface PuzzleMove {
  readonly axis: number;
  /** First layer of the block. */
  readonly from: number;
  /** Last layer of the block (the same as `from` for a single layer). */
  readonly to: number;
  readonly turns: number;
}

/**
 * One pose per piece. States are never changed in place: every function that
 * moves a puzzle returns a new state.
 */
export interface PuzzleState {
  readonly length: number;
  readonly [piece: number]: number;
}

export interface Puzzle {
  readonly id: string;
  readonly name: string;
  /** Every way the whole puzzle can be turned in space. */
  readonly rotations: RotationGroup;
  readonly pieces: readonly Piece[];
  readonly orbits: readonly Orbit[];
  readonly axes: readonly Axis[];
  /** Number of poses in all: orbits times rotations. */
  readonly poseCount: number;
  /** Every sticker place, in the order pictures use. */
  readonly sites: readonly StickerSite[];
  /** `poseLayer[axis][pose]`: the layer of that axis a piece with this pose is in. */
  readonly poseLayer: readonly Uint8Array[];
  /** `turnRotation[axis][steps]`: the rotation made by that many steps of the axis. */
  readonly turnRotation: readonly Uint8Array[];
  /** `stickerPlaces[piece][rotation number * stickers + sticker]`: the place that sticker is shown at. */
  readonly stickerPlaces: readonly Uint16Array[];
  /** Which layer of an axis a sticker place is in. */
  readonly siteLayer: readonly Uint8Array[];
  /** `siteAfter[rotation][site]`: the place a sticker at `site` is carried to by that rotation. */
  readonly siteAfter: readonly Uint16Array[];
}

/** The layer of an axis that a position is in: the number of cuts below it. */
function layerAt(position: Vec3, direction: Vec3, cuts: readonly number[]): number {
  const height = dot(direction, position);
  let layer = 0;
  for (const cut of cuts) {
    if (height === cut) throw new Error(`A piece sits exactly on a cut at ${vecKey(position)}; the description is wrong.`);
    if (height > cut) layer++;
  }
  return layer;
}

/** Build the model of a puzzle from its geometry. */
export function buildPuzzle(id: string, name: string, geometry: PuzzleGeometry): Puzzle {
  const rotations = closeRotations(geometry.axes.map((axis) => axis.step));
  const size = rotations.size;

  // --- Axes: the order of a turn comes from its angle, and the matrix must agree with it.
  const axes: Axis[] = geometry.axes.map((axis, index) => {
    const order = 360 / axis.turnAngle;
    if (!Number.isInteger(order) || order < 2) throw new Error(`Axis ${axis.name}: a turn of ${axis.turnAngle} degrees never comes back round.`);
    return { index, name: axis.name, direction: axis.direction, layerCount: axis.cuts.length + 1, turnAngle: axis.turnAngle, order };
  });
  const turnRotation = geometry.axes.map((axis, a) => {
    const step = rotations.indexOf(axis.step);
    const powers = new Uint8Array(axes[a].order);
    for (let steps = 1; steps < powers.length; steps++) {
      powers[steps] = rotations.product[step][powers[steps - 1]];
      if (powers[steps] === 0) throw new Error(`Axis ${axis.name}: ${steps} steps already make a full turn, but its angle says ${axes[a].order}.`);
    }
    if (rotations.product[step][powers[powers.length - 1]] !== 0) {
      throw new Error(`Axis ${axis.name}: ${axes[a].order} steps do not make a full turn.`);
    }
    return powers;
  });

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
  const siteAt = new Map(geometry.sites.map((site, index) => [`${vecKey(site.position)}|${vecKey(site.normal)}`, index]));
  if (siteAt.size !== geometry.sites.length) throw new Error('Two sticker places are the same.');
  const siteOf = (position: Vec3, normal: Vec3): number => {
    const site = siteAt.get(`${vecKey(position)}|${vecKey(normal)}`);
    if (site === undefined) throw new Error(`There is no sticker place at ${vecKey(position)} facing ${vecKey(normal)}.`);
    return site;
  };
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

  const siteLayer = geometry.axes.map((axis) => Uint8Array.from(geometry.sites, (site) => layerAt(site.position, axis.direction, axis.cuts)));
  const siteAfter = rotations.elements.map((rotation) =>
    Uint16Array.from(geometry.sites, (site) => siteOf(rotate(rotation, site.position), rotate(rotation, site.normal))),
  );

  return { id, name, rotations, pieces, orbits, axes, poseCount, sites: geometry.sites, poseLayer, turnRotation, stickerPlaces, siteLayer, siteAfter };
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

/** Throws unless the move is one this puzzle has. */
export function checkMove(puzzle: Puzzle, move: PuzzleMove): void {
  const axis = puzzle.axes[move.axis];
  if (!axis) throw new Error(`The ${puzzle.name} has no axis ${move.axis}.`);
  if (!Number.isInteger(move.from) || !Number.isInteger(move.to) || move.from < 0 || move.to >= axis.layerCount || move.from > move.to) {
    throw new Error(`The ${puzzle.name} has no block of layers ${move.from} to ${move.to} on axis ${axis.name}.`);
  }
  if (!Number.isInteger(move.turns) || move.turns < 1 || move.turns >= axis.order) {
    throw new Error(`A turn on axis ${axis.name} of the ${puzzle.name} is 1 to ${axis.order - 1} steps (got ${move.turns}).`);
  }
}

/** True if the move turns every layer of its axis: a turn of the whole puzzle. */
export function isWholeTurn(puzzle: Puzzle, move: PuzzleMove): boolean {
  return move.from === 0 && move.to === puzzle.axes[move.axis].layerCount - 1;
}

/**
 * How many times a move must be repeated to come back to where it started.
 * This is geometry: the move turns its layers by `turns` steps of the axis's
 * angle, and it is back when the total is a whole number of full turns.
 */
export function moveOrder(puzzle: Puzzle, move: PuzzleMove): number {
  checkMove(puzzle, move);
  const angle = move.turns * puzzle.axes[move.axis].turnAngle;
  let repeats = 1;
  while ((repeats * angle) % 360 !== 0) repeats++;
  return repeats;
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

/** Every move of the puzzle: each block of neighbouring layers of each axis, by each number of steps. */
export function allMoves(puzzle: Puzzle): PuzzleMove[] {
  const moves: PuzzleMove[] = [];
  for (const axis of puzzle.axes) {
    for (let from = 0; from < axis.layerCount; from++) {
      for (let to = from; to < axis.layerCount; to++) {
        for (let turns = 1; turns < axis.order; turns++) moves.push({ axis: axis.index, from, to, turns });
      }
    }
  }
  return moves;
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

/**
 * A move as a shuffle of sticker places, worked out from the geometry without
 * going through pieces: `source[place]` is the place whose sticker ends up at
 * `place`. For the 3x3 these are the tables of src/engine/moves.ts.
 */
export function stickerTable(puzzle: Puzzle, move: PuzzleMove): Uint16Array {
  checkMove(puzzle, move);
  const layerOf = puzzle.siteLayer[move.axis];
  const after = puzzle.siteAfter[puzzle.turnRotation[move.axis][move.turns]];
  const source = Uint16Array.from({ length: puzzle.sites.length }, (_, site) => site);
  for (let site = 0; site < source.length; site++) {
    if (layerOf[site] >= move.from && layerOf[site] <= move.to) source[after[site]] = site;
  }
  return source;
}

// --- The solved rule ---------------------------------------------------------

const solvedPictures = new WeakMap<Puzzle, Set<string>>();

/**
 * The solved rule: a puzzle is solved when it looks like the solved puzzle
 * after some turn of the whole puzzle in space. For a cube that is "every face
 * is one colour". How the puzzle is held never matters, and pieces that look
 * alike may stand in for each other.
 */
export function isSolved(puzzle: Puzzle, state: PuzzleState): boolean {
  let pictures = solvedPictures.get(puzzle);
  if (!pictures) {
    const solved = solvedState(puzzle);
    pictures = new Set(puzzle.rotations.elements.map((_, r) => picture(puzzle, rotateWhole(puzzle, solved, r)).join(',')));
    solvedPictures.set(puzzle, pictures);
  }
  return pictures.has(picture(puzzle, state).join(','));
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
