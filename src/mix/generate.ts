/**
 * MIX: practice puzzles made on the spot. This is the one place in the app
 * where something is random at run time; every problem in the problem list is
 * fixed.
 *
 *  - Easy and Medium are a few random turns. The search then finds the fewest
 *    moves that undo them, and the puzzle is kept only if that number is the
 *    one aimed for, so the user can be told "solvable in N moves" and it is true.
 *  - Hard is a cube drawn evenly from every position that turning can reach.
 *    The solver solves it, and that solution played backwards is the scramble.
 *
 * Nothing here touches React, storage or the solver's loading: the page hands
 * in a source of random numbers and, for Hard, a solver that is ready.
 */
import { randomState } from '../cube3x3';
import type { Solver } from '../cube3x3/solver';
import {
  applyMoves,
  countMoves,
  findShortestSolution,
  formatMoves,
  invert,
  randomScramble,
  solvedState,
  type CubeState,
} from '../engine';

export const MIX_LEVELS = ['Easy', 'Medium', 'Hard'] as const;
export type MixLevel = (typeof MIX_LEVELS)[number];
export type ShortMixLevel = 'Easy' | 'Medium';

/** How many moves a puzzle of each short level takes at best: one of these, picked at random. */
export const MIX_TARGETS: Readonly<Record<ShortMixLevel, readonly number[]>> = {
  Easy: [2, 3],
  Medium: [4, 5],
};

export interface MixPuzzle {
  readonly level: MixLevel;
  /** Turns that make the start from a solved cube. */
  readonly scramble: string;
  readonly start: CubeState;
  /** A way to solve it: the shortest there is for Easy and Medium, the solver's for Hard. */
  readonly solution: string;
  /** The fewest moves that solve it, where that is known: Easy and Medium. Null for Hard. */
  readonly optimum: number | null;
}

/** A whole number from 0 up to, but not including, `limit`. */
const pick = (random: () => number, limit: number) => Math.floor(random() * limit);

/** A seed for the seeded generators, drawn from the source of random numbers. */
const drawSeed = (random: () => number) => pick(random, 2 ** 32);

/** How many times a short puzzle may be thrown away and made again before giving up. It is almost always kept at once. */
const MAX_TRIES = 1000;

/**
 * An Easy or Medium puzzle: a random sequence of as many turns as the level
 * aims for, kept only if no shorter sequence solves it.
 */
export function generateShortMix(level: ShortMixLevel, random: () => number): MixPuzzle {
  const targets = MIX_TARGETS[level];
  const target = targets[pick(random, targets.length)];
  const solved = solvedState();
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const scramble = randomScramble(target, drawSeed(random));
    const start = applyMoves(solved, scramble);
    // The search returns a shortest solution, so its length is the fewest moves possible.
    const shortest = findShortestSolution(start, solved, undefined, target);
    if (shortest && shortest.length === target) {
      return { level, scramble, start, solution: formatMoves(shortest), optimum: target };
    }
  }
  throw new Error(`No ${level} puzzle with ${target} moves turned up in ${MAX_TRIES} tries.`);
}

/**
 * A Hard puzzle: a cube drawn evenly from every reachable position, with the
 * solver's solution played backwards as its scramble.
 */
export async function generateFullMix(random: () => number, solver: Solver): Promise<MixPuzzle> {
  const start = randomState(drawSeed(random));
  const solution = await solver.solve(start);
  return { level: 'Hard', scramble: invert(solution), start, solution, optimum: null };
}

/** The number a solve of this puzzle is measured against: the optimum, or the length of the solver's solution. */
export function mixBestKnown(puzzle: MixPuzzle): number {
  return puzzle.optimum ?? countMoves(puzzle.solution);
}
