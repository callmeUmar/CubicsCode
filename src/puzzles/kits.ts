/**
 * Loading a puzzle for the app, by its id.
 *
 * A puzzle's code is fetched only when that puzzle is first asked for. This
 * file is the small part that may be imported from anywhere: it holds the ids
 * and nothing of the puzzles themselves.
 */
import type { PuzzleKit } from './cubeKit';

/** The cubes of the shared core, by id. (The registry lists every puzzle, with its rating and the rest.) */
export const CUBE_IDS = ['2x2', '3x3', '4x4', '5x5', '6x6', '7x7'] as const;
export type CubeId = (typeof CUBE_IDS)[number];

export function isCubeId(id: string): id is CubeId {
  return (CUBE_IDS as readonly string[]).includes(id);
}

/** Fetch (on first use) and return what the app needs for a puzzle. Rejects for an id it does not know. */
export async function loadPuzzleKit(id: string): Promise<PuzzleKit> {
  if (!isCubeId(id)) throw new Error(`There is no puzzle called "${id}".`);
  const { cubeKit } = await import('./cubeKit');
  return cubeKit(Number(id[0]));
}

export type { PuzzleKit };
