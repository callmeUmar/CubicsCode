/**
 * Slow checks of the solvers (`npm run test:slow`).
 */
import { describe, expect, it } from 'vitest';
import {
  CUBE_SEARCH_DEPTH,
  CUBE_SIZES,
  applyMoves,
  buildToolkit,
  countMoves,
  cubePuzzle,
  isSolved,
  randomState,
  rotateWhole,
  seededRandom,
  solvedTest,
  stateCounts,
} from '../core';
import { blockMoves, blockMovesUpToRotation, createOptimalSolver, searchShortest } from '../core/solvers';
import { listEveryState } from '../core/testing/exhaustive';
import { nodeSolverFor } from './node';

// Every state of the 2x2 with its distance, in both metrics. With one corner held, the moves are the turns of
// the three layers that miss it.
const twoByTwo = buildToolkit(cubePuzzle(2));
const twoByTwoSolver = createOptimalSolver(twoByTwo);
const half = listEveryState(twoByTwo, twoByTwoSolver.moves);
const quarter = listEveryState(twoByTwo, twoByTwoSolver.moves.filter((move) => move.turns !== 2));

describe('2x2: the optimal solver against every state listed with its distance', () => {
  const puzzle = cubePuzzle(2);
  const toolkit = twoByTwo;
  const solver = twoByTwoSolver;

  it('the number of positions found equals the toolkit\'s count, in both metrics', () => {
    const counted = stateCounts(toolkit).pictures;
    expect(BigInt(half.states)).toBe(counted);
    expect(BigInt(quarter.states)).toBe(counted);
    expect(half.byDistance.reduce((a, b) => a + b, 0)).toBe(half.states);
    expect(quarter.byDistance.reduce((a, b) => a + b, 0)).toBe(quarter.states);
  });

  it('the distance distributions are the published ones', () => {
    // English Wikipedia, "Pocket Cube" (which cites Jaap's Puzzle Page), read on 2026-10-10. A check on the
    // computed lists, not their source: any turn of a face counts 1 in the first, quarter turns only in the second.
    expect(half.byDistance).toEqual([1, 9, 54, 321, 1847, 9992, 50136, 227536, 870072, 1887748, 623800, 2644]);
    expect(quarter.byDistance).toEqual([1, 6, 27, 120, 534, 2256, 8969, 33058, 114149, 360508, 930588, 1350852, 782536, 90280, 276]);
    console.info(`2x2, half-turn metric, positions by distance 0-${half.byDistance.length - 1}: ${half.byDistance.join(', ')}`);
    console.info(`2x2, quarter-turn metric, positions by distance 0-${quarter.byDistance.length - 1}: ${quarter.byDistance.join(', ')}`);
  });

  it('on 1,000 random states the solver\'s length equals the exhaustive distance', () => {
    const random = seededRandom(11_000);
    const lengths = new Map<number, number>();
    for (let i = 0; i < 1000; i++) {
      const state = randomState(toolkit, random);
      const solution = solver.solve(state);
      expect(solution.length).toBe(half.distanceOf(state));
      expect(countMoves(puzzle, solution)).toBe(solution.length);
      expect(isSolved(puzzle, applyMoves(puzzle, state, solution))).toBe(true);
      lengths.set(solution.length, (lengths.get(solution.length) ?? 0) + 1);
    }
    // The sample covers the common distances.
    expect(lengths.size).toBeGreaterThanOrEqual(5);
  });

  it('the farthest states are 11 moves away, and the solver says so', () => {
    expect(half.byDistance.length - 1).toBe(11);
    expect(solver.solve(half.farthest).length).toBe(11);
    expect(half.distanceOf(half.farthest)).toBe(11);
  });

  it('and the same on 300 states held some other way round', () => {
    const random = seededRandom(11_001);
    for (let i = 0; i < 300; i++) {
      const held = randomState(toolkit, random);
      const turned = rotateWhole(puzzle, held, 1 + Math.floor(random() * 23));
      expect(solver.solve(turned).length).toBe(half.distanceOf(held));
    }
  });
});

describe('every cube: the solver solves 20 random states, verified by applying its solutions', () => {
  it.each(CUBE_SIZES.map((size) => [`${size}x${size}`, size] as const))('%s', async (id, size) => {
    const puzzle = cubePuzzle(size);
    const toolkit = buildToolkit(puzzle);
    const solver = nodeSolverFor(id);
    const random = seededRandom(12_000 + size);
    const lengths: number[] = [];
    const times: number[] = [];
    for (let i = 0; i < 20; i++) {
      const made = randomState(toolkit, random);
      const state = i % 2 === 0 ? made : rotateWhole(puzzle, made, 1 + Math.floor(random() * 23));
      const started = performance.now();
      const solution = await solver.solve(state);
      times.push(performance.now() - started);
      expect(isSolved(puzzle, applyMoves(puzzle, state, solution))).toBe(true);
      lengths.push(countMoves(puzzle, solution));
    }
    lengths.sort((a, b) => a - b);
    times.sort((a, b) => a - b);
    console.info(
      `${id} [${solver.label}]: 20 of 20 solved; moves min ${lengths[0]}, median ${lengths[10]}, max ${lengths[19]}; ` +
        `time median ${times[10].toFixed(0)} ms, max ${times[19].toFixed(0)} ms (the first solve includes building tables)`,
    );
    expect(lengths[19]).toBeLessThan(1000);
  });
});

describe('the generic search can try every sequence up to its recorded depth limit', () => {
  it.each(CUBE_SIZES.map((size) => [`${size}x${size}`, size] as const))('%s', (id, size) => {
    const puzzle = cubePuzzle(size);
    // A state further from solved than any of these depths, so that nothing is found and every sequence is
    // tried. From the 3x3 up a random state is; on the 2x2 only its farthest states are (11 moves away).
    const start = size === 2 ? half.farthest : randomState(buildToolkit(puzzle), seededRandom(13_000 + size));
    const goal = solvedTest(puzzle);
    const limits = CUBE_SEARCH_DEPTH[size];
    for (const [name, moves, depth] of [
      ['every block move', blockMoves(puzzle), limits.everyBlockMove],
      ['up to rotation', blockMovesUpToRotation(puzzle), limits.upToRotation],
    ] as const) {
      const started = performance.now();
      const result = searchShortest(puzzle, start, goal, { maxDepth: depth, moves });
      const seconds = (performance.now() - started) / 1000;
      console.info(`${id}, ${name} (${moves.length} moves): depth ${depth} tried in full in ${seconds.toFixed(1)} s, ${(result.nodes / 1e6).toFixed(1)} million states`);
      expect(result.solution).toBeNull();
      // About ten seconds in a script; tests run several times slower.
      expect(seconds).toBeLessThan(90);
    }
  });
});
