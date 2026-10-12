/**
 * What must be true of every MIX puzzle made on a puzzle of the core, as one
 * list of checks. The quick tests (puzzleMix.test.ts) and the slow ones
 * (puzzleMix.slow.ts) both run a made puzzle through it. Test code only.
 *
 * The two that Step 1.7 of Stage 3 asks for by name:
 *   - the start can be reached by turning the puzzle;
 *   - a scramble that is shown, read as the text it is shown as, makes the start.
 */
import { expect } from 'vitest';
import { isReachable } from '../core/group/toolkit';
import { countMoves } from '../core/metric';
import { applyMoves, isSolved, picture, sameState, solvedState } from '../core/model';
import { blockMoves, searchShortest } from '../core/solvers/search';
import { cubeKit } from '../puzzles/cubeKit';
import { cubeSizeOf } from '../solvers/service';
import { mixPlan, type PuzzleMix } from './puzzleMixPlan';

/**
 * How deep the independent "is there really nothing shorter?" check goes with
 * every block move, where it is quick enough to run on every puzzle made.
 */
const EVERY_MOVE_DEPTH: Readonly<Record<string, number>> = { '2x2': 4, '4x4': 2, '5x5': 2, '6x6': 2, '7x7': 2 };

export function checkPuzzleMix(mix: PuzzleMix): void {
  const plan = mixPlan(mix.puzzleId)!;
  const kit = cubeKit(cubeSizeOf(mix.puzzleId)!);
  const { puzzle, notation } = kit;
  const solved = solvedState(puzzle);
  const start = Uint16Array.from(mix.start);

  // The start is the puzzle, reachable by turning it, and not solved already.
  expect(start).toHaveLength(puzzle.pieces.length);
  expect(isReachable(kit.toolkit(), start), 'the start can be reached').toBe(true);
  expect(isSolved(puzzle, start), 'the start is not solved').toBe(false);

  // A scramble that is shown makes exactly the start, read from its text.
  if (mix.scramble !== null) {
    const made = applyMoves(puzzle, solved, notation.parse(mix.scramble));
    expect(sameState(made, start), 'the scramble text makes the start').toBe(true);
    expect(picture(puzzle, made)).toEqual(picture(puzzle, start));
    // And the text is in its plain form: reading it and writing it again changes nothing.
    expect(notation.format(notation.parse(mix.scramble))).toBe(mix.scramble);
  }

  // A solution that is given solves it, read from its text.
  if (mix.solution !== null) {
    const moves = notation.parse(mix.solution);
    expect(isSolved(puzzle, applyMoves(puzzle, start, moves)), 'the solution solves the start').toBe(true);
    if (mix.solutionIs === 'shortest') expect(countMoves(puzzle, moves)).toBe(mix.optimum);
  } else {
    expect(mix.solutionIs).toBeNull();
  }

  if (mix.level !== 'Hard') {
    expect(mix.made).toBe('few moves');
    expect(plan.targets[mix.level]).toContain(mix.optimum);
    // The answer is not given away.
    expect(mix.scramble).toBeNull();
    expect(mix.solutionIs).toBe('shortest');
    // Nothing shorter, checked again here with every block move instead of the reduced list the generator uses.
    const depth = Math.min(mix.optimum! - 1, EVERY_MOVE_DEPTH[mix.puzzleId]);
    expect(searchShortest(puzzle, start, (state) => isSolved(puzzle, state), { maxDepth: depth, moves: blockMoves(puzzle) }).solution).toBeNull();
    return;
  }

  if (plan.hard.kind === 'random state') {
    expect(mix.made).toBe('random state');
    if (plan.hard.scrambleText) {
      expect(mix.scramble).not.toBeNull();
      expect(mix.solutionIs).toBe('shortest');
      expect(mix.optimum).toBeGreaterThanOrEqual(plan.hard.atLeast);
      // The scramble is as short as the solution: it is the solution backwards.
      expect(countMoves(puzzle, notation.parse(mix.scramble!))).toBe(mix.optimum);
    } else {
      // No scramble of reasonable length exists, so none is shown, and nothing is claimed about the optimum.
      expect([mix.scramble, mix.solution, mix.optimum]).toEqual([null, null, null]);
    }
  } else {
    expect(mix.made).toBe('random moves');
    expect(mix.solutionIs).toBe('scramble backwards');
    expect(mix.optimum).toBeNull();
    const moves = notation.parse(mix.scramble!);
    expect(moves).toHaveLength(plan.hard.length);
    expect(countMoves(puzzle, moves)).toBe(plan.hard.length);
    // Written with the WCA's own names only: a face, or a face with the layers behind it (12a1, 12a2).
    for (const name of mix.scramble!.split(' ')) expect(name).toMatch(/^(?:[URFDLB]|[2-9]?[URFDLB]w)['2]?$/);
  }
  // At least as many moves away as the Regulations ask: nothing shorter solves it.
  const least = plan.hard.atLeast;
  if (mix.optimum === null) {
    expect(searchShortest(puzzle, start, (state) => isSolved(puzzle, state), { maxDepth: least - 1, moves: blockMoves(puzzle) }).solution).toBeNull();
  }
}
