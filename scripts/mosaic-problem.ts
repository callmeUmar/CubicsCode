/**
 * Dev-only helper for problem 60, the Mosaic. Run with `npm run mosaic-problem`.
 *
 * It prints the picture and, for each of the four cubes, the face it has to
 * show, the method that gave its reference (our own search, or the solver over
 * several whole cubes), the length, whether it is proven shortest, and how many
 * whole cubes the solver was asked to solve. It then checks the problem file
 * against all of that, and exits with an error if anything differs.
 *
 * Nothing here ships to the browser.
 */
import { faceRows } from '../src/cube3x3';
import { getSolver } from '../src/cube3x3/solverNode';
import { applyMoves, countMoves, solvedState, stateToString } from '../src/engine';
import { getProblem, resolveMulti } from '../src/problems';
import { MOSAIC, cubeFaces, goalState, referenceFor, searchReference, solverReference } from './mosaic-recipe';

let wrong = 0;
const check = (ok: boolean, message: string) => {
  if (ok) return;
  wrong++;
  console.log(`  !!! ${message}`);
};

const problem = getProblem(MOSAIC.id);
if (!problem || problem.kind !== 'multi') throw new Error(`${MOSAIC.id}: no such multi problem`);
const { cubes } = resolveMulti(problem);
const faces = cubeFaces();

console.log(`=== ${problem.number}. ${problem.title} (${problem.id}) ===\n`);
console.log(`The picture (# is ${MOSAIC.figure}, the front face's colour; . is ${MOSAIC.background}, the top face's):\n`);
for (const row of MOSAIC.picture) console.log(`    ${[...row].join(' ')}`);
console.log(`\nProof limit for the search: ${MOSAIC.proofLimit} moves.\n`);
console.log('  cube  face         method  moves  proven shortest  whole cubes solved  reference');

let total = 0;
for (let cube = 0; cube < faces.length; cube++) {
  const started = Date.now();
  const result = await referenceFor(cube, getSolver);
  total += countMoves(result.reference);
  console.log(
    `  ${cube + 1}     ${faces[cube].join('/')}  ${result.method.padEnd(6)}  ${String(countMoves(result.reference)).padStart(5)}  ${(result.proven ? 'yes' : 'no').padEnd(15)}  ${String(result.completionsTried).padStart(18)}  ${result.reference}  [${Date.now() - started} ms]`,
  );
  const made = applyMoves(solvedState(), result.reference);
  check(faceRows(made, 'F').join('/') === faces[cube].join('/'), `cube ${cube + 1}: the reference does not make the face`);
  check(problem.referenceSolutions[cube] === result.reference, `cube ${cube + 1}: the problem file has another reference`);
  check((problem.cubes[cube].provenOptimal === true) === result.proven, `cube ${cube + 1}: the problem file says otherwise about proven`);
  check(stateToString(cubes[cube].goal) === stateToString(goalState(cube)), `cube ${cube + 1}: the problem file has another goal cube`);
  check(stateToString(cubes[cube].start) === stateToString(solvedState()), `cube ${cube + 1}: it does not start solved`);
}
console.log(`\n  in all: ${total} moves`);

// For comparison only: what the fallback would have given, had the search found nothing.
const solver = await getSolver();
console.log('\nFor comparison, the solver over the same 20 whole cubes (not used where the search succeeded):');
for (let cube = 0; cube < faces.length; cube++) {
  const { reference, seed, tried } = await solverReference(cube, solver);
  console.log(`  cube ${cube + 1}: shortest of ${tried} is ${countMoves(reference)} moves (seed ${seed}); the search gives ${countMoves(searchReference(cube) ?? '')}`);
}

console.log(wrong === 0 ? '\nEverything is as recorded.' : `\n${wrong} thing(s) are not as recorded.`);
process.exit(wrong === 0 ? 0 : 1);
