/**
 * MIX on the puzzles of the shared core: what each difficulty means on each
 * puzzle. (The 3x3 is not here: its MIX is the one in generate.ts, unchanged.)
 *
 * This file is only the plan, so that a page can describe the levels without
 * loading anything that makes or solves a puzzle. puzzleMix.ts does the making.
 *
 * Easy and Medium are a few moves from solved, and that number is proven every
 * time: on the 2x2 by its exact solver, on the others by trying every shorter
 * sequence. How many moves a level can ask for is therefore set by how long
 * that proof takes. Measured on an Apple M2 on 2026-10-11, trying every
 * sequence of n moves (up to how the cube is held) from a state further away:
 *
 *   4x4   3 moves: 0.01 s    4 moves: 0.41 s
 *   5x5   3 moves: 0.07 s    4 moves: 4.75 s
 *   6x6   3 moves: 0.30 s
 *   7x7   3 moves: 1.14 s
 *
 * A puzzle of n moves needs every sequence of n - 1 tried. So 5 moves can be
 * asked for on the 4x4, and 4 on the larger cubes.
 *
 * Hard follows what the WCA does for each event (Regulations, version of
 * April 1, 2026, Article 4b3):
 *
 *   "4b3) [...] An official scramble sequence must produce a random state from
 *    all states that require at least 2 moves to solve (equal probability for
 *    each state). The following additions/exceptions apply:
 *    4b3b) 2x2x2 Cube: The (random) state must require at least 4 moves to solve.
 *    4b3e) 5x5x5 Cube, 6x6x6 Cube, 7x7x7 Cube, and Megaminx: sufficiently many
 *    random moves (instead of random state), at least 2 moves to solve."
 *
 * So the 2x2 and the 4x4 get a state drawn evenly from every state that turning
 * can reach, and the 5x5, 6x6 and 7x7 get random moves. The Regulations do not
 * say how many moves are "sufficiently many"; 60, 80 and 100 are the lengths
 * the cubing.js scrambler was measured to give (Step 0.1), and are used here.
 *
 * Scramble text is shown only where a sequence of reasonable length exists:
 * on the 2x2 (the shortest solution played backwards, at most 11 moves) and on
 * the 5x5 to 7x7 (the random moves themselves). The 4x4's random state has no
 * short sequence we can produce: our solver's answer is about 160 moves.
 */
import type { MixLevel, ShortMixLevel } from './generate';

export type HardMix =
  /** A state drawn evenly from every reachable state that needs at least `atLeast` moves. */
  | { readonly kind: 'random state'; readonly atLeast: number; readonly scrambleText: boolean }
  /** `length` random moves from solved; the state must need at least `atLeast` moves. */
  | { readonly kind: 'random moves'; readonly length: number; readonly atLeast: number };

export interface MixPlan {
  /** How many moves a puzzle of each short level takes at best: one of these, picked at random. */
  readonly targets: Readonly<Record<ShortMixLevel, readonly number[]>>;
  readonly hard: HardMix;
}

const FEW = { Easy: [2, 3], Medium: [4, 5] } as const;
const FEWER = { Easy: [2, 3], Medium: [4] } as const;

export const PUZZLE_MIX_PLANS: Readonly<Record<string, MixPlan>> = {
  '2x2': { targets: FEW, hard: { kind: 'random state', atLeast: 4, scrambleText: true } },
  '4x4': { targets: FEW, hard: { kind: 'random state', atLeast: 2, scrambleText: false } },
  '5x5': { targets: FEWER, hard: { kind: 'random moves', length: 60, atLeast: 2 } },
  '6x6': { targets: FEWER, hard: { kind: 'random moves', length: 80, atLeast: 2 } },
  '7x7': { targets: FEWER, hard: { kind: 'random moves', length: 100, atLeast: 2 } },
};

/** The plan of a puzzle, or undefined for one that has none here (the 3x3, or no such puzzle). */
export function mixPlan(puzzleId: string): MixPlan | undefined {
  return Object.hasOwn(PUZZLE_MIX_PLANS, puzzleId) ? PUZZLE_MIX_PLANS[puzzleId] : undefined;
}

/** "2 or 3", "4". */
const oneOf = (numbers: readonly number[]) => numbers.join(' or ');

/** What a level means on a puzzle, in a few words, for the level picker. */
export function levelSays(plan: MixPlan, level: MixLevel): string {
  if (level !== 'Hard') return `${oneOf(plan.targets[level])} moves from solved`;
  return plan.hard.kind === 'random state' ? 'a completely random position' : `scrambled with ${plan.hard.length} random moves`;
}

/** How a MIX puzzle on a puzzle of the core was made. */
export type MixMade = 'few moves' | 'random state' | 'random moves';

/** A MIX puzzle on a puzzle of the core. Plain data, so that it can be made off the main thread and handed over. */
export interface PuzzleMix {
  readonly puzzleId: string;
  readonly level: MixLevel;
  readonly made: MixMade;
  /** The start: one pose per piece. */
  readonly start: readonly number[];
  /**
   * The scramble that is shown: moves in notation that make the start from the
   * solved puzzle. Null where there is none to show: the short levels (it would
   * give the answer away) and a random state with no sequence of reasonable length.
   */
  readonly scramble: string | null;
  /**
   * A way to solve it, in notation, where one is known without asking the
   * solver: the shortest there is, or the scramble played backwards.
   */
  readonly solution: string | null;
  /** What `solution` is. "shortest" is only said where it has been proven. */
  readonly solutionIs: 'shortest' | 'scramble backwards' | null;
  /** The fewest moves that solve it, where that is known. */
  readonly optimum: number | null;
}
