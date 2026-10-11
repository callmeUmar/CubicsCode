/**
 * Runs the validator for the review page without freezing it. Checking a
 * problem can take a moment (short solutions are proven optimal by search), so
 * problems are checked one at a time, with a pause between them for the browser.
 */
import { ALL_PROBLEMS as PROBLEMS, validateProblem, validateSet, validateTitles, type Problem } from '../problems';
// The rules for puzzles other than the 3x3 install themselves when imported (see problems/validateShared.ts).
import '../problems/validatePuzzle';

const results = new Map<string, Promise<string[]>>();
let queue: Promise<unknown> = Promise.resolve();

/** Failures that involve other problems (duplicate ids, numbers or puzzles), by problem id. */
let setFailures: Map<string, string[]> | null = null;

function failuresAcrossTheSet(problemId: string): string[] {
  if (!setFailures) {
    setFailures = new Map();
    for (const { problemId: id, reason } of [...validateSet(PROBLEMS), ...validateTitles(PROBLEMS)]) {
      setFailures.set(id, [...(setFailures.get(id) ?? []), reason]);
    }
  }
  return setFailures.get(problemId) ?? [];
}

/** Every reason the problem fails validation; empty when it passes. Cached. */
export function checkProblem(problem: Problem): Promise<string[]> {
  let result = results.get(problem.id);
  if (!result) {
    result = queue.then(
      () =>
        new Promise<string[]>((resolve) => {
          setTimeout(() => resolve([...validateProblem(problem), ...failuresAcrossTheSet(problem.id)]), 0);
        }),
    );
    queue = result;
    results.set(problem.id, result);
  }
  return result;
}
