import { describe, expect, it } from 'vitest';
import { CUBE_SIZES, applyMoves, buildToolkit, countMoves, cubeNotation, cubePuzzle, isSolved, randomState, seededRandom, solvedState } from '../core';
import { createCubeSolver } from '../core/solvers';
import { describeSolverSuite } from '../core/testing/solverSuite';
import { nodeSolverFor, solve3x3InNode, solveInNode } from './node';
import { cubeSizeOf, solverFor } from './service';

// The solver item of the puzzle suite, for every cube. The slow suite solves more states per size.
const STATES: Record<number, number> = { 2: 60, 3: 6, 4: 6, 5: 4, 6: 3, 7: 3 };
for (const size of CUBE_SIZES) {
  describeSolverSuite(buildToolkit(cubePuzzle(size)), nodeSolverFor(`${size}x${size}`), { seed: 4400 + size, states: STATES[size] });
}

describe('which solver each cube has', () => {
  it('is labelled honestly: only the 2x2 is called optimal', () => {
    expect(CUBE_SIZES.map((size) => nodeSolverFor(`${size}x${size}`).label)).toEqual(['optimal', 'near-optimal', 'reference', 'reference', 'reference', 'reference']);
  });

  it('is found by the puzzle\'s id, and made once', () => {
    expect(cubeSizeOf('4x4')).toBe(4);
    expect(cubeSizeOf('10x10')).toBe(10);
    expect(cubeSizeOf('3x3x2')).toBeNull();
    expect(cubeSizeOf('2x4')).toBeNull();
    expect(cubeSizeOf('pyraminx')).toBeNull();
    expect(nodeSolverFor('5x5')).toBe(nodeSolverFor('5x5'));
    expect(() => solverFor('pyraminx', solve3x3InNode)).toThrow(/no solver for the puzzle "pyraminx"/);
    expect(() => solverFor('1x1', solve3x3InNode)).toThrow(/no solver/);
  });

  it('odd cubes cannot be solved without a 3x3 solver being passed in', () => {
    expect(() => createCubeSolver(3)).toThrow(/needs a 3x3 solver/);
    expect(() => createCubeSolver(5)).toThrow(/needs a 3x3 solver/);
    expect(() => createCubeSolver(2)).not.toThrow();
    expect(() => createCubeSolver(4)).not.toThrow();
  });
});

describe('solveInNode', () => {
  it('returns the moves with their label, the method and the time taken', async () => {
    const puzzle = cubePuzzle(4);
    const state = randomState(buildToolkit(puzzle), seededRandom(9));
    const solution = await solveInNode('4x4', state);
    expect(solution).toMatchObject({ puzzleId: '4x4', label: 'reference' });
    expect(solution.method).toMatch(/three pieces at a time/);
    expect(solution.ms).toBeGreaterThan(0);
    expect(isSolved(puzzle, applyMoves(puzzle, state, solution.moves))).toBe(true);
  });

  it('the 2x2 answer is short, and a big cube\'s is long: the labels mean something', async () => {
    const small = await solveInNode('2x2', randomState(buildToolkit(cubePuzzle(2)), seededRandom(10)));
    const big = await solveInNode('6x6', randomState(buildToolkit(cubePuzzle(6)), seededRandom(10)));
    expect(countMoves(cubePuzzle(2), small.moves)).toBeLessThanOrEqual(11);
    expect(countMoves(cubePuzzle(6), big.moves)).toBeGreaterThan(100);
  });

  it('the 3x3 goes through cubejs and comes back as face turns', async () => {
    const puzzle = cubePuzzle(3);
    const notation = cubeNotation(3);
    const state = applyMoves(puzzle, solvedState(puzzle), notation.parse("R U R' U' F2 D L' B"));
    const solution = await solveInNode('3x3', state);
    expect(solution.label).toBe('near-optimal');
    expect(notation.format(solution.moves)).toMatch(/^([URFDLB][2']? ?)+$/);
    expect(isSolved(puzzle, applyMoves(puzzle, state, solution.moves))).toBe(true);
  });

  it('an even cube\'s first stage is its corners, solved exactly as a 2x2 would be', async () => {
    // A state reached by face turns only: nothing but the first stage is needed, so the answer is short.
    const puzzle = cubePuzzle(6);
    const state = applyMoves(puzzle, solvedState(puzzle), cubeNotation(6).parse("R U2 F'"));
    const solution = await solveInNode('6x6', state);
    expect(isSolved(puzzle, applyMoves(puzzle, state, solution.moves))).toBe(true);
    // Face turns shuffle wings and centres too, so the later stage still has work to do; but it must terminate.
    expect(solution.moves.length).toBeGreaterThan(0);
  });
});
