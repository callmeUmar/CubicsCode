/**
 * Dev-only helper for the Build a tool batch. Run with `npm run tool-problems`.
 *
 * For every case in tool-candidates.ts it builds the start from the written
 * effect in the problem file (never from a move sequence), prints it, and runs
 * each remembered sequence against it. A sequence that fails is not edited: the
 * script lists the standard repairs that work (a turn of the top before or
 * after; the mirror image) and what the sequence would solve as it stands.
 *
 * For the problems with no remembered sequence it re-runs the searches for
 * their parts, builds the commutators, and asks the cubejs solver for a
 * solution to compare lengths with.
 *
 * Nothing here ships to the browser. The 54-letter starts are pasted into the
 * problem data files, and `npm run validate` re-checks every one of them.
 */
import { EFFECT_SHAPES, buildEffect, describeEffect, piecesMask } from '../src/cube3x3';
import { getSolver } from '../src/cube3x3/solverNode';
import {
  applyMoves,
  commutator,
  countMoves,
  findShortestSolution,
  formatMoves,
  invert,
  isSolved,
  simplify,
  solvedState,
  stateToString,
  stickerIndex,
  type CubeState,
  type Face,
} from '../src/engine';
import { getMatchProblem, resolveProblem } from '../src/problems';
import { TOOL_CASES, TOP_LAYER, repairsThatWork } from './tool-candidates';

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
const withCount = (moves: string) => `${moves} (${countMoves(moves)})`;

const solver = await getSolver();
let wrong = 0;
const complain = (message: string) => {
  wrong++;
  console.log(`  !!! ${message}`);
};

for (const toolCase of TOOL_CASES) {
  const problem = getMatchProblem(toolCase.id);
  if (!problem?.effect) throw new Error(`${toolCase.id}: no such problem, or it has no written effect`);
  const { start: stored } = resolveProblem(problem);
  const built = buildEffect(problem.effect.effect);

  console.log(`\n=== ${problem.number}. ${problem.title} (${problem.id}) ===`);
  console.log(`  effect, in words:   ${problem.effect.says}`);
  console.log(`  effect, as built:   ${JSON.stringify(problem.effect.effect)}`);
  console.log(`  effect comes from:  ${toolCase.effectFrom}`);
  console.log(`  start:              ${spaced(built)}`);
  console.log(net(built));
  if (stateToString(built) !== stateToString(stored)) complain('the problem file does not hold this start');
  const shape = problem.effect.shape;
  if (shape) console.log(`  kind "${shape}": ${EFFECT_SHAPES[shape].test(built) ? 'yes' : 'NO'}`);

  for (const candidate of toolCase.remembered) {
    const solves = isSolved(applyMoves(built, candidate.sequence));
    console.log(`  ${solves ? 'solves' : 'FAILS '}  ${candidate.name}: ${withCount(candidate.sequence)}`);
    if ((candidate.outcome === 'solves') !== solves) complain(`recorded as "${candidate.outcome}"`);
    if (solves) continue;
    // What the sequence does solve, for the report. It never changes the written effect.
    console.log(`          as it stands it would solve: ${JSON.stringify(describeEffect(applyMoves(solved, invert(candidate.sequence))))}`);
    const repairs = repairsThatWork(built, candidate.sequence);
    console.log(repairs.length > 0 ? '          repairs that work:' : '          no turn of the top and no mirror image repairs it');
    for (const repair of repairs) console.log(`            ${repair.what}: ${withCount(repair.sequence)}`);
    if (candidate.repair && !repairs.some((r) => r.sequence === candidate.repair!.sequence)) complain('the recorded repair is not among them');
  }

  for (const part of toolCase.parts ?? []) {
    const target = buildEffect(part.topLayerEffect, { allowUnreachable: true });
    const mask = piecesMask(TOP_LAYER);
    const started = performance.now();
    const none = findShortestSolution(solved, target, mask, part.noneWithin);
    const found = findShortestSolution(solved, target, mask, part.noneWithin + 1);
    const ms = Math.round(performance.now() - started);
    console.log(`  part: ${part.what}`);
    console.log(`          search, up to ${part.noneWithin} moves: ${none ? formatMoves(none) : 'nothing'}`);
    console.log(`          search, up to ${part.noneWithin + 1} moves: ${found ? withCount(formatMoves(found)) : 'nothing'}  [${ms} ms]`);
    if (none || !found || formatMoves(found) !== part.found) complain(`recorded as ${part.found}`);
    console.log(`          on a solved cube it does: ${JSON.stringify(describeEffect(applyMoves(solved, part.found)))}`);
    for (const turn of ['U', 'U2', "U'"]) {
      const whole = simplify(commutator(part.found, turn));
      if (isSolved(applyMoves(built, whole))) console.log(`          commutator with ${turn} solves the start: ${withCount(whole)}`);
    }
  }

  const fromSolver = await solver.solve(built);
  console.log(`  cubejs solver:      ${withCount(fromSolver)}`);
  console.log(`  reference:          ${withCount(problem.referenceSolution)}`);
  console.log(`  chosen because:     ${toolCase.choice}`);
  if (!isSolved(applyMoves(built, problem.referenceSolution))) complain('the reference does not solve this start');
  if (countMoves(fromSolver) < problem.bestKnownMoves) console.log('  note: the solver is shorter than the reference');
}

// The corner commutator is one move past what validation proves; show the search that settles it.
const cornerCommutator = resolveProblem(getMatchProblem('corner-commutator')!);
const shorter = findShortestSolution(cornerCommutator.start, cornerCommutator.goal, cornerCommutator.mask, 7);
console.log(`\nCorner commutator, every sequence up to 7 moves: ${shorter ? formatMoves(shorter) : 'no solution'}`);

console.log(wrong === 0 ? '\nEverything is as recorded.' : `\n${wrong} thing(s) are not as recorded.`);
process.exit(wrong === 0 ? 0 : 1);
