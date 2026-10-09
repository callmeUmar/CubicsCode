/**
 * `npm run validate`: checks every problem, prints a summary table, and exits
 * with an error if any problem fails. See src/problems/validate.ts for the
 * list of checks.
 */
import {
  PROBLEMS,
  describePatternVerification,
  summaryRow,
  validateProblems,
  type SummaryRow,
} from '../src/problems';

const started = Date.now();
const failures = validateProblems(PROBLEMS);
const failedIds = new Set(failures.map((f) => f.problemId));

const COLUMNS: readonly { key: keyof SummaryRow; title: string }[] = [
  { key: 'number', title: '#' },
  { key: 'id', title: 'id' },
  { key: 'kind', title: 'kind' },
  { key: 'difficulty', title: 'difficulty' },
  { key: 'tags', title: 'tags' },
  { key: 'bestKnownMoves', title: 'moves' },
  { key: 'provenOptimal', title: 'optimal' },
  { key: 'constraints', title: 'constraints' },
];

const rows = PROBLEMS.map(summaryRow);
const widths = COLUMNS.map(({ key, title }) => Math.max(title.length, ...rows.map((row) => String(row[key]).length)));
const line = (cells: readonly string[]) => cells.map((cell, i) => cell.padEnd(widths[i])).join('  ').trimEnd();

console.log(`Validating ${PROBLEMS.length} problems\n`);
console.log(`        ${line(COLUMNS.map((c) => c.title))}`);
console.log(`        ${line(widths.map((w) => '-'.repeat(w)))}`);
for (const row of rows) {
  const failed = failedIds.has(row.id);
  console.log(`  ${failed ? 'FAIL' : 'ok  '}  ${line(COLUMNS.map((c) => String(row[c.key])))}`);
  for (const failure of failures.filter((f) => f.problemId === row.id)) {
    console.log(`          - ${failure.reason}`);
  }
}
// Failures for ids that are not in the table (should not happen, but never hide one).
for (const failure of failures.filter((f) => !rows.some((row) => row.id === f.problemId))) {
  console.log(`  FAIL  ${failure.problemId}: ${failure.reason}`);
}

// How each pattern's goal picture is verified. A check is run as part of validation,
// so a pattern listed here with a check and no failure above has passed it.
const patterns = PROBLEMS.map((p) => ({ p, how: describePatternVerification(p) })).filter(({ how }) => how !== null);
if (patterns.length > 0) {
  const idWidth = Math.max(...patterns.map(({ p }) => p.id.length));
  console.log('\nPattern goals:');
  for (const { p, how } of patterns) {
    const passed = how!.startsWith('check') && !failures.some((f) => f.problemId === p.id && f.reason.startsWith('the goal is not'));
    console.log(`  ${String(p.number).padStart(2)}  ${p.id.padEnd(idWidth)}  ${how}${passed ? ': passed' : ''}`);
  }
}

const seconds = ((Date.now() - started) / 1000).toFixed(1);
if (failures.length > 0) {
  console.error(
    `\nFAILED: ${failedIds.size} of ${PROBLEMS.length} problems have errors (${failures.length} in total, ${seconds}s).`,
  );
  process.exit(1);
}
console.log(`\nAll ${PROBLEMS.length} problems passed (${seconds}s).`);
