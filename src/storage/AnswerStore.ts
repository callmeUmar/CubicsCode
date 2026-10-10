/**
 * Answers: for the problems that are answered with a choice or a number
 * instead of by turning a cube. Like attempts, each answer is stored as given,
 * in a shape a backend could accept as a submission.
 */

/** Where a problem of this kind stands. */
export interface AnswerProgress {
  /** True once the right answer has been given. */
  readonly solved: boolean;
  /** Wrong answers given before the first right one. Answers after it change nothing. */
  readonly wrongAnswers: number;
  /** ISO timestamp of the first right answer, or null if there has been none. */
  readonly firstSolvedAt: string | null;
}

export type AnswerProgressMap = Readonly<Record<string, AnswerProgress>>;

/** An answer as the app hands it over. The store adds the id and the time. */
export interface NewAnswer {
  readonly problemId: string;
  /** Which puzzle the problem is for, e.g. "3x3". */
  readonly puzzle: string;
  /** The kind of problem: "predict", "possible" or "cycle". */
  readonly kind: string;
  /** What was answered, as text: an option number, "possible" or "impossible", or a count. */
  readonly answer: string;
  readonly correct: boolean;
}

export interface AnswerRecord extends NewAnswer {
  readonly id: string;
  /** ISO timestamp. */
  readonly answeredAt: string;
}

/** How many answers are kept. Older ones are dropped first; progress is kept separately and is not affected. */
export const MAX_STORED_ANSWERS = 500;

export interface AnswerStore {
  /** Store an answer and return the updated progress for its problem. */
  recordAnswer(answer: NewAnswer): Promise<AnswerProgress>;
  /** Progress for every problem that has been answered at least once, keyed by problem id. */
  getAnswerProgress(): Promise<AnswerProgressMap>;
  /** Stored answers, oldest first; for one problem, or for all of them. */
  getAnswers(problemId?: string): Promise<readonly AnswerRecord[]>;
}

/** Combine an existing record with a new answer. Once a problem is solved its record no longer changes. */
export function mergeAnswer(existing: AnswerProgress | undefined, correct: boolean, now: Date): AnswerProgress {
  if (existing?.solved) return existing;
  const wrongAnswers = existing?.wrongAnswers ?? 0;
  return correct
    ? { solved: true, wrongAnswers, firstSolvedAt: now.toISOString() }
    : { solved: false, wrongAnswers: wrongAnswers + 1, firstSolvedAt: null };
}
