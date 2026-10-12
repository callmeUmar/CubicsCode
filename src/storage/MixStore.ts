/**
 * MIX practice: personal stats per puzzle and difficulty. MIX is unranked, so
 * nothing here is part of problem progress, and the two are stored apart.
 */

/** The puzzle MIX began with. An attempt that names no puzzle is for this one. */
export const FIRST_MIX_PUZZLE = '3x3';

/** One go at a MIX puzzle, as the page hands it over. The store adds the time. */
export interface NewMixAttempt {
  /** Which puzzle, by its id in the puzzle registry ("4x4"). Left out for the 3x3. */
  readonly puzzle?: string;
  /** The difficulty: "Easy", "Medium" or "Hard". */
  readonly level: string;
  /** True if the cube was solved; false if the puzzle was left or replaced unfinished. */
  readonly solved: boolean;
  /** The move counter when it ended. */
  readonly moves: number;
  /** Milliseconds from the first move to the last. */
  readonly timeMs: number;
  /** The fewest moves that solve the puzzle, where that is known. */
  readonly optimum: number | null;
}

export interface MixAttempt extends NewMixAttempt {
  /** ISO timestamp of when it ended. */
  readonly at: string;
}

/** What is kept for one difficulty. */
export interface MixStats {
  /** How many puzzles of this difficulty have been solved. */
  readonly solves: number;
  /** Fewest moves in a solve, or null if there has been none. */
  readonly bestMoves: number | null;
  /** Fastest solve in milliseconds, or null if there has been none. */
  readonly bestTimeMs: number | null;
  /** The latest attempts, newest last, solved or not. */
  readonly recent: readonly MixAttempt[];
}

export type MixStatsMap = Readonly<Record<string, MixStats>>;

/** How many recent attempts are kept per difficulty. */
export const MAX_RECENT_MIX = 10;

export const EMPTY_MIX_STATS: MixStats = { solves: 0, bestMoves: null, bestTimeMs: null, recent: [] };

export interface MixStore {
  /** Record one go at a MIX puzzle and return the updated stats for its puzzle and difficulty. */
  recordMix(attempt: NewMixAttempt): Promise<MixStats>;
  /** Stats of one puzzle (the 3x3 if none is named) for every difficulty that has been tried, keyed by difficulty. */
  getMixStats(puzzle?: string): Promise<MixStatsMap>;
}

const least = (a: number | null, b: number) => (a === null ? b : Math.min(a, b));

/** Combine the stats so far with one more attempt. Only solves count towards the bests. */
export function mergeMix(existing: MixStats | undefined, attempt: NewMixAttempt, now: Date): MixStats {
  const stats = existing ?? EMPTY_MIX_STATS;
  const recent = [...stats.recent, { ...attempt, at: now.toISOString() }].slice(-MAX_RECENT_MIX);
  if (!attempt.solved) return { ...stats, recent };
  return {
    solves: stats.solves + 1,
    bestMoves: least(stats.bestMoves, attempt.moves),
    bestTimeMs: least(stats.bestTimeMs, attempt.timeMs),
    recent,
  };
}
