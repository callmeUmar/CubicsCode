import { describe, expect, it } from 'vitest';
import {
  CUBE_SIZES,
  applyMove,
  applyMoves,
  buildToolkit,
  cubeNotation,
  cubePuzzle,
  invariantVector,
  isPictureReachable,
  isReachable,
  lookAlikes,
  packVector,
  picture,
  randomState,
  rotateWhole,
  sameState,
  seededRandom,
  solvedState,
  stateCounts,
  statePermutation,
  unpackVector,
  type GroupToolkit,
  type PuzzleState,
} from '..';
import { exchanged, randomAssembly, reassembled, turnedInPlace } from '../testing/assemblies';
import { describeRandomStateSuite } from '../testing/randomStateSuite';

const toolkits = new Map<number, GroupToolkit>(CUBE_SIZES.map((size) => [size, buildToolkit(cubePuzzle(size))]));
const toolkitOf = (size: number) => toolkits.get(size)!;
const factorial = (n: number): bigint => (n <= 1 ? 1n : BigInt(n) * factorial(n - 1));

for (const size of CUBE_SIZES) {
  describeRandomStateSuite(toolkitOf(size), { seed: 3000 + size, states: size <= 5 ? 300 : 120 });
}

describe('the frame: what is held still', () => {
  it('odd cubes hold their six face centres; even cubes hold one corner', () => {
    for (const size of CUBE_SIZES) {
      const { puzzle } = toolkitOf(size);
      const stickers = puzzle.reference.map((piece) => puzzle.pieces[piece].stickers.length);
      expect(stickers).toEqual(size % 2 === 1 ? [1, 1, 1, 1, 1, 1] : [3]);
    }
  });

  it('the frame moves are the single layers that leave the reference in place: all but one layer of each axis', () => {
    for (const size of CUBE_SIZES) {
      const toolkit = toolkitOf(size);
      expect(toolkit.frameMoves.length).toBe(3 * (size - 1));
      const left = toolkit.frameMoves.map((move) => move.from);
      // Odd: the middle layer is left out. Even: the layer holding the corner (layer 0) is.
      const missing = size % 2 === 1 ? (size - 1) / 2 : 0;
      expect(left.includes(missing)).toBe(false);
      for (const move of toolkit.frameMoves) expect(move).toMatchObject({ from: move.to, turns: 1 });
    }
  });

  it('no frame move moves a reference piece out of its place, and every other layer does', () => {
    for (const size of CUBE_SIZES) {
      const toolkit = toolkitOf(size);
      const { puzzle } = toolkit;
      const solved = solvedState(puzzle);
      const inPlace = (state: PuzzleState) =>
        puzzle.reference.every((piece) => toolkit.posePosition[state[piece]] === toolkit.posePosition[solved[piece]]);
      for (const axis of puzzle.axes) {
        for (let layer = 0; layer < axis.layerCount; layer++) {
          const move = { axis: axis.index, from: layer, to: layer, turns: 1 };
          const isFrame = toolkit.frameMoves.some((m) => m.axis === move.axis && m.from === layer);
          expect(inPlace(applyMove(puzzle, solved, move))).toBe(isFrame);
        }
      }
    }
  });
});

describe('positions and turns in place', () => {
  it('every pose is one position and one turn, and back', () => {
    for (const size of CUBE_SIZES) {
      const toolkit = toolkitOf(size);
      const { puzzle } = toolkit;
      expect(toolkit.positionCount).toBe(puzzle.pieces.length);
      for (let pose = 0; pose < puzzle.poseCount; pose++) {
        expect(toolkit.poseAt[toolkit.posePosition[pose]][toolkit.poseTurn[pose]]).toBe(pose);
      }
      // A piece at home is in its home position, not turned.
      for (const piece of puzzle.pieces) {
        expect(toolkit.homePiece[toolkit.posePosition[piece.homePose]]).toBe(piece.index);
        expect(toolkit.poseTurn[piece.homePose]).toBe(0);
      }
    }
  });

  it('move-orbits split the positions, and a held piece is an orbit of its own', () => {
    for (const size of CUBE_SIZES) {
      const toolkit = toolkitOf(size);
      const all = toolkit.moveOrbits.flatMap((orbit) => orbit.positions);
      expect(new Set(all).size).toBe(toolkit.positionCount);
      expect(all.length).toBe(toolkit.positionCount);
      for (const piece of toolkit.puzzle.reference) {
        const orbit = toolkit.moveOrbits[toolkit.positionMoveOrbit[toolkit.posePosition[toolkit.puzzle.pieces[piece].homePose]]];
        expect(orbit.positions.length).toBe(1);
      }
    }
  });
});

describe('invariants', () => {
  it('the solved puzzle has every invariant number at zero', () => {
    for (const size of CUBE_SIZES) {
      const toolkit = toolkitOf(size);
      const vector = invariantVector(toolkit, solvedState(toolkit.puzzle))!;
      expect(vector.every((value) => value === 0)).toBe(true);
      expect(toolkit.reachableClasses.has(packVector(toolkit.components, vector))).toBe(true);
    }
  });

  it('packing a list of numbers and unpacking it gives the list back', () => {
    const { components } = toolkitOf(7);
    const random = seededRandom(5);
    for (let i = 0; i < 200; i++) {
      const vector = components.map((component) => Math.floor(random() * component.modulus));
      expect(unpackVector(components, packVector(components, vector))).toEqual(vector);
    }
  });

  it('the numbers add up when one sequence follows another', () => {
    // This is the property everything rests on, checked directly on random frame-move sequences.
    for (const size of CUBE_SIZES) {
      const toolkit = toolkitOf(size);
      const { puzzle, components } = toolkit;
      const random = seededRandom(900 + size);
      const sequence = () =>
        Array.from({ length: 1 + Math.floor(random() * 25) }, () => {
          const move = toolkit.frameMoves[Math.floor(random() * toolkit.frameMoves.length)];
          return { ...move, turns: 1 + Math.floor(random() * 3) };
        });
      for (let i = 0; i < 30; i++) {
        const [a, b] = [sequence(), sequence()];
        const solved = solvedState(puzzle);
        const va = invariantVector(toolkit, applyMoves(puzzle, solved, a))!;
        const vb = invariantVector(toolkit, applyMoves(puzzle, solved, b))!;
        const vab = invariantVector(toolkit, applyMoves(puzzle, solved, [...a, ...b]))!;
        expect(vab).toEqual(va.map((value, k) => (value + vb[k]) % components[k].modulus));
      }
    }
  });

  it('a state that is not the puzzle put together has no invariant numbers', () => {
    const toolkit = toolkitOf(3);
    const solved = solvedState(toolkit.puzzle);
    // Two pieces in the same place.
    expect(invariantVector(toolkit, reassembled(solved, new Map([[0, solved[1]]])))).toBeNull();
    // A piece given a pose of another kind of piece.
    const corner = toolkit.puzzle.pieces.find((piece) => piece.stickers.length === 3)!;
    const edge = toolkit.puzzle.pieces.find((piece) => piece.stickers.length === 2)!;
    expect(invariantVector(toolkit, reassembled(solved, new Map([[corner.index, solved[edge.index]]])))).toBeNull();
    expect(isReachable(toolkit, reassembled(solved, new Map([[corner.index, solved[edge.index]]])))).toBe(false);
    expect(statePermutation(toolkit, reassembled(solved, new Map([[0, solved[1]]])))).toBeNull();
    expect(isReachable(toolkit, new Uint16Array(3))).toBe(false);
  });
});

describe('state counts', () => {
  it('agree with the published formulas', () => {
    // English Wikipedia, read on 2026-10-10: "Pocket Cube", "Rubik's Cube", "Rubik's Revenge", "Professor's
    // Cube", "V-Cube 6", "V-Cube 7". These are a check on the computed numbers, not their source.
    const f = factorial;
    const published: Record<number, bigint> = {
      2: f(7) * 3n ** 6n,
      3: f(8) * 3n ** 7n * f(12) * 2n ** 10n,
      4: (f(8) * 3n ** 7n * f(24) ** 2n) / 24n ** 7n,
      5: (f(8) * 3n ** 7n * f(12) * 2n ** 10n * f(24) ** 3n) / 24n ** 12n,
      6: (f(8) * 3n ** 7n * f(24) ** 6n) / 24n ** 25n,
      7: (f(8) * 3n ** 7n * f(12) * 2n ** 10n * f(24) ** 8n) / 24n ** 36n,
    };
    for (const size of CUBE_SIZES) expect(stateCounts(toolkitOf(size)).pictures, `${size}x${size}`).toBe(published[size]);
  });

  it('count pictures as identical states divided by the reachable rearrangements that look solved', () => {
    for (const size of CUBE_SIZES) {
      const counts = stateCounts(toolkitOf(size));
      expect(counts.pictures * counts.reachableLookAlikeRearrangements).toBe(counts.identicalStates);
      expect(counts.reachableLookAlikeRearrangements <= counts.lookAlikeRearrangements).toBe(true);
      expect(counts.rotations).toBe(24);
      expect(BigInt(counts.reachableClasses) <= counts.classes).toBe(true);
    }
  });

  it('the 2x2 has nothing that looks alike, so its pictures are its states', () => {
    const counts = stateCounts(toolkitOf(2));
    expect(counts.lookAlikeRearrangements).toBe(1n);
    expect(counts.pictures).toBe(counts.identicalStates);
    expect(lookAlikes(toolkitOf(2)).groups).toEqual([]);
  });
});

describe('look-alikes', () => {
  it('on odd cubes each face centre can be turned four ways unseen, and nothing else can', () => {
    for (const size of [3, 5, 7]) {
      const toolkit = toolkitOf(size);
      const { hiddenTurns } = lookAlikes(toolkit);
      toolkit.puzzle.pieces.forEach((piece) => {
        expect(hiddenTurns[piece.index]).toBe(toolkit.puzzle.reference.includes(piece.index) ? 4 : 1);
      });
    }
    for (const size of [2, 4, 6]) expect(lookAlikes(toolkitOf(size)).hiddenTurns.every((turns) => turns === 1)).toBe(true);
  });

  it('pieces that look alike are one-sticker pieces of one colour in one orbit, four at a time', () => {
    for (const size of CUBE_SIZES) {
      const toolkit = toolkitOf(size);
      const { puzzle } = toolkit;
      const { groups } = lookAlikes(toolkit);
      for (const group of groups) {
        expect(group.length).toBe(4);
        const first = puzzle.pieces[group[0]];
        for (const piece of group) {
          expect(puzzle.pieces[piece].stickers.length).toBe(1);
          expect(puzzle.pieces[piece].stickers[0].colour).toBe(first.stickers[0].colour);
          expect(puzzle.pieces[piece].orbit).toBe(first.orbit);
        }
      }
      // Every movable one-sticker piece is in a group; six colours for each such orbit.
      const movableCentres = puzzle.pieces.filter((piece) => piece.stickers.length === 1 && !puzzle.reference.includes(piece.index));
      expect(groups.flat().length).toBe(movableCentres.length);
      expect(groups.length).toBe(movableCentres.length / 4);
    }
  });

  it('edge pieces with the same two colours do not look alike: in each other\'s places they show flipped', () => {
    const toolkit = toolkitOf(4);
    const { puzzle } = toolkit;
    const solved = solvedState(puzzle);
    const edges = puzzle.pieces.filter((piece) => piece.stickers.length === 2);
    const colours = (index: number) => puzzle.pieces[index].stickers.map((s) => s.colour).sort().join('');
    const first = edges[0];
    const twin = edges.find((piece) => piece.index !== first.index && colours(piece.index) === colours(first.index))!;
    expect(twin).toBeDefined();
    const swapped = exchanged(solved, first.index, twin.index);
    expect(picture(puzzle, swapped)).not.toEqual(picture(puzzle, solved));
    expect(lookAlikes(toolkit).groups.flat()).not.toContain(first.index);
  });
});

describe('isReachable: exact states', () => {
  it('one corner twisted in place cannot be reached, on any size', () => {
    for (const size of CUBE_SIZES) {
      const toolkit = toolkitOf(size);
      const { puzzle } = toolkit;
      const solved = solvedState(puzzle);
      const corners = puzzle.pieces.filter((piece) => piece.stickers.length === 3);
      for (const corner of [corners[0], corners[7]]) {
        expect(isReachable(toolkit, turnedInPlace(toolkit, solved, corner.index, 1))).toBe(false);
        expect(isReachable(toolkit, turnedInPlace(toolkit, solved, corner.index, 2))).toBe(false);
      }
      // One corner twisted each way can be.
      const both = turnedInPlace(toolkit, turnedInPlace(toolkit, solved, corners[1].index, 1), corners[2].index, 2);
      expect(isReachable(toolkit, both)).toBe(true);
    }
  });

  it('one middle edge flipped in place cannot be reached, on odd sizes', () => {
    for (const size of [3, 5, 7]) {
      const toolkit = toolkitOf(size);
      const { puzzle } = toolkit;
      const solved = solvedState(puzzle);
      const middle = puzzle.pieces.filter((piece) => piece.stickers.length === 2 && puzzle.orbits[piece.orbit].orientations === 2);
      expect(middle.length).toBe(12);
      expect(isReachable(toolkit, turnedInPlace(toolkit, solved, middle[0].index, 1))).toBe(false);
      expect(isReachable(toolkit, turnedInPlace(toolkit, turnedInPlace(toolkit, solved, middle[0].index, 1), middle[5].index, 1))).toBe(true);
    }
  });

  it('does not depend on how the puzzle is held', () => {
    for (const size of CUBE_SIZES) {
      const toolkit = toolkitOf(size);
      const { puzzle } = toolkit;
      const random = seededRandom(40 + size);
      for (let i = 0; i < 10; i++) {
        const state = randomAssembly(toolkit, random);
        const verdict = isReachable(toolkit, state);
        for (const r of [1, 7, 13, 23]) expect(isReachable(toolkit, rotateWhole(puzzle, state, r))).toBe(verdict);
      }
    }
  });
});

describe('isPictureReachable: what can be seen', () => {
  it('the solved picture is reachable however the cube is held', () => {
    for (const size of CUBE_SIZES) {
      const toolkit = toolkitOf(size);
      const { puzzle } = toolkit;
      const solved = solvedState(puzzle);
      for (const r of [0, 5, 11, 17]) expect(isPictureReachable(toolkit, picture(puzzle, rotateWhole(puzzle, solved, r)))).toBe(true);
    }
  });

  it('a picture that is not the puzzle at all is not reachable', () => {
    const toolkit = toolkitOf(4);
    const solvedPicture = picture(toolkit.puzzle, solvedState(toolkit.puzzle));
    expect(isPictureReachable(toolkit, solvedPicture.slice(1))).toBe(false);
    // One sticker recoloured: 17 of one colour and 15 of another.
    const recoloured = [...solvedPicture];
    recoloured[0] = recoloured[0] === 'U' ? 'D' : 'U';
    expect(isPictureReachable(toolkit, recoloured)).toBe(false);
    expect(isPictureReachable(toolkit, solvedPicture.map(() => 'U'))).toBe(false);
  });

  it('on the 2x2, where nothing looks alike, a picture is reachable exactly when its state is', () => {
    const toolkit = toolkitOf(2);
    const random = seededRandom(22);
    for (let i = 0; i < 200; i++) {
      const state = randomAssembly(toolkit, random);
      expect(isPictureReachable(toolkit, picture(toolkit.puzzle, state))).toBe(isReachable(toolkit, state));
    }
  });

  it('shuffling look-alike pieces and turning centres unseen never changes the picture or its verdict', () => {
    for (const size of [3, 4, 5, 6, 7]) {
      const toolkit = toolkitOf(size);
      const { puzzle } = toolkit;
      const alike = lookAlikes(toolkit);
      const random = seededRandom(60 + size);
      let exactlyUnreachable = 0;
      for (let i = 0; i < 20; i++) {
        const reachable = randomState(toolkit, random);
        let state = reachable;
        // A look-alike piece goes where another is, turned to fit: use the piece's own pose in each place.
        for (let k = 0; k < 5 && alike.groups.length > 0; k++) {
          const group = alike.groups[Math.floor(random() * alike.groups.length)];
          const [a, b] = [group[Math.floor(random() * 4)], group[Math.floor(random() * 4)]];
          if (a !== b) state = exchanged(state, a, b);
        }
        for (const piece of puzzle.reference) {
          if (alike.hiddenTurns[piece] > 1) state = turnedInPlace(toolkit, state, piece, Math.floor(random() * 4));
        }
        expect(picture(puzzle, state)).toEqual(picture(puzzle, reachable));
        expect(isPictureReachable(toolkit, picture(puzzle, state))).toBe(true);
        if (!isReachable(toolkit, state)) exactlyUnreachable++;
      }
      // Some of those rearrangements cannot be reached piece for piece, yet their picture can: the look-alike rule at work.
      expect(exactlyUnreachable).toBeGreaterThan(0);
    }
  });

  it('on the 4x4, two corners swapped cannot be reached piece for piece, but the picture can', () => {
    const toolkit = toolkitOf(4);
    const { puzzle } = toolkit;
    const solved = solvedState(puzzle);
    const corners = puzzle.pieces.filter((piece) => piece.stickers.length === 3 && !puzzle.reference.includes(piece.index));
    const swapped = exchanged(solved, corners[0].index, corners[1].index);
    expect(isReachable(toolkit, swapped)).toBe(false);
    expect(isPictureReachable(toolkit, picture(puzzle, swapped))).toBe(true);
    // On the 3x3 the same change cannot be reached either way: there is nothing that looks alike to absorb it.
    const three = toolkitOf(3);
    const corners3 = three.puzzle.pieces.filter((piece) => piece.stickers.length === 3);
    const swapped3 = exchanged(solvedState(three.puzzle), corners3[0].index, corners3[1].index);
    expect(isReachable(three, swapped3)).toBe(false);
    expect(isPictureReachable(three, picture(three.puzzle, swapped3))).toBe(false);
  });

  it('on any size, one twisted corner cannot be seen away', () => {
    for (const size of CUBE_SIZES) {
      const toolkit = toolkitOf(size);
      const { puzzle } = toolkit;
      const random = seededRandom(80 + size);
      const corner = puzzle.pieces.filter((piece) => piece.stickers.length === 3)[3];
      for (let i = 0; i < 5; i++) {
        const twisted = turnedInPlace(toolkit, randomState(toolkit, random), corner.index, 1);
        expect(isPictureReachable(toolkit, picture(puzzle, twisted))).toBe(false);
      }
    }
  });
});

describe('random states', () => {
  it('on the 2x2, every free corner is equally likely in every place, turned every way', () => {
    const toolkit = toolkitOf(2);
    const { puzzle } = toolkit;
    const random = seededRandom(2020);
    const draws = 21_000;
    const free = puzzle.pieces.filter((piece) => !puzzle.reference.includes(piece.index));
    expect(free.length).toBe(7);
    const counts = new Map<string, number>();
    for (let i = 0; i < draws; i++) {
      const state = randomState(toolkit, random);
      for (const piece of free) {
        const key = `${piece.index}:${toolkit.posePosition[state[piece.index]]}:${toolkit.poseTurn[state[piece.index]]}`;
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
    }
    // 7 pieces x 7 places x 3 turns, about 1,000 each.
    expect(counts.size).toBe(7 * 7 * 3);
    for (const count of counts.values()) {
      expect(count).toBeGreaterThan(850);
      expect(count).toBeLessThan(1150);
    }
  });

  it('a random state is a new array each time and never changes the solved state', () => {
    const toolkit = toolkitOf(5);
    const solved = solvedState(toolkit.puzzle);
    const random = seededRandom(1);
    const a = randomState(toolkit, random);
    const b = randomState(toolkit, random);
    expect(a).not.toBe(b);
    expect(sameState(a, b)).toBe(false);
    expect(sameState(solvedState(toolkit.puzzle), solved)).toBe(true);
  });

  it('a notation scramble is one of the states the generator can make (same reachable set)', () => {
    const toolkit = toolkitOf(6);
    const state = applyMoves(toolkit.puzzle, solvedState(toolkit.puzzle), cubeNotation(6).parse("3Rw U2 2-3Fw' x 2L D' 3Uw2 B"));
    expect(isReachable(toolkit, state)).toBe(true);
  });
});
