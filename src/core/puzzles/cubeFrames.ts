/**
 * The cubes, as far as their descriptions and frames go: 2x2 to 7x7.
 *
 * A cube is described by one number, its size. This file turns a size into the
 * cube's frame (its layers and sticker places). It deliberately imports nothing
 * of the piece model: the 3x3 engine, which every page loads, needs only the
 * frame, and whatever this file imports is loaded with it. The cubes as full
 * puzzles, with their pieces, are in cubes.ts.
 */
import { buildFrame, type PuzzleFrame } from '../frame';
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
