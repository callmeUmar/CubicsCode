/**
 * The cubes: 2x2 to 7x7.
 *
 * A cube is described by one number, its size. Everything else (its pieces,
 * orbits, moves and sticker order) is worked out from that by the cube shape
 * and the shared model.
 */
import { buildFrame, type PuzzleFrame } from '../frame';
import { buildPuzzle, type Puzzle } from '../model';
import { cubeGeometry } from '../shapes/cube';

export interface CubeDescription {
  readonly id: string;
  readonly name: string;
  readonly shape: 'cube';
  /** Layers along each edge. */
  readonly size: number;
}

export const CUBE_SIZES = [2, 3, 4, 5, 6, 7] as const;

export function cubeDescription(size: number): CubeDescription {
  return { id: `${size}x${size}`, name: `${size}x${size} cube`, shape: 'cube', size };
}

export const CUBE_DESCRIPTIONS: readonly CubeDescription[] = CUBE_SIZES.map(cubeDescription);

const frames = new Map<number, PuzzleFrame>();

/**
 * The frame of the cube of a given size: its layers and sticker places, without
 * its pieces. Built once and then reused. The 3x3 engine uses only this.
 */
export function cubeFrame(size: number): PuzzleFrame {
  let frame = frames.get(size);
  if (!frame) {
    const description = cubeDescription(size);
    frame = buildFrame(description.id, description.name, cubeGeometry(description.size));
    frames.set(size, frame);
  }
  return frame;
}

const built = new Map<number, Puzzle>();

/** The cube of a given size. Built once and then reused. */
export function cubePuzzle(size: number): Puzzle {
  let puzzle = built.get(size);
  if (!puzzle) {
    const description = cubeDescription(size);
    puzzle = buildPuzzle(description.id, description.name, cubeGeometry(description.size), cubeFrame(size));
    built.set(size, puzzle);
  }
  return puzzle;
}
