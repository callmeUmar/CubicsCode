/**
 * `npm run validate`: checks every problem and exits with an error if any
 * fails. See src/problems/validate.ts for the list of checks.
 */
import { PROBLEMS, describeProblem, validateProblems } from '../src/problems';

const started = Date.now();
const failures = validateProblems(PROBLEMS);
const failedIds = new Set(failures.map((f) => f.problemId));
const width = Math.max(...PROBLEMS.map((p) => p.id.length));

console.log(`Validating ${PROBLEMS.length} problems\n`);
for (const problem of PROBLEMS) {
  const label = `${String(problem.number).padStart(2)}  ${problem.id.padEnd(width)}`;
  if (!failedIds.has(problem.id)) {
    console.log(`  ok    ${label}  ${describeProblem(problem)}`);
    continue;
  }
  console.log(`  FAIL  ${label}`);
  for (const failure of failures.filter((f) => f.problemId === problem.id)) {
    console.log(`          - ${failure.reason}`);
  }
}

const seconds = ((Date.now() - started) / 1000).toFixed(1);
if (failures.length > 0) {
  console.error(`\nFAILED: ${failedIds.size} of ${PROBLEMS.length} problems have errors (${failures.length} in total).`);
  process.exit(1);
}
console.log(`\nAll ${PROBLEMS.length} problems passed (${seconds}s).`);
