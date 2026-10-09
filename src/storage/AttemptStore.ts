/**
 * Attempts: one record per try at a problem, with every move and when it was
 * made. The shape is what a backend would accept as a submission, so moving
 * from the browser to a server later means sending these as they are.
 */

/** One turn made during an attempt. */
export interface RecordedMove {
  /** The turn in notation, for example "R'" or "U2". */
  readonly move: string;
  /** Milliseconds since the attempt began. The first move is at 0. */
  readonly t: number;
  /** For problems with several cubes: which cube the turn was made on. */
  readonly cube?: number;
  /** For problems with several stages: which stage the turn was made in. */
  readonly stage?: number;
}

/** An attempt as the app hands it over. The store adds the id. */
export interface NewAttempt {
  readonly problemId: string;
  /** Which puzzle the problem is for, e.g. "3x3". */
  readonly puzzle: string;
  /** ISO timestamp of the first move. */
  readonly startedAt: string;
  /** Every turn in the order it was made, including the turns made by Undo. */
  readonly moves: readonly RecordedMove[];
  /** True if the attempt reached the goal; false if it was reset or left. */
  readonly solved: boolean;
  /** The move counter's value when the attempt ended (see countMoves). */
  readonly moveCount: number;
  /** Milliseconds from the first move to the last. */
  readonly timeMs: number;
  /**
   * True if the reference solution had been shown to the user (by the last
   * hint or by "View solution", in this visit or an earlier one) before this
   * attempt ended. Such attempts can later be treated as assisted.
   */
  readonly solutionViewed: boolean;
}

export interface Attempt extends NewAttempt {
  readonly id: string;
}

/** How many attempts are kept. Older ones are dropped first. */
export const MAX_STORED_ATTEMPTS = 200;

export interface AttemptStore {
  saveAttempt(attempt: NewAttempt): Promise<Attempt>;
  /** Stored attempts, oldest first; for one problem, or for all of them. */
  getAttempts(problemId?: string): Promise<readonly Attempt[]>;
  /** Remember that a problem's reference solution has been shown. */
  markSolutionViewed(problemId: string): Promise<void>;
  wasSolutionViewed(problemId: string): Promise<boolean>;
}
