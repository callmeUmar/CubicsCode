/**
 * Makes the problem index from the problems themselves. Used by the script
 * that writes ./problemIndex.ts (`npm run problem-index`, also run by
 * `npm run build`) and by the test that fails when that file is stale. It
 * reads every problem in full, so the app never imports it.
 */
import { toPlayable } from './resolve';
import { packSummary, type ProblemSummary, type SummaryRow } from './summary';
import type { Problem } from './types';

/** The summary of a problem: only what the list, the filters and the search use. */
export function summarise(problem: Problem): ProblemSummary {
  // The number a solve is compared with: the length of the reference, for a problem that is played. A problem
  // whose reference is only proof that it can be solved (target: 'none') has no such number to show.
  const bestKnownMoves =
    problem.puzzle === '3x3' ? toPlayable(problem)?.bestKnownMoves : problem.kind === 'match' && problem.target !== 'none' ? problem.bestKnownMoves : undefined;
  return {
    id: problem.id,
    number: problem.number,
    title: problem.title,
    puzzle: problem.puzzle,
    kind: problem.kind,
    difficulty: problem.difficulty,
    tags: [...problem.tags],
    ...(bestKnownMoves === undefined ? {} : { bestKnownMoves }),
  };
}

/** The rows of the index, in the order of the problem list. */
export function buildRows(problems: readonly Problem[]): SummaryRow[] {
  return [...problems].sort((a, b) => a.number - b.number).map((problem) => packSummary(summarise(problem)));
}

/** The whole text of ./problemIndex.ts for these problems. */
export function renderIndexFile(problems: readonly Problem[]): string {
  const rows = buildRows(problems);
  return [
    '/**',
    ' * GENERATED from the problem files by `npm run problem-index` (scripts/problem-index.ts).',
    ' * Do not edit it by hand: `npm run build` writes it again, and a test fails if it is not',
    ' * exactly what the script writes.',
    ' *',
    ' * One row per problem, with what the problem list, its filters and its search need.',
    ' * The format of a row is described in ./summary.ts.',
    ' */',
    "import type { SummaryRow } from './summary';",
    '',
    '// prettier-ignore',
    'export const PROBLEM_ROWS: readonly SummaryRow[] = [',
    ...rows.map((row) => `  ${JSON.stringify(row)},`),
    '];',
    '',
  ].join('\n');
}
