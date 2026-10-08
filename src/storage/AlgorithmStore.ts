/**
 * Saved algorithms: move sequences the user chose to keep after solving.
 */

/** What the app hands over to save. The store adds the id and the date. */
export interface NewAlgorithm {
  readonly problemId: string;
  /** Every turn as it was made, in notation. */
  readonly rawMoves: string;
  /** The same sequence with cancelling and mergeable turns removed. */
  readonly simplifiedMoves: string;
  /** The move count of the solve it came from. */
  readonly moveCount: number;
  /** The time of the solve it came from, in milliseconds. */
  readonly timeMs: number;
}

export interface SavedAlgorithm extends NewAlgorithm {
  readonly id: string;
  /** ISO timestamp of when it was saved. */
  readonly savedAt: string;
}

export interface AlgorithmStore {
  saveAlgorithm(algorithm: NewAlgorithm): Promise<SavedAlgorithm>;
  /** Saved algorithms for one problem, oldest first. */
  getAlgorithms(problemId: string): Promise<readonly SavedAlgorithm[]>;
  deleteAlgorithm(id: string): Promise<void>;
}
