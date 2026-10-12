/**
 * Solvers for the cubes, each with an honest label (rule R8):
 *
 *   2x2            "optimal"       the exact solver of optimal.ts
 *   3x3            "near-optimal"  the two-phase solver the site already uses
 *                                  (cubejs), handed in from outside the core
 *   4x4 and up     "reference"     corners (and, on odd sizes, middle edges)
 *                                  first, then every other piece three at a
 *                                  time (threeCycles.ts); correct but long
 *
 * How a big cube is solved:
 *
 *   - Even sizes. The eight corners of any cube move exactly like a 2x2 when
 *     only faces are turned, so they are solved by the exact 2x2 solver. Then
 *     the wings and centres go in three at a time.
 *   - Odd sizes. The corners, the middle edge of each side and the face centres
 *     move exactly like a 3x3 when only faces are turned, so that part is
 *     handed to the 3x3 solver. Then the wings and the other centres go in
 *     three at a time.
 *
 * This reduction to a smaller cube is the one thing here that is special to
 * cubes; the solvers it calls are generic.
 *
 * A state may be handed in held any way round. It is solved with its reference
 * pieces held still and the moves are handed back as they are for the puzzle
 * the way it was given. Every solver checks its own answer before returning it.
 *
 * The core has no 3x3 solver of its own. Whoever makes a 3x3 solver, or a
 * solver for an odd cube, passes one in (see `Solve3x3`).
 */
import { buildToolkit, invariantVector, isReachable, packVector, type GroupToolkit } from '../group/toolkit';
import { turnedMove } from '../frame';
import { simplifyMoves } from '../metric';
import type { PuzzleMove } from '../frame';
import { applyMoves, isSolved, picture, rotateWhole, type Puzzle, type PuzzleState } from '../model';
import { cubeNotation } from '../notation/cube';
import { cubePuzzle } from '../puzzles/cubes';
import { CUBE_FACES, cubeStickerIndex } from '../shapes/cube';
import { sameVec } from '../vectors';
import { createOptimalSolver, type OptimalSolver } from './optimal';
import { createThreeCycleSolver, type ThreeCycleSolver } from './threeCycles';

/** How good a solver's answers are (rule R8). Nothing is called optimal without proof. */
export type SolverLabel = 'optimal' | 'near-optimal' | 'best known' | 'reference';

export interface PuzzleSolver {
  readonly puzzle: Puzzle;
  readonly label: SolverLabel;
  /** One line on how it works, for people. */
  readonly method: string;
  /** Moves that solve the state. Rejects for a state that cannot be reached by turning the puzzle. */
  solve(state: PuzzleState): Promise<PuzzleMove[]>;
}

/**
 * A 3x3 solver from outside the core: given the 54 sticker colours of a 3x3 in
 * the core's sticker order, with the centres in place, it answers with face
 * turns in notation ("R U' F2") that solve it.
 */
export type Solve3x3 = (stickers: readonly string[]) => Promise<string>;

export interface CubeSolverOptions {
  /** Needed for the 3x3 and for odd sizes above it. */
  readonly solve3x3?: Solve3x3;
}

const toolkits = new Map<number, GroupToolkit>();
const toolkitOf = (size: number) => {
  if (!toolkits.has(size)) toolkits.set(size, buildToolkit(cubePuzzle(size)));
  return toolkits.get(size)!;
};

let cornerSolver: OptimalSolver | undefined;
const threeCycleSolvers = new Map<number, ThreeCycleSolver>();

/**
 * The way of holding a reachable state in which it is a state of the held puzzle: every reference piece in
 * its own place, and the whole within reach of the frame moves. (On an even cube three ways of holding put
 * the held corner in its place; only one of them leaves it untwisted.)
 */
function heldWay(toolkit: GroupToolkit, state: PuzzleState): { held: PuzzleState; rotation: number } {
  const { puzzle, posePosition } = toolkit;
  for (let r = 0; r < puzzle.rotations.size; r++) {
    const held = r === 0 ? state : rotateWhole(puzzle, state, r);
    if (!puzzle.reference.every((piece) => posePosition[held[piece]] === posePosition[puzzle.pieces[piece].homePose])) continue;
    const vector = invariantVector(toolkit, held);
    if (vector && toolkit.reachableClasses.has(packVector(toolkit.components, vector))) return { held, rotation: r };
  }
  throw new Error(`No way of holding the ${puzzle.name} puts its reference pieces in place.`);
}

/** The corners of a big cube as a state of the 2x2, and back: they are the same eight pieces. */
function cornersAs2x2(puzzle: Puzzle, state: PuzzleState): PuzzleState {
  const small = cubePuzzle(2);
  if (small.rotations.size !== puzzle.rotations.size || !small.rotations.elements.every((m, i) => m.every((row, r) => sameVec(row, puzzle.rotations.elements[i][r])))) {
    throw new Error('The 2x2 and this cube do not number their rotations the same way.');
  }
  const size = puzzle.rotations.size;
  const sign = (v: readonly number[]) => v.map(Math.sign).join(',');
  const corners = new Map(puzzle.pieces.filter((piece) => piece.stickers.length === 3).map((piece) => [sign(piece.home), piece]));
  return Uint16Array.from(small.pieces, (piece) => {
    const big = corners.get(sign(piece.home))!;
    // Same rotation number, in the 2x2's own corner orbit.
    return piece.orbit * size + (state[big.index] % size);
  });
}

/** The corners, middle edges and face centres of an odd cube as the 54 stickers of a 3x3. */
function outerAs3x3(puzzle: Puzzle, size: number, state: PuzzleState): string[] {
  const shown = picture(puzzle, state);
  const middle = (size - 1) / 2;
  const at = [0, middle, size - 1];
  const stickers: string[] = [];
  for (const face of CUBE_FACES) {
    for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) stickers.push(shown[cubeStickerIndex(size, face, at[row], at[col])]);
  }
  return stickers;
}

/** The solver for the cube of a given size. Making it is cheap; its tables are built on first use. */
export function createCubeSolver(size: number, options: CubeSolverOptions = {}): PuzzleSolver {
  const puzzle = cubePuzzle(size);
  const notation = cubeNotation(size);
  const needs3x3 = size % 2 === 1;
  if (needs3x3 && !options.solve3x3) throw new Error(`A solver for the ${puzzle.name} needs a 3x3 solver to be passed in.`);

  const label: SolverLabel = size === 2 ? 'optimal' : size === 3 ? 'near-optimal' : 'reference';
  const method =
    size === 2
      ? 'Exact: every shorter sequence is ruled out before a solution is accepted.'
      : size === 3
        ? "Kociemba's two-phase method (cubejs): short solutions, not proven shortest."
        : size % 2 === 0
          ? 'Corners by the exact 2x2 solver, then wings and centres three pieces at a time. Correct, and long.'
          : 'Corners and middle edges by the 3x3 solver, then wings and centres three pieces at a time. Correct, and long.';

  /** Solve a state already held with its reference pieces in place. */
  const solveHeld = async (held: PuzzleState): Promise<PuzzleMove[]> => {
    const toolkit = toolkitOf(size);
    if (size === 2) {
      cornerSolver ??= createOptimalSolver(toolkitOf(2));
      return cornerSolver.solve(held);
    }
    let state = held;
    const moves: PuzzleMove[] = [];
    const add = (more: readonly PuzzleMove[]) => {
      moves.push(...more);
      state = applyMoves(puzzle, state, more);
    };
    if (needs3x3) {
      add(notation.parse(await options.solve3x3!(outerAs3x3(puzzle, size, state))));
    } else {
      // A layer of the 2x2 is the outer face of this cube on the same side.
      cornerSolver ??= createOptimalSolver(toolkitOf(2));
      const face = (layer: number) => (layer === 0 ? 0 : size - 1);
      add(cornerSolver.solve(cornersAs2x2(puzzle, state)).map((move) => ({ axis: move.axis, from: face(move.from), to: face(move.from), turns: move.turns })));
    }
    if (size > 3) {
      if (!threeCycleSolvers.has(size)) threeCycleSolvers.set(size, createThreeCycleSolver(toolkit));
      add(threeCycleSolvers.get(size)!.solve(state));
    }
    return simplifyMoves(puzzle, moves);
  };

  return {
    puzzle,
    label,
    method,
    solve: async (state) => {
      const toolkit = toolkitOf(size);
      if (!isReachable(toolkit, state)) throw new Error(`This state of the ${puzzle.name} cannot be reached by turning it, so it has no solution.`);
      if (isSolved(puzzle, state)) return [];
      const { held, rotation } = heldWay(toolkit, state);
      const back = puzzle.rotations.inverse[rotation];
      const solution = (await solveHeld(held)).map((move) => turnedMove(puzzle, move, back));
      if (!isSolved(puzzle, applyMoves(puzzle, state, solution))) throw new Error(`The ${puzzle.name} solver produced moves that do not solve the state.`);
      return solution;
    },
  };
}
