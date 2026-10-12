/**
 * Everything the app needs to show and turn a cube of the core: the puzzle,
 * its notation, how it is drawn, and (on request) its group toolkit.
 *
 * This file is loaded only when a cube other than the 3x3 track's own is
 * opened (see kits.ts), so none of it is part of what the first page loads.
 */
import { buildToolkit, type GroupToolkit } from '../core/group/toolkit';
import type { Puzzle } from '../core/model';
import { cubeNotation, type Notation } from '../core/notation/cube';
import { cubePuzzle } from '../core/puzzles/cubes';
import { STICKER_COLORS } from '../render/colors';
import type { SceneLook } from '../render/PuzzleScene';

export interface PuzzleKit {
  readonly puzzle: Puzzle;
  readonly notation: Notation;
  /** The sizes and colours the 3D view draws it with. */
  readonly look: SceneLook;
  /** The group toolkit (random states, reachability). Built on first use. */
  toolkit(): GroupToolkit;
}

const kits = new Map<number, PuzzleKit>();

export function cubeKit(size: number): PuzzleKit {
  let kit = kits.get(size);
  if (!kit) {
    const puzzle = cubePuzzle(size);
    let toolkit: GroupToolkit | undefined;
    kit = {
      puzzle,
      notation: cubeNotation(size),
      // The core measures a cube in half pieces; one piece is one unit here. The other sizes are those of the
      // 3x3 track's own view (CubeScene.ts), so that every cube looks made the same way.
      look: { scale: 0.5, width: size, bodySize: 0.98, bodyColour: '#14161a', stickerSize: 0.86, stickerRadius: 0.1, stickerLift: 0.492, colours: STICKER_COLORS },
      toolkit: () => (toolkit ??= buildToolkit(puzzle)),
    };
    kits.set(size, kit);
  }
  return kit;
}
