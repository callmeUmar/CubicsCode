/**
 * Where solve progress is kept. The UI only talks to this interface, and every
 * method is async, so a real backend can replace the localStorage version
 * without touching the pages.
 */
export interface ProblemProgress {
  readonly solved: boolean;
  /** Fewest moves used in a successful solve. */
  readonly bestMoves: number;
  /** Fastest successful solve, in milliseconds. */
  readonly bestTimeMs: number;
  /** ISO timestamp of the first solve. */
  readonly firstSolvedAt: string;
}

export interface SolveResult {
  readonly moves: number;
  readonly timeMs: number;
}

export type ProgressMap = Readonly<Record<string, ProblemProgress>>;

export interface ProgressStore {
  /** Progress for every problem that has been solved, keyed by problem id. */
  getAll(): Promise<ProgressMap>;
  /** Record a successful solve and return the updated progress for that problem. */
  recordSolve(problemId: string, result: SolveResult): Promise<ProblemProgress>;
}

/** Combine an existing record with a new solve, keeping the best of each. */
export function mergeSolve(existing: ProblemProgress | undefined, result: SolveResult, now: Date): ProblemProgress {
  return {
    solved: true,
    bestMoves: existing ? Math.min(existing.bestMoves, result.moves) : result.moves,
    bestTimeMs: existing ? Math.min(existing.bestTimeMs, result.timeMs) : result.timeMs,
    firstSolvedAt: existing?.firstSolvedAt ?? now.toISOString(),
  };
}
