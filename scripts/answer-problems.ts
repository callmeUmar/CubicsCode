/**
 * Dev-only helper for the problems that are answered instead of played
 * (numbers 44 to 53). Run with `npm run answer-problems`.
 *
 * For every recipe in answer-recipes.ts it works out what the recipe gives and
 * compares it with the problem file:
 *
 *  - predict: the four options with what each wrong one is, which one is
 *    right, and the right picture.
 *  - possible: the position, the checker's verdict next to what the owner
 *    expected, the rule that is broken, and for a reachable position the
 *    solver's solution. The solver is not run on an unreachable one.
 *  - cycle: the number of repeats computed two ways, next to the number
 *    usually quoted, and the explanation.
 *
 * Nothing here ships to the browser. It exits with an error if a problem file
 * and its recipe disagree, or if a computed value differs from an expected one.
 */
import { INVARIANT_RULE, buildEffect, checkReachable, cycleStructure, describeCycles, orderFromCycles } from '../src/cube3x3';
import { getSolver } from '../src/cube3x3/solverNode';
import {
  applyMoves,
  countMoves,
  matchingOptions,
  orderByRepeating,
  predictCandidates,
  predictOptions,
  solvedState,
  stateToString,
  stickerIndex,
  type CubeState,
  type Face,
} from '../src/engine';
import { getProblem } from '../src/problems';
import { CYCLE_RECIPES, POSSIBLE_RECIPES, PREDICT_RECIPES } from './answer-recipes';

const solved = solvedState();

function net(state: CubeState): string {
  const row = (face: Face, r: number) => [0, 1, 2].map((c) => state[stickerIndex(face, r, c)]).join('');
  const lines: string[] = [];
  for (let r = 0; r < 3; r++) lines.push(`        ${row('U', r)}`);
  for (let r = 0; r < 3; r++) lines.push(`    ${(['L', 'F', 'R', 'B'] as const).map((f) => row(f, r)).join(' ')}`);
  for (let r = 0; r < 3; r++) lines.push(`        ${row('D', r)}`);
  return lines.join('\n');
}

const spaced = (state: CubeState) => stateToString(state).match(/.{9}/g)!.join(' ');
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

let wrong = 0;
const complain = (message: string) => {
  wrong++;
  console.log(`  !!! ${message}`);
};

function heading(id: string): ReturnType<typeof getProblem> {
  const problem = getProblem(id);
  console.log(`\n=== ${problem ? `${problem.number}. ${problem.title}` : '?'} (${id}) ===`);
  if (!problem) complain('no such problem');
  return problem;
}

console.log('PREDICT: which picture does the sequence make?');
for (const recipe of PREDICT_RECIPES) {
  const problem = heading(recipe.id);
  const options = predictOptions(recipe.sequence, recipe.seed);
  const right = matchingOptions(solved, recipe.sequence, options);
  const candidates = predictCandidates(recipe.sequence);
  console.log(`  sequence: ${recipe.sequence} (${countMoves(recipe.sequence)} moves), seed ${recipe.seed}`);
  options.forEach((option, i) => {
    const what = right.includes(i) ? 'RIGHT: the sequence itself' : `wrong: ${candidates.find((c) => c.moves === option)?.what ?? '?'}`;
    console.log(`  ${'ABCD'[i]}  ${option.padEnd(22)} ${what}`);
  });
  console.log(`  the right picture:\n${net(applyMoves(solved, recipe.sequence))}`);
  if (right.length !== 1) complain('not exactly one option is right');
  if (problem?.kind !== 'predict' || problem.sequence !== recipe.sequence || !same(problem.options, options)) {
    complain('the problem file does not hold this sequence and these options');
  }
}

console.log('\n\nPOSSIBLE: can turning reach this position?');
const solver = await getSolver();
for (const recipe of POSSIBLE_RECIPES) {
  const problem = heading(recipe.id);
  const position = buildEffect(recipe.effect, { allowUnreachable: true });
  const verdict = checkReachable(position);
  const says = verdict.reachable ? 'possible' : 'impossible';
  console.log(`  effect:   ${JSON.stringify(recipe.effect)}`);
  console.log(`  position: ${spaced(position)}\n${net(position)}`);
  console.log(`  the owner expected: ${recipe.ownerExpects}`);
  console.log(`  the checker says:   ${says}${says === recipe.ownerExpects ? '' : '   <-- DISAGREES'}`);
  if (verdict.physical) for (const rule of verdict.failed) console.log(`  rule broken: ${INVARIANT_RULE[rule]}`);
  if (says !== recipe.ownerExpects) complain('the checker and the owner disagree; the problem must stay out until the owner decides');
  if (problem?.kind !== 'possible' || stateToString(position) !== problem.position.replace(/\s+/g, '') || problem.answer !== says) {
    complain('the problem file does not hold this position and this answer');
  }
  // The solver is asked only when the checker says the position can be reached; otherwise it might never finish.
  if (verdict.reachable) {
    const solution = await solver.solve(position);
    console.log(`  cubejs solver: ${solution} (${countMoves(solution)} moves)`);
    if (problem?.kind === 'possible' && problem.referenceSolution !== solution) complain('the problem file has another reference solution');
  } else {
    console.log('  cubejs solver: not run (the position cannot be reached)');
  }
}

console.log('\n\nCYCLE: how many repeats bring the cube back?');
console.log('\n  sequence        quoted  by repeating  from the cycles');
for (const recipe of CYCLE_RECIPES) {
  const repeating = orderByRepeating(recipe.sequence);
  const fromCycles = orderFromCycles(cycleStructure(applyMoves(solved, recipe.sequence)));
  const agree = repeating === recipe.quoted && fromCycles === recipe.quoted;
  console.log(
    `  ${recipe.sequence.padEnd(14)}  ${String(recipe.quoted).padStart(6)}  ${String(repeating).padStart(12)}  ${String(fromCycles).padStart(15)}${agree ? '' : '   <-- DIFFERS'}`,
  );
}
for (const recipe of CYCLE_RECIPES) {
  const problem = heading(recipe.id);
  const after = applyMoves(solved, recipe.sequence);
  const cycles = cycleStructure(after);
  const repeating = orderByRepeating(recipe.sequence);
  console.log(`  sequence: ${recipe.sequence}`);
  console.log(`  after one go:\n${net(after)}`);
  for (const cycle of cycles) console.log(`  ${cycle.kind} loop: ${cycle.places.join(' -> ')}${cycle.turned ? ' (comes home turned)' : ''}: ${cycle.order} repeats`);
  console.log('  explanation shown after a right answer:');
  for (const sentence of describeCycles(cycles)) console.log(`    ${sentence}`);
  if (repeating !== orderFromCycles(cycles)) complain('the two ways of computing the answer disagree');
  if (repeating !== recipe.quoted) complain(`quoted ${recipe.quoted}, computed ${repeating}; the problem must stay out until the owner decides`);
  if (problem?.kind !== 'cycle' || problem.sequence !== recipe.sequence) complain('the problem file does not hold this sequence');
}

console.log(wrong === 0 ? '\nEverything is as recorded.' : `\n${wrong} thing(s) are not as recorded.`);
process.exit(wrong === 0 ? 0 : 1);
