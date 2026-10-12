/**
 * Slow checks of the group toolkit (`npm run test:slow`): the ones that list
 * every state of a puzzle or build large exact groups.
 */
import { describe, expect, it } from 'vitest';
import {
  CUBE_SIZES,
  buildChain,
  buildToolkit,
  cubePuzzle,
  frameChain,
  isReachable,
  poseTable,
  rotateWhole,
  seededRandom,
  solvedState,
  stateCounts,
  stickerTable,
  type GroupToolkit,
  type PuzzleState,
} from '..';
import { randomAssembly, turnedInPlace } from '../testing/assemblies';

const toolkits = new Map<number, GroupToolkit>(CUBE_SIZES.map((size) => [size, buildToolkit(cubePuzzle(size))]));

describe('2x2: every state listed one by one', () => {
  const toolkit = toolkits.get(2)!;
  const { puzzle } = toolkit;
  /** One number for a state: its eight poses as digits in base 24. */
  const key = (state: PuzzleState) => {
    let code = 0;
    for (let piece = 0; piece < state.length; piece++) code = code * puzzle.poseCount + state[piece];
    return code;
  };
  // Every turn of every frame move, as pose tables.
  const tables = toolkit.frameMoves.flatMap((move) => [1, 2, 3].map((turns) => poseTable(puzzle, { ...move, turns })));
  const seen = new Set<number>();
  const byDistance: number[] = [];

  it('lists them by turning the three free layers until nothing new appears', () => {
    let frontier: Uint16Array[] = [Uint16Array.from(solvedState(puzzle) as Uint16Array)];
    seen.add(key(frontier[0]));
    while (frontier.length > 0) {
      byDistance.push(frontier.length);
      const next: Uint16Array[] = [];
      for (const state of frontier) {
        for (const table of tables) {
          const to = state.map((pose) => table[pose]);
          const code = key(to);
          if (!seen.has(code)) {
            seen.add(code);
            next.push(to);
          }
        }
      }
      frontier = next;
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it('finds exactly as many states as the toolkit counts, by invariants and by Schreier-Sims', () => {
    const counts = stateCounts(toolkit);
    expect(BigInt(seen.size)).toBe(counts.identicalStates);
    expect(BigInt(seen.size)).toBe(counts.pictures);
    expect(BigInt(seen.size)).toBe(frameChain(toolkit).order());
    expect(byDistance.reduce((a, b) => a + b, 0)).toBe(seen.size);
  });

  it('the reachability checker agrees with the list on 3,000 corners-put-back-at-random cubes', () => {
    const random = seededRandom(2222);
    let reachable = 0;
    for (let i = 0; i < 3000; i++) {
      const state = randomAssembly(toolkit, random);
      // Listed means: held some way, it is one of the states found.
      const listed = puzzle.rotations.elements.some((_, r) => seen.has(key(rotateWhole(puzzle, state, r))));
      expect(isReachable(toolkit, state)).toBe(listed);
      if (listed) reachable++;
    }
    expect(reachable).toBeGreaterThan(500);
    expect(reachable).toBeLessThan(2500);
  });
});

describe('whole-puzzle rotations are counted once', () => {
  it.each(CUBE_SIZES.map((size) => [`${size}x${size}`, size] as const))('%s: turning every layer gives exactly 24 times the states of the held puzzle', (_name, size) => {
    const toolkit = toolkits.get(size)!;
    const { puzzle } = toolkit;
    const everyLayer = puzzle.axes.flatMap((axis) =>
      Array.from({ length: axis.layerCount }, (_, layer) => poseTable(puzzle, { axis: axis.index, from: layer, to: layer, turns: 1 })),
    );
    const all = buildChain(everyLayer, puzzle.poseCount).order();
    const held = frameChain(toolkit).order();
    expect(all).toBe(held * BigInt(puzzle.rotations.size));
    expect(held).toBe(stateCounts(toolkit).identicalStates);
  });
});

describe('the sticker shuffles give the same count as the pieces', () => {
  it.each(CUBE_SIZES.map((size) => [`${size}x${size}`, size] as const))('%s: states of the stickers, times the reachable unseen turns, is the states of the pieces', (_name, size) => {
    const toolkit = toolkits.get(size)!;
    const { puzzle } = toolkit;
    // The same frame moves as shuffles of sticker places, derived from the geometry without pieces.
    const shuffles = toolkit.frameMoves.map((move) => {
      const source = stickerTable(puzzle, move);
      const image = new Uint16Array(source.length);
      source.forEach((from, to) => (image[from] = to));
      return image;
    });
    const stickerStates = buildChain(shuffles, puzzle.sites.length).order();
    // A sticker shuffle cannot see a one-sticker piece turned in its own place. Count the reachable ways of
    // turning the held centres unseen, by trying every combination.
    const solved = solvedState(puzzle);
    const turnable = puzzle.reference.filter((piece) => puzzle.pieces[piece].stickers.length === 1);
    let unseen = 0;
    const tryAll = (index: number, state: PuzzleState): void => {
      if (index === turnable.length) {
        if (isReachable(toolkit, state)) unseen++;
        return;
      }
      for (let turns = 0; turns < 4; turns++) tryAll(index + 1, turnedInPlace(toolkit, state, turnable[index], turns));
    };
    tryAll(0, solved);
    expect(stickerStates * BigInt(unseen)).toBe(stateCounts(toolkit).identicalStates);
    // Even cubes have nothing that turns unseen; odd cubes can reach half of the 4^6 ways.
    expect(unseen).toBe(size % 2 === 0 ? 1 : 4 ** 6 / 2);
  });
});
