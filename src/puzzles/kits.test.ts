import { describe, expect, it } from 'vitest';
import { applyMoves, isSolved, solvedState } from '../core';
import { STICKER_COLORS } from '../render/colors';
import { CUBE_IDS, isCubeId, loadPuzzleKit } from './kits';

describe('loading a puzzle for the app', () => {
  it('knows the six cubes by id', () => {
    expect([...CUBE_IDS]).toEqual(['2x2', '3x3', '4x4', '5x5', '6x6', '7x7']);
    expect(isCubeId('4x4')).toBe(true);
    expect(isCubeId('8x8')).toBe(false);
    expect(isCubeId('pyraminx')).toBe(false);
  });

  it('gives each cube with its notation and the settings it is drawn with', async () => {
    for (const id of CUBE_IDS) {
      const kit = await loadPuzzleKit(id);
      const size = Number(id[0]);
      expect(kit.puzzle.id).toBe(id);
      expect(kit.puzzle.pieces.length).toBe(size ** 3 - (size - 2) ** 3);
      // The notation is the puzzle's own: a typed move can be applied to it.
      const state = applyMoves(kit.puzzle, solvedState(kit.puzzle), kit.notation.parse("R U'"));
      expect(isSolved(kit.puzzle, state)).toBe(false);
      // One piece is one unit wide; the core measures in half pieces.
      expect(kit.look.scale).toBe(0.5);
      expect(kit.look.width).toBe(size);
      // Every colour the puzzle uses has a colour to draw.
      const used = new Set(kit.puzzle.pieces.flatMap((piece) => piece.stickers.map((sticker) => sticker.colour)));
      for (const colour of used) expect(kit.look.colours[colour]).toMatch(/^#[0-9a-f]{6}$/);
      expect(kit.look.colours).toBe(STICKER_COLORS);
    }
  });

  it('draws every cube like the 3x3 track\'s own view: same colours, piece size and sticker size', async () => {
    const { look } = await loadPuzzleKit('5x5');
    // The numbers of src/render/CubeScene.ts.
    expect(look).toMatchObject({ bodySize: 0.98, bodyColour: '#14161a', stickerSize: 0.86, stickerRadius: 0.1, stickerLift: 0.492 });
  });

  it('builds a puzzle and its group toolkit once', async () => {
    const first = await loadPuzzleKit('4x4');
    const again = await loadPuzzleKit('4x4');
    expect(again).toBe(first);
    expect(first.toolkit()).toBe(first.toolkit());
    expect(first.toolkit().puzzle).toBe(first.puzzle);
  });

  it('refuses an id it does not know', async () => {
    await expect(loadPuzzleKit('9x9x9')).rejects.toThrow('There is no puzzle called "9x9x9".');
    await expect(loadPuzzleKit('')).rejects.toThrow(/no puzzle called/);
  });
});
