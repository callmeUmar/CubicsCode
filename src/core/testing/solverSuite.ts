/**
 * The puzzle suite, solver part: the solver solves random states, and that is
 * checked by applying its solutions. Imported by tests only.
 */
import { describe, expect, it } from 'vitest';
import { randomState, type GroupToolkit } from '../group/toolkit';
import { sameBlock } from '../metric';
import { checkMove } from '../frame';
import { applyMoves, isSolved, rotateWhole, solvedState } from '../model';
import { seededRandom } from '../random';
import type { PuzzleSolver } from '../solvers/cubes';
import { turnedInPlace } from './assemblies';

export interface SolverSuiteOptions {
  readonly seed: number;
  /** How many random states to solve. */
  readonly states: number;
}

const LABELS = ['optimal', 'near-optimal', 'best known', 'reference'];

export function describeSolverSuite(toolkit: GroupToolkit, solver: PuzzleSolver, options: SolverSuiteOptions): void {
  const { puzzle } = toolkit;
  describe(`puzzle suite, solver: ${puzzle.name} (${solver.label})`, () => {
    it('is labelled with one of the four honest labels, and says how it works', () => {
      expect(LABELS).toContain(solver.label);
      expect(solver.method.length).toBeGreaterThan(20);
      expect(solver.puzzle).toBe(puzzle);
    });

    it('the solver solves random states, verified by applying its solutions', async () => {
      const random = seededRandom(options.seed);
      for (let i = 0; i < options.states; i++) {
        // Every other state is handed over held some other way round.
        const made = randomState(toolkit, random);
        const state = i % 2 === 0 ? made : rotateWhole(puzzle, made, 1 + Math.floor(random() * (puzzle.rotations.size - 1)));
        const solution = await solver.solve(state);
        for (const move of solution) checkMove(puzzle, move);
        expect(isSolved(puzzle, applyMoves(puzzle, state, solution))).toBe(true);
        // Nothing left to merge: no two turns of one block in a row.
        solution.forEach((move, k) => {
          if (k > 0) expect(sameBlock(move, solution[k - 1])).toBe(false);
        });
      }
      // The first solve builds the solver's tables, which takes seconds on a big cube when tests run side by side.
    }, 60_000);

    it('a solved puzzle needs no moves, held any way', async () => {
      expect(await solver.solve(solvedState(puzzle))).toEqual([]);
      expect(await solver.solve(rotateWhole(puzzle, solvedState(puzzle), puzzle.rotations.size - 1))).toEqual([]);
    });

    it('refuses a state that cannot be reached', async () => {
      const corner = puzzle.pieces.filter((piece) => piece.stickers.length === 3)[2];
      const twisted = turnedInPlace(toolkit, randomState(toolkit, seededRandom(options.seed + 1)), corner.index, 1);
      await expect(solver.solve(twisted)).rejects.toThrow(/cannot be reached/);
    });
  });
}
