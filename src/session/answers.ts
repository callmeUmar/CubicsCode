/** Small pure helpers for the problems that are answered instead of played. */

/** The letters the four options of a predict problem are shown under. */
export const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

/**
 * Reads what was typed into a "how many times?" field: a whole number of at
 * least 1, written in digits. Anything else (nothing, a fraction, a minus
 * sign, words) gives null, so it can be refused without counting as an answer.
 */
export function parseCount(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,9}$/.test(trimmed)) return null;
  const count = Number(trimmed);
  return count >= 1 ? count : null;
}

/** "1 wrong answer", "3 wrong answers". */
export function wrongAnswersText(count: number): string {
  return `${count} wrong ${count === 1 ? 'answer' : 'answers'}`;
}

/**
 * How a count stands against the true number of repeats:
 *
 *  - "right": it is the number
 *  - "multiple": the cube is solved after that many repeats, but not for the
 *    first time (twice the number, three times, ...)
 *  - "wrong": the cube is not solved after that many repeats
 */
export function judgeCount(count: number, order: number): 'right' | 'multiple' | 'wrong' {
  if (count === order) return 'right';
  return count % order === 0 ? 'multiple' : 'wrong';
}
