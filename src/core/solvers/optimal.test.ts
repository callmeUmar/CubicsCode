import { describe, expect, it } from 'vitest';
import { applyMoves, buildToolkit, countMoves, cubeNotation, cubePuzzle, isSolved, randomState, rotateWhole, seededRandom, solvedState, solvedTest } from '..';
import { turnedInPlace } from '../testing/assemblies';
import { randomMoves } from '../testing/puzzleSuite';
import { createOptimalSolver } from './optimal';
import { blockMovesUpToRotation, findShortestSolution } from './search';

const puzzle = cubePuzzle(2);
const toolkit = buildToolkit(puzzle);
const solver = createOptimalSolver(toolkit);
const notation = cubeNotation(2);

describe('the exact solver, on the 2x2', () => {
  it('uses the nine turns of the three far layers and small tables', () => {
    expect(solver.moves.length).toBe(9);
    // 7 pieces in 7 places, and 7 places each turned one of 3 ways.
    expect(solver.tableEntries).toBe(5040 + 3 ** 7);
  });

  it('a solved cube needs no moves, held any way', () => {
    expect(solver.solve(solvedState(puzzle))).toEqual([]);
    for (const r of [1, 9, 20]) expect(solver.solve(rotateWhole(puzzle, solvedState(puzzle), r))).toEqual([]);
  });

  it('solves 300 random states, and its answer never has two turns of one layer in a row', () => {
    const random = seededRandom(140);
    for (let i = 0; i < 300; i++) {
      const state = randomState(toolkit, random);
      const solution = solver.solve(state);
      expect(isSolved(puzzle, applyMoves(puzzle, state, solution))).toBe(true);
      expect(countMoves(puzzle, solution)).toBe(solution.length);
      expect(solution.length).toBeLessThanOrEqual(11);
    }
  });

  it('never needs more moves than the scramble had', () => {
    const random = seededRandom(141);
    for (let i = 0; i < 200; i++) {
      const scramble = randomMoves(puzzle, random, 1 + Math.floor(random() * 8));
      const state = applyMoves(puzzle, solvedState(puzzle), scramble);
      expect(solver.solve(state).length).toBeLessThanOrEqual(countMoves(puzzle, scramble));
    }
  });

  it('agrees with trying every sequence, shortest first, on 150 states up to 6 moves from solved', () => {
    // An independent proof of shortness: the plain search uses no tables at all.
    const random = seededRandom(142);
    const goal = solvedTest(puzzle);
    const moves = blockMovesUpToRotation(puzzle);
    for (let i = 0; i < 150; i++) {
      const state = applyMoves(puzzle, solvedState(puzzle), randomMoves(puzzle, random, 1 + Math.floor(random() * 6)));
      const plain = findShortestSolution(puzzle, state, goal, { maxDepth: 6, moves })!;
      expect(solver.solve(state).length).toBe(plain.length);
    }
  });

  it('solves a cube held any way, with moves for the cube as it was given', () => {
    const random = seededRandom(143);
    for (let i = 0; i < 50; i++) {
      const held = randomState(toolkit, random);
      const length = solver.solve(held).length;
      for (const r of [3, 14, 22]) {
        const turned = rotateWhole(puzzle, held, r);
        const solution = solver.solve(turned);
        // The same cube held differently is exactly as far from solved.
        expect(solution.length).toBe(length);
        expect(isSolved(puzzle, applyMoves(puzzle, turned, solution))).toBe(true);
      }
    }
  });

  it('for example: one face turn is undone by one face turn', () => {
    for (const text of ['R', "U'", 'F2', 'L', "D'", 'B2']) {
      const solution = solver.solve(applyMoves(puzzle, solvedState(puzzle), notation.parse(text)));
      expect(solution.length, text).toBe(1);
    }
  });

  it('refuses a state that cannot be reached', () => {
    const corner = puzzle.pieces[5].index;
    expect(() => solver.solve(turnedInPlace(toolkit, solvedState(puzzle), corner, 1))).toThrow(/cannot be reached/);
  });
});

describe('the exact solver refuses puzzles it would not be exact for', () => {
  it('the 3x3: a middle layer moves the centres that are held still', () => {
    expect(() => createOptimalSolver(buildToolkit(cubePuzzle(3)))).toThrow(/held still/);
  });

  it('the 4x4: it has pieces that look alike', () => {
    expect(() => createOptimalSolver(buildToolkit(cubePuzzle(4)))).toThrow(/look alike/);
  });
});
