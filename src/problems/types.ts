/**
 * The problem format. A problem is plain data: adding one means adding a file
 * in ./data and listing it in ./index.ts, with no changes to engine or UI code.
 */
import type { Mask } from '../engine';

export const CUBE_SIZES = ['3x3'] as const;
export type CubeSize = (typeof CUBE_SIZES)[number];

export const DIFFICULTIES = ['Easy', 'Medium', 'Hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** What the cube must look like to count as solved. */
export type GoalSpec =
  /** The fully solved cube. */
  | { readonly kind: 'solved' }
  /** The state reached by applying these moves to a solved cube. */
  | { readonly kind: 'moves'; readonly moves: string }
  /** A state description: 54 face letters in sticker order (see engine/layout.ts). */
  | { readonly kind: 'state'; readonly stickers: string };

export interface Hints {
  /** Tier 1: a nudge in words. */
  readonly nudge: string;
  /** Tier 2: a partial sequence or the first steps. */
  readonly firstSteps: string;
  /** Tier 3: a short explanation, shown next to the full reference solution. */
  readonly explanation: string;
}

export interface Problem {
  /** URL-safe and unique; also the key progress is saved under. */
  readonly id: string;
  /** Position in the problem list. */
  readonly number: number;
  readonly title: string;
  readonly cubeSize: CubeSize;
  readonly difficulty: Difficulty;
  readonly tags: readonly string[];
  /** Short, plain language. */
  readonly description: string;
  /** Moves applied to a solved cube to get the starting position ("" = solved). */
  readonly start: string;
  readonly goal: GoalSpec;
  /** Which goal stickers count. Omit it and every sticker counts. */
  readonly mask?: Mask;
  /** Moves that take the starting position to the goal. */
  readonly referenceSolution: string;
  /**
   * Number of moves in the reference solution (half-turn metric). It is the
   * shortest solution we know of, not necessarily the shortest there is.
   */
  readonly bestKnownMoves: number;
  /**
   * Set to true only when an exhaustive search has shown that no shorter
   * solution exists. `npm run validate` re-checks every problem that claims it.
   */
  readonly provenOptimal?: boolean;
  /**
   * Required when `difficulty` departs from the move-count rule (see
   * difficultyForMoves): the reason, in a sentence.
   */
  readonly difficultyNote?: string;
  readonly hints: Hints;
}

/** The difficulty rule: Easy up to 8 moves, Medium 9 to 14, Hard 15 or more. */
export function difficultyForMoves(moves: number): Difficulty {
  return moves <= 8 ? 'Easy' : moves <= 14 ? 'Medium' : 'Hard';
}
