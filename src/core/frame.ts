/**
 * The frame of a puzzle: its shape as far as layers and sticker places go,
 * before any pieces are put in it.
 *
 * The frame knows the whole-puzzle rotations, the axes and their layers, every
 * place a sticker can be, and where each rotation carries each place. That is
 * enough to say what a move is and to turn a move into a shuffle of sticker
 * places. The pieces, their orbits and their poses are built on top of a frame
 * in model.ts.
 *
 * The 3x3 engine in src/engine needs only this part, which is why it is kept
 * apart: it keeps the code the first page has to load small.
 *
 * Nothing in this file knows about cubes. It is built from a PuzzleGeometry.
 */
import type { PuzzleGeometry, StickerSite } from './geometry';
import { closeRotations, type RotationGroup } from './rotations';
import { dot, rotate, vecKey, type Vec3 } from './vectors';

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

export interface PuzzleFrame {
  readonly id: string;
  readonly name: string;
  /** Every way the whole puzzle can be turned in space. */
  readonly rotations: RotationGroup;
  readonly axes: readonly Axis[];
  /** Every sticker place, in the order pictures use. */
  readonly sites: readonly StickerSite[];
  /** `turnRotation[axis][steps]`: the rotation made by that many steps of the axis. */
  readonly turnRotation: readonly Uint8Array[];
  /** Which layer of an axis a sticker place is in. */
  readonly siteLayer: readonly Uint8Array[];
  /** `siteAfter[rotation][site]`: the place a sticker at `site` is carried to by that rotation. */
  readonly siteAfter: readonly Uint16Array[];
}

/** The layer of an axis that a position is in: the number of cuts below it. */
export function layerAt(position: Vec3, direction: Vec3, cuts: readonly number[]): number {
  const height = dot(direction, position);
  let layer = 0;
  for (const cut of cuts) {
    if (height === cut) throw new Error(`A piece sits exactly on a cut at ${vecKey(position)}; the description is wrong.`);
    if (height > cut) layer++;
  }
  return layer;
}

/** A lookup from (position, direction faced) to the number of the sticker place there. */
export function siteFinder(sites: readonly StickerSite[]): (position: Vec3, normal: Vec3) => number {
  const siteAt = new Map(sites.map((site, index) => [`${vecKey(site.position)}|${vecKey(site.normal)}`, index]));
  if (siteAt.size !== sites.length) throw new Error('Two sticker places are the same.');
  return (position, normal) => {
    const site = siteAt.get(`${vecKey(position)}|${vecKey(normal)}`);
    if (site === undefined) throw new Error(`There is no sticker place at ${vecKey(position)} facing ${vecKey(normal)}.`);
    return site;
  };
}

/** Build the frame of a puzzle from its geometry. */
export function buildFrame(id: string, name: string, geometry: PuzzleGeometry): PuzzleFrame {
  const rotations = closeRotations(geometry.axes.map((axis) => axis.step));

  // The order of a turn comes from its angle, and the matrix must agree with it.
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

  const siteOf = siteFinder(geometry.sites);
  const siteLayer = geometry.axes.map((axis) => Uint8Array.from(geometry.sites, (site) => layerAt(site.position, axis.direction, axis.cuts)));
  const siteAfter = rotations.elements.map((rotation) =>
    Uint16Array.from(geometry.sites, (site) => siteOf(rotate(rotation, site.position), rotate(rotation, site.normal))),
  );

  return { id, name, rotations, axes, sites: geometry.sites, turnRotation, siteLayer, siteAfter };
}

// --- Moves -------------------------------------------------------------------

/** Throws unless the move is one this puzzle has. */
export function checkMove(puzzle: PuzzleFrame, move: PuzzleMove): void {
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
export function isWholeTurn(puzzle: PuzzleFrame, move: PuzzleMove): boolean {
  return move.from === 0 && move.to === puzzle.axes[move.axis].layerCount - 1;
}

/**
 * How many times a move must be repeated to come back to where it started.
 * This is geometry: the move turns its layers by `turns` steps of the axis's
 * angle, and it is back when the total is a whole number of full turns.
 */
export function moveOrder(puzzle: PuzzleFrame, move: PuzzleMove): number {
  checkMove(puzzle, move);
  const angle = move.turns * puzzle.axes[move.axis].turnAngle;
  let repeats = 1;
  while ((repeats * angle) % 360 !== 0) repeats++;
  return repeats;
}

/**
 * A move as it is after the whole puzzle has been turned by a rotation: the
 * move that turns the same pieces, wherever the rotation has carried them.
 * Doing `move` and then turning the puzzle is the same as turning the puzzle
 * and then doing this.
 */
export function turnedMove(puzzle: PuzzleFrame, move: PuzzleMove, rotation: number): PuzzleMove {
  checkMove(puzzle, move);
  const matrix = puzzle.rotations.elements[rotation];
  if (!matrix) throw new Error(`The ${puzzle.name} has no rotation ${rotation}.`);
  const carried = rotate(matrix, puzzle.axes[move.axis].direction);
  for (const axis of puzzle.axes) {
    const along = dot(carried, axis.direction);
    const length = dot(axis.direction, axis.direction);
    if (Math.abs(along) !== length || dot(carried, carried) !== length) continue;
    if (axis.layerCount !== puzzle.axes[move.axis].layerCount || axis.order !== puzzle.axes[move.axis].order) continue;
    // The axis is carried onto this one, either the same way round or back to front.
    if (along > 0) return { axis: axis.index, from: move.from, to: move.to, turns: move.turns };
    const last = axis.layerCount - 1;
    return { axis: axis.index, from: last - move.to, to: last - move.from, turns: axis.order - move.turns };
  }
  throw new Error(`Rotation ${rotation} does not carry axis ${puzzle.axes[move.axis].name} of the ${puzzle.name} onto an axis.`);
}

/** Every move of the puzzle: each block of neighbouring layers of each axis, by each number of steps. */
export function allMoves(puzzle: PuzzleFrame): PuzzleMove[] {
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

/**
 * A move as a shuffle of sticker places, worked out from the geometry without
 * going through pieces: `source[place]` is the place whose sticker ends up at
 * `place`. For the 3x3 these are the tables of src/engine/moves.ts.
 */
export function stickerTable(puzzle: PuzzleFrame, move: PuzzleMove): Uint16Array {
  checkMove(puzzle, move);
  const layerOf = puzzle.siteLayer[move.axis];
  const after = puzzle.siteAfter[puzzle.turnRotation[move.axis][move.turns]];
  const source = Uint16Array.from({ length: puzzle.sites.length }, (_, site) => site);
  for (let site = 0; site < source.length; site++) {
    if (layerOf[site] >= move.from && layerOf[site] <= move.to) source[after[site]] = site;
  }
  return source;
}
