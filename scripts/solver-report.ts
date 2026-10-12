/**
 * `npm run solver-report`: measures the solvers and prints what a report needs.
 *
 *   - 2x2: every state listed with its distance, in the half-turn and the
 *     quarter-turn metric, and the optimal solver checked against the list;
 *   - every cube: 20 random states solved, verified by applying the solution,
 *     with the lengths (block turn metric) and the times;
 *   - the recorded depth limits of the generic search.
 *
 * Pass `--quick` to skip the 2x2 listing (about half a minute).
 */
import {
  CUBE_SEARCH_DEPTH,
  CUBE_SIZES,
  applyMoves,
  buildToolkit,
  countMoves,
  cubePuzzle,
  isSolved,
  randomState,
  rotateWhole,
  seededRandom,
  stateCounts,
} from '../src/core';
import { blockMoves, blockMovesUpToRotation, createOptimalSolver } from '../src/core/solvers';
import { listEveryState } from '../src/core/testing/exhaustive';
import { nodeSolverFor } from '../src/solvers/node';

const quick = process.argv.includes('--quick');

if (!quick) {
  const puzzle = cubePuzzle(2);
  const toolkit = buildToolkit(puzzle);
  const solver = createOptimalSolver(toolkit);
  console.log('2x2: every state listed with its distance (one corner held; the three layers that miss it turn)');
  for (const [name, moves] of [
    ['half-turn metric (any turn of a face counts 1)', solver.moves],
    ['quarter-turn metric (a half turn counts 2)', solver.moves.filter((move) => move.turns !== 2)],
  ] as const) {
    const started = performance.now();
    const table = listEveryState(toolkit, moves);
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    console.log(`  ${name}: ${table.states} positions (toolkit: ${stateCounts(toolkit).pictures}), farthest ${table.byDistance.length - 1} moves, listed in ${seconds} s`);
    console.log(`    by distance: ${table.byDistance.join(', ')}`);
    if (moves === solver.moves) {
      const random = seededRandom(11_000);
      let equal = 0;
      for (let i = 0; i < 1000; i++) {
        const state = randomState(toolkit, random);
        if (solver.solve(state).length === table.distanceOf(state)) equal++;
      }
      console.log(`    optimal solver: length equals the listed distance on ${equal} of 1000 random states; tables hold ${solver.tableEntries} entries`);
    }
  }
}

console.log('\nEvery cube: 20 random states solved and checked by applying the solution (moves in the block turn metric)');
for (const size of CUBE_SIZES) {
  const puzzle = cubePuzzle(size);
  const toolkit = buildToolkit(puzzle);
  const solver = nodeSolverFor(puzzle.id);
  const random = seededRandom(12_000 + size);
  const firstStarted = performance.now();
  await solver.solve(randomState(toolkit, seededRandom(1)));
  const first = performance.now() - firstStarted;
  const lengths: number[] = [];
  const times: number[] = [];
  let solved = 0;
  for (let i = 0; i < 20; i++) {
    const made = randomState(toolkit, random);
    const state = i % 2 === 0 ? made : rotateWhole(puzzle, made, 1 + Math.floor(random() * 23));
    const started = performance.now();
    const solution = await solver.solve(state);
    times.push(performance.now() - started);
    if (isSolved(puzzle, applyMoves(puzzle, state, solution))) solved++;
    lengths.push(countMoves(puzzle, solution));
  }
  lengths.sort((a, b) => a - b);
  times.sort((a, b) => a - b);
  console.log(
    `  ${puzzle.id}  ${solver.label.padEnd(12)}  solved ${solved}/20  moves min ${lengths[0]}, median ${lengths[10]}, max ${lengths[19]}  ` +
      `first solve ${first.toFixed(0)} ms (builds tables), then median ${times[10].toFixed(1)} ms, max ${times[19].toFixed(1)} ms`,
  );
}

console.log('\nGeneric shortest-solution search: recorded depth limits (see CUBE_SEARCH_DEPTH for the timings behind them)');
for (const size of CUBE_SIZES) {
  const puzzle = cubePuzzle(size);
  const limits = CUBE_SEARCH_DEPTH[size];
  console.log(
    `  ${puzzle.id}  every block move: ${blockMoves(puzzle).length} moves, depth ${limits.everyBlockMove}   ` +
      `up to how the cube is held: ${blockMovesUpToRotation(puzzle).length} moves, depth ${limits.upToRotation}`,
  );
}
