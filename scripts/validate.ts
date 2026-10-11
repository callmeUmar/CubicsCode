/**
 * `npm run validate`: checks every problem, prints a summary table, and exits
 * with an error if any problem fails. See src/problems/validate.ts for the
 * list of checks.
 *
 * The dev-only samples (src/dev/samples.ts, and src/dev/puzzleSamples.ts for
 * the other puzzles) are checked too and listed under their own heading. They are not problems and are not counted, but a broken
 * sample fails the run like a broken problem.
 */
import { PUZZLE_SAMPLES } from '../src/dev/puzzleSamples';
import { SAMPLE_PROBLEMS as CUBE_SAMPLES } from '../src/dev/samples';
// The rules for puzzles other than the 3x3 install themselves when imported.
import '../src/problems/validatePuzzle';
import {
  ALL_PROBLEMS as PROBLEMS,
  describePatternVerification,
  summaryRow,
  validateProblem,
  validateProblems,
  validateSet,
  validateTitles,
  type Problem,
  type SummaryRow,
  type ValidationFailure,
} from '../src/problems';

const started = Date.now();
// Each problem by itself, the set as a whole, and (across every track) no title used twice.
const failures = [...validateProblems(PROBLEMS), ...validateTitles(PROBLEMS)];
const failedIds = new Set(failures.map((f) => f.problemId));

const COLUMNS: readonly { key: keyof SummaryRow; title: string }[] = [
  { key: 'number', title: '#' },
  { key: 'id', title: 'id' },
  // Rating = track rating: every problem carries its puzzle's. Its own Easy, Medium or Hard is its level in the track.
  { key: 'puzzle', title: 'puzzle' },
  { key: 'rating', title: 'rating' },
  { key: 'kind', title: 'kind' },
  { key: 'difficulty', title: 'level' },
  { key: 'tags', title: 'tags' },
  { key: 'bestKnownMoves', title: 'moves' },
  { key: 'provenOptimal', title: 'optimal' },
  { key: 'constraints', title: 'constraints' },
  // Worked out by the engine for the kinds that are answered; never read from the problem.
  { key: 'answer', title: 'answer' },
];

/** Print one row per problem, with its failures underneath. */
function printTable(problems: readonly Problem[], found: readonly ValidationFailure[]): void {
  const rows = problems.map(summaryRow);
  const widths = COLUMNS.map(({ key, title }) => Math.max(title.length, ...rows.map((row) => String(row[key]).length)));
  const line = (cells: readonly string[]) => cells.map((cell, i) => cell.padEnd(widths[i])).join('  ').trimEnd();

  console.log(`        ${line(COLUMNS.map((c) => c.title))}`);
  console.log(`        ${line(widths.map((w) => '-'.repeat(w)))}`);
  for (const row of rows) {
    const failed = found.some((f) => f.problemId === row.id);
    console.log(`  ${failed ? 'FAIL' : 'ok  '}  ${line(COLUMNS.map((c) => String(row[c.key])))}`);
    for (const failure of found.filter((f) => f.problemId === row.id)) {
      console.log(`          - ${failure.reason}`);
    }
  }
  // Failures for ids that are not in the table (should not happen, but never hide one).
  for (const failure of found.filter((f) => !rows.some((row) => row.id === f.problemId))) {
    console.log(`  FAIL  ${failure.problemId}: ${failure.reason}`);
  }
}

console.log(`Validating ${PROBLEMS.length} problems\n`);
printTable(PROBLEMS, failures);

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

// The samples are checked on their own and then together with the problems,
// so that a sample can never take a problem's id or number.
const SAMPLE_PROBLEMS: readonly Problem[] = [...CUBE_SAMPLES, ...PUZZLE_SAMPLES];
const sampleIds = SAMPLE_PROBLEMS.map((sample) => sample.id);
const sampleFailures = [
  ...SAMPLE_PROBLEMS.flatMap((sample) => validateProblem(sample).map((reason) => ({ problemId: sample.id, reason }))),
  ...[...validateSet([...PROBLEMS, ...SAMPLE_PROBLEMS]), ...validateTitles([...PROBLEMS, ...SAMPLE_PROBLEMS])].filter(
    (f) => sampleIds.includes(f.problemId) || sampleIds.some((id) => f.reason.includes(id)),
  ),
];
console.log(`\nDev-only samples (${SAMPLE_PROBLEMS.length}; not problems, not counted, not in a production build):\n`);
printTable(SAMPLE_PROBLEMS, sampleFailures);

const seconds = ((Date.now() - started) / 1000).toFixed(1);
if (failures.length > 0 || sampleFailures.length > 0) {
  if (failures.length > 0) {
    console.error(
      `\nFAILED: ${failedIds.size} of ${PROBLEMS.length} problems have errors (${failures.length} in total, ${seconds}s).`,
    );
  }
  if (sampleFailures.length > 0) console.error(`\nFAILED: the dev-only samples have ${sampleFailures.length} error(s).`);
  process.exit(1);
}
console.log(`\nAll ${PROBLEMS.length} problems passed (${seconds}s).`);
