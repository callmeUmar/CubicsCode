import { describe, expect, it } from 'vitest';
import {
  CUBE_DESCRIPTIONS,
  CUBE_FACES,
  CUBE_SIZES,
  allMoves,
  applyMove,
  applyMoves,
  checkMove,
  cubeGeometry,
  cubeNotation,
  cubePuzzle,
  cubeStickerIndex,
  isSolved,
  moveOrder,
  orbitTable,
  picture,
  sameState,
  solvedState,
  type PuzzleState,
} from '..';
import { describePuzzleSuite } from '../testing/puzzleSuite';

describe('the cube descriptions', () => {
  it('cover 2x2 to 7x7, each described by its size alone', () => {
    expect(CUBE_DESCRIPTIONS.map((d) => d.id)).toEqual(['2x2', '3x3', '4x4', '5x5', '6x6', '7x7']);
    for (const description of CUBE_DESCRIPTIONS) {
      expect(description).toEqual({ id: description.id, name: `${description.id} cube`, shape: 'cube', size: description.size });
      expect(cubePuzzle(description.size).id).toBe(description.id);
    }
  });

  it('are built once', () => {
    expect(cubePuzzle(4)).toBe(cubePuzzle(4));
  });

  it('refuse a cube with fewer than two layers', () => {
    expect(() => cubeGeometry(1)).toThrow(/at least 2 layers/);
    expect(() => cubeGeometry(2.5)).toThrow(/at least 2 layers/);
  });
});

for (const size of CUBE_SIZES) {
  const puzzle = cubePuzzle(size);
  const notation = cubeNotation(size);

  describePuzzleSuite(puzzle, notation, { seed: 1000 + size });

  describe(`the ${puzzle.name}`, () => {
    const solved = solvedState(puzzle);

    it('has the pieces and stickers its size gives', () => {
      // Every small cube except the hidden block inside; size x size stickers on each of six faces.
      expect(puzzle.pieces.length).toBe(size ** 3 - (size - 2) ** 3);
      expect(puzzle.sites.length).toBe(6 * size * size);
      expect(puzzle.pieces.reduce((sum, piece) => sum + piece.stickers.length, 0)).toBe(6 * size * size);
      expect(puzzle.axes.map((axis) => [axis.name, axis.layerCount, axis.turnAngle, axis.order])).toEqual([
        ['x', size, 90, 4],
        ['y', size, 90, 4],
        ['z', size, 90, 4],
      ]);
    });

    it('has every layer of every axis turnable, by a quarter, a half and three quarters', () => {
      // Per axis: every block of neighbouring layers (size * (size + 1) / 2 of them), three amounts each.
      expect(allMoves(puzzle).length).toBe(3 * ((size * (size + 1)) / 2) * 3);
      for (let axis = 0; axis < 3; axis++) {
        for (let layer = 0; layer < size; layer++) {
          expect(moveOrder(puzzle, { axis, from: layer, to: layer, turns: 1 })).toBe(4);
          expect(moveOrder(puzzle, { axis, from: layer, to: layer, turns: 2 })).toBe(2);
          expect(moveOrder(puzzle, { axis, from: layer, to: layer, turns: 3 })).toBe(4);
        }
      }
    });

    it('has orbits in which pieces times orientations is the number of whole-cube rotations', () => {
      const rows = orbitTable(puzzle);
      for (const row of rows) expect(row.pieces * row.orientations).toBe(puzzle.rotations.size);
      expect(rows.reduce((sum, row) => sum + row.pieces, 0)).toBe(puzzle.pieces.length);
      expect(puzzle.poseCount).toBe(rows.length * puzzle.rotations.size);
      // Each piece is in exactly one orbit, with pieces of its own kind.
      const seen = new Set<number>();
      for (const orbit of puzzle.orbits) {
        for (const piece of orbit.pieces) {
          expect(seen.has(piece)).toBe(false);
          seen.add(piece);
          expect(puzzle.pieces[piece].orbit).toBe(orbit.index);
          expect(puzzle.pieces[piece].stickers.length).toBe(orbit.stickersPerPiece);
        }
      }
      expect(seen.size).toBe(puzzle.pieces.length);
    });

    it('has exactly one orbit of corners: eight pieces with three stickers', () => {
      const corners = orbitTable(puzzle).filter((row) => row.stickersPerPiece === 3);
      expect(corners.map((row) => [row.pieces, row.orientations])).toEqual([[8, 3]]);
    });

    it('shows one colour on each face when solved, in the order U R F D L B', () => {
      const shown = picture(puzzle, solved);
      CUBE_FACES.forEach((face, f) => {
        expect(new Set(shown.slice(f * size * size, (f + 1) * size * size))).toEqual(new Set([face]));
      });
      expect(cubeStickerIndex(size, 'U', 0, 0)).toBe(0);
      expect(cubeStickerIndex(size, 'B', size - 1, size - 1)).toBe(6 * size * size - 1);
      expect(puzzle.sites[cubeStickerIndex(size, 'F', 0, size - 1)]).toMatchObject({ face: 'F', position: [size - 1, size - 1, size - 1] });
    });

    it('turns R, U and F clockwise as seen from outside', () => {
      const after = (text: string) => picture(puzzle, applyMoves(puzzle, solved, notation.parse(text)));
      const at = (shown: readonly string[], face: (typeof CUBE_FACES)[number], row: number, col: number) => shown[cubeStickerIndex(size, face, row, col)];
      const last = size - 1;
      // R carries the front face's right column up onto the top.
      expect(at(after('R'), 'U', 0, last)).toBe('F');
      expect(at(after('R'), 'F', 0, last)).toBe('D');
      // U carries the front face's top row round to the left face.
      expect(at(after('U'), 'L', 0, 0)).toBe('F');
      expect(at(after('U'), 'F', 0, 0)).toBe('R');
      // F carries the top face's bottom row onto the right face.
      expect(at(after('F'), 'R', 0, 0)).toBe('U');
      expect(at(after('F'), 'U', last, 0)).toBe('L');
      // L, D and B are clockwise seen from their own side, so each is the mirror image of its opposite.
      expect(at(after('L'), 'F', 0, 0)).toBe('U');
      expect(at(after('D'), 'R', last, 0)).toBe('F');
      expect(at(after('B'), 'U', 0, 0)).toBe('R');
    });

    it('rejects moves it does not have', () => {
      expect(() => checkMove(puzzle, { axis: 3, from: 0, to: 0, turns: 1 })).toThrow(/no axis/);
      expect(() => checkMove(puzzle, { axis: 0, from: 0, to: size, turns: 1 })).toThrow(/no block of layers/);
      expect(() => checkMove(puzzle, { axis: 0, from: 1, to: 0, turns: 1 })).toThrow(/no block of layers/);
      expect(() => checkMove(puzzle, { axis: 0, from: 0, to: 0, turns: 0 })).toThrow(/1 to 3 steps/);
      expect(() => checkMove(puzzle, { axis: 0, from: 0, to: 0, turns: 4 })).toThrow(/1 to 3 steps/);
      expect(() => applyMove(puzzle, solved, { axis: 0, from: 0, to: 0, turns: 1.5 })).toThrow(/1 to 3 steps/);
    });

    it('is solved again after the same face is turned four times, and after x y z style turns of the whole cube', () => {
      expect(sameState(applyMoves(puzzle, solved, notation.parse('R R R R')), solved)).toBe(true);
      const turned = applyMoves(puzzle, solved, notation.parse("x y2 z'"));
      expect(isSolved(puzzle, turned)).toBe(true);
      expect(sameState(turned, solved)).toBe(false);
    });
  });
}

/** A copy of a state with some pieces given other poses: a puzzle taken apart and put back differently. */
function reassembled(state: PuzzleState, changes: ReadonlyMap<number, number>): PuzzleState {
  return Uint16Array.from({ length: state.length }, (_, piece) => changes.get(piece) ?? state[piece]);
}

describe('orientation that cannot be seen', () => {
  it('odd cubes: a face turn turns the centre piece of that face, which shows in its pose and not in the picture', () => {
    for (const size of [3, 5, 7]) {
      const puzzle = cubePuzzle(size);
      const solved = solvedState(puzzle);
      const rotations = puzzle.rotations.size;
      const centre = puzzle.pieces.findIndex((piece) => piece.home[0] === 0 && piece.home[1] === size - 1 && piece.home[2] === 0);
      expect(puzzle.pieces[centre].stickers.map((sticker) => sticker.colour)).toEqual(['U']);
      const turned = applyMove(puzzle, solved, { axis: 1, from: size - 1, to: size - 1, turns: 1 });
      expect(turned[centre]).not.toBe(solved[centre]);
      const places = puzzle.stickerPlaces[centre];
      expect(places[turned[centre] % rotations]).toBe(places[solved[centre] % rotations]);
    }
  });

  it('a centre turned in place gives the same picture but not the identical state', () => {
    const puzzle = cubePuzzle(3);
    const solved = solvedState(puzzle);
    const rotations = puzzle.rotations.size;
    const centre = puzzle.pieces.findIndex((piece) => piece.stickers.length === 1);
    const places = puzzle.stickerPlaces[centre];
    const base = solved[centre] - (solved[centre] % rotations);
    // Every other pose that keeps the centre in its own place.
    const inPlace: number[] = [];
    for (let r = 0; r < rotations; r++) {
      if (base + r !== solved[centre] && places[r] === places[solved[centre] % rotations]) inPlace.push(base + r);
    }
    expect(inPlace.length).toBe(puzzle.orbits[puzzle.pieces[centre].orbit].orientations - 1);
    for (const pose of inPlace) {
      const state = reassembled(solved, new Map([[centre, pose]]));
      expect(picture(puzzle, state)).toEqual(picture(puzzle, solved));
      expect(isSolved(puzzle, state)).toBe(true);
      expect(sameState(state, solved)).toBe(false);
    }
  });

  it('even cubes have no one-sticker piece that can turn in place', () => {
    for (const size of [2, 4, 6]) {
      const single = orbitTable(cubePuzzle(size)).filter((row) => row.stickersPerPiece === 1);
      expect(single.every((row) => row.orientations === 1)).toBe(true);
    }
  });
});

describe('pieces that look alike', () => {
  it('swapping two centres of one colour gives the same picture but not the identical state', () => {
    for (const size of [4, 5, 6, 7]) {
      const puzzle = cubePuzzle(size);
      const solved = solvedState(puzzle);
      // Two one-sticker pieces of the same orbit and the same colour.
      const first = puzzle.pieces.find((piece) => piece.stickers.length === 1 && puzzle.orbits[piece.orbit].pieces.length > 6)!;
      const second = puzzle.pieces.find(
        (piece) => piece.index !== first.index && piece.orbit === first.orbit && piece.stickers[0].colour === first.stickers[0].colour,
      )!;
      const state = reassembled(solved, new Map([[first.index, solved[second.index]], [second.index, solved[first.index]]]));
      expect(picture(puzzle, state)).toEqual(picture(puzzle, solved));
      expect(isSolved(puzzle, state)).toBe(true);
      expect(sameState(state, solved)).toBe(false);
    }
  });

  it('swapping two centres of different colours does show', () => {
    const puzzle = cubePuzzle(4);
    const solved = solvedState(puzzle);
    const first = puzzle.pieces.find((piece) => piece.stickers.length === 1)!;
    const second = puzzle.pieces.find((piece) => piece.orbit === first.orbit && piece.stickers[0].colour !== first.stickers[0].colour)!;
    const state = reassembled(solved, new Map([[first.index, solved[second.index]], [second.index, solved[first.index]]]));
    expect(picture(puzzle, state)).not.toEqual(picture(puzzle, solved));
    expect(isSolved(puzzle, state)).toBe(false);
  });
});
