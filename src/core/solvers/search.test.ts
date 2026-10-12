import { describe, expect, it } from 'vitest';
import {
  CUBE_SEARCH_DEPTH,
  CUBE_SIZES,
  applyMove,
  applyMoves,
  countMoves,
  cubeNotation,
  cubePuzzle,
  isSolved,
  sameState,
  seededRandom,
  solvedState,
  solvedTest,
  type PuzzleMove,
  type PuzzleState,
} from '..';
import { blockMoves, blockMovesUpToRotation, findShortestSolution, searchShortest } from './search';
import { randomMoves } from '../testing/puzzleSuite';
import { findShortestSolution as engineShortest, formatMove, parseMoves, randomScramble, solvedState as engineSolved, applyMoves as engineApply } from '../../engine';

describe('the moves of the block turn metric', () => {
  it('are every block of neighbouring layers by every amount, without whole-cube turns', () => {
    for (const size of CUBE_SIZES) {
      const puzzle = cubePuzzle(size);
      // Per axis: size * (size + 1) / 2 blocks, less the one that is the whole cube.
      expect(blockMoves(puzzle).length).toBe(3 * ((size * (size + 1)) / 2 - 1) * 3);
      // Up to how the cube is held: the blocks within the layers above the first.
      expect(blockMovesUpToRotation(puzzle).length).toBe(3 * (((size - 1) * size) / 2) * 3);
      expect(blockMovesUpToRotation(puzzle).every((move) => move.from > 0)).toBe(true);
    }
  });

  it('a block that includes the first layer is the rest of the axis turned back, then the whole cube turned', () => {
    // This is why leaving those blocks out loses nothing when the goal does not care how the cube is held.
    for (const size of CUBE_SIZES) {
      const puzzle = cubePuzzle(size);
      const random = seededRandom(500 + size);
      const mixed = applyMoves(puzzle, solvedState(puzzle), randomMoves(puzzle, random, 30));
      for (const axis of puzzle.axes) {
        for (let to = 0; to < size - 1; to++) {
          for (let turns = 1; turns < axis.order; turns++) {
            const low: PuzzleMove = { axis: axis.index, from: 0, to, turns };
            const rest: PuzzleMove = { axis: axis.index, from: to + 1, to: size - 1, turns: axis.order - turns };
            const whole: PuzzleMove = { axis: axis.index, from: 0, to: size - 1, turns };
            expect(sameState(applyMove(puzzle, mixed, low), applyMoves(puzzle, mixed, [rest, whole]))).toBe(true);
          }
        }
      }
    }
  });
});

describe('findShortestSolution (generic)', () => {
  it('a solved puzzle needs no moves, and one move away needs one', () => {
    for (const size of CUBE_SIZES) {
      const puzzle = cubePuzzle(size);
      const goal = solvedTest(puzzle);
      expect(findShortestSolution(puzzle, solvedState(puzzle), goal, { maxDepth: 2 })).toEqual([]);
      const once = applyMoves(puzzle, solvedState(puzzle), cubeNotation(size).parse("R'"));
      const solution = findShortestSolution(puzzle, once, goal, { maxDepth: 2 })!;
      expect(solution.length).toBe(1);
      expect(isSolved(puzzle, applyMoves(puzzle, once, solution))).toBe(true);
    }
  });

  it('returns null when nothing that short exists, and finds it one level deeper', () => {
    const puzzle = cubePuzzle(4);
    const goal = solvedTest(puzzle);
    const state = applyMoves(puzzle, solvedState(puzzle), cubeNotation(4).parse('Rw U 2F'));
    expect(findShortestSolution(puzzle, state, goal, { maxDepth: 2 })).toBeNull();
    const solution = findShortestSolution(puzzle, state, goal, { maxDepth: 3 })!;
    expect(solution.length).toBe(3);
    expect(isSolved(puzzle, applyMoves(puzzle, state, solution))).toBe(true);
  });

  it('never returns something longer than the scramble, and what it returns solves it', () => {
    for (const size of CUBE_SIZES) {
      const puzzle = cubePuzzle(size);
      const goal = solvedTest(puzzle);
      const moves = blockMovesUpToRotation(puzzle);
      const random = seededRandom(600 + size);
      // Kept shallow on the big cubes, where each extra move multiplies the work by over a hundred.
      const depth = size >= 6 ? 2 : Math.min(3, CUBE_SEARCH_DEPTH[size].upToRotation);
      for (let i = 0; i < 6; i++) {
        const scramble = randomMoves(puzzle, random, 1 + Math.floor(random() * depth));
        const state = applyMoves(puzzle, solvedState(puzzle), scramble);
        const solution = findShortestSolution(puzzle, state, goal, { maxDepth: depth, moves })!;
        expect(solution).not.toBeNull();
        expect(solution.length).toBeLessThanOrEqual(countMoves(puzzle, scramble));
        expect(countMoves(puzzle, solution)).toBe(solution.length);
        expect(isSolved(puzzle, applyMoves(puzzle, state, solution))).toBe(true);
      }
    }
  }, 30_000);

  it('counts a wide turn and a single inner layer as one move each', () => {
    const puzzle = cubePuzzle(5);
    const goal = solvedTest(puzzle);
    for (const text of ['3Rw', '2U2', "2-3Fw'", '3R']) {
      const state = applyMoves(puzzle, solvedState(puzzle), cubeNotation(5).parse(text));
      expect(findShortestSolution(puzzle, state, goal, { maxDepth: 2 })!.length, text).toBe(1);
    }
    // Two different blocks of one axis are two moves.
    const two = applyMoves(puzzle, solvedState(puzzle), cubeNotation(5).parse('R 2L'));
    expect(findShortestSolution(puzzle, two, goal, { maxDepth: 1 })).toBeNull();
    expect(findShortestSolution(puzzle, two, goal, { maxDepth: 2 })!.length).toBe(2);
  });

  it('finds the same lengths with the smaller move list when the goal does not care how the cube is held', () => {
    for (const size of [2, 3, 4]) {
      const puzzle = cubePuzzle(size);
      const goal = solvedTest(puzzle);
      const random = seededRandom(700 + size);
      for (let i = 0; i < 8; i++) {
        const state = applyMoves(puzzle, solvedState(puzzle), randomMoves(puzzle, random, 1 + Math.floor(random() * 3)));
        const every = findShortestSolution(puzzle, state, goal, { maxDepth: 3 });
        const fewer = findShortestSolution(puzzle, state, goal, { maxDepth: 3, moves: blockMovesUpToRotation(puzzle) });
        expect(fewer?.length).toBe(every?.length);
      }
    }
  });

  it('reports how many states it looked at, and looks at fewer with a goal found sooner', () => {
    const puzzle = cubePuzzle(3);
    const goal = solvedTest(puzzle);
    const near = searchShortest(puzzle, applyMoves(puzzle, solvedState(puzzle), cubeNotation(3).parse('R')), goal, { maxDepth: 3 });
    const far = searchShortest(puzzle, applyMoves(puzzle, solvedState(puzzle), cubeNotation(3).parse('R U F')), goal, { maxDepth: 3 });
    expect(near.nodes).toBeGreaterThan(0);
    expect(far.nodes).toBeGreaterThan(near.nodes);
  });

  it('works for any goal: here, the first state that has its top face one colour', () => {
    const puzzle = cubePuzzle(3);
    const notation = cubeNotation(3);
    const state = applyMoves(puzzle, solvedState(puzzle), notation.parse("R U R' F"));
    // The goal reads the reused state; it must not keep it.
    const topDone = (candidate: PuzzleState) => {
      const upper = puzzle.pieces.filter((piece) => piece.stickers.some((s) => s.colour === 'U'));
      return upper.every((piece) => candidate[piece.index] === piece.homePose) || false;
    };
    const solution = findShortestSolution(puzzle, state, topDone, { maxDepth: 4 })!;
    expect(solution).not.toBeNull();
    expect(solution.length).toBeLessThanOrEqual(4);
    expect(topDone(applyMoves(puzzle, state, solution))).toBe(true);
  });
});

describe('generic search against the 3x3 engine\'s search', () => {
  it('finds solutions of the same length for 40 short scrambles, with face turns only', () => {
    const puzzle = cubePuzzle(3);
    const notation = cubeNotation(3);
    const goal = solvedTest(puzzle);
    // The engine's 18 face turns, as core moves.
    const faceTurns = blockMoves(puzzle).filter((move) => move.from === move.to && move.from !== 1);
    expect(faceTurns.length).toBe(18);
    for (let seed = 1; seed <= 40; seed++) {
      const scramble = randomScramble(1 + (seed % 5), seed);
      const old = engineShortest(engineApply(engineSolved(), scramble), engineSolved(), undefined, 5)!;
      const state = applyMoves(puzzle, solvedState(puzzle), notation.parse(scramble));
      const now = findShortestSolution(puzzle, state, goal, { maxDepth: 5, moves: faceTurns })!;
      expect(now.length, scramble).toBe(old.length);
      // And the engine agrees that the new solution solves it.
      const viaEngine = engineApply(engineApply(engineSolved(), scramble), parseMoves(notation.format(now)).map(formatMove).join(' '));
      expect(viaEngine).toEqual(engineSolved());
    }
  });
});

describe('the measured depth limits', () => {
  it('exist for every cube and never go deeper with more moves to try', () => {
    for (const size of CUBE_SIZES) {
      const limits = CUBE_SEARCH_DEPTH[size];
      expect(limits.everyBlockMove).toBeGreaterThanOrEqual(3);
      expect(limits.upToRotation).toBeGreaterThanOrEqual(limits.everyBlockMove);
    }
    for (let size = 3; size <= 7; size++) {
      expect(CUBE_SEARCH_DEPTH[size].everyBlockMove).toBeLessThanOrEqual(CUBE_SEARCH_DEPTH[size - 1].everyBlockMove);
    }
  });
});
