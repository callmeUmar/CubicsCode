/**
 * Dev-only helper for the Decompose batch. Run with `npm run decompose-problems`.
 *
 * For every recipe in decompose-recipes.ts it builds Y and the start, checks
 * that Y satisfies the goal and that the promises about the start hold,
 * searches for a solution shorter than the intended one, and prints the start
 * (as the 54-letter state that goes into the problem file), the reference
 * solution, and what each move of the reference gets done.
 *
 * For a recipe whose intended solution is a seeded scramble, the seed is
 * chosen here: the first one, counting from 1, whose start needs exactly the
 * recipe's target number of moves. Run with `--scan` to redo that choice.
 */
import { checkReachable, piecesTouchedBy, stickersOfPiece } from '../src/cube3x3';
import {
  applyMove,
  countMoves,
  findShortestSolution,
  formatMove,
  formatMoves,
  matchesGoal,
  parseMoves,
  solvedState,
  stateToString,
  stickerIndex,
  type CubeState,
  type Face,
} from '../src/engine';
import { RECIPES, buildStart, buildY, goalOf, movesOf, type Recipe } from './decompose-recipes';

const solved = solvedState();
const scan = process.argv.includes('--scan');

function net(state: CubeState): string {
  const row = (face: Face, r: number) => [0, 1, 2].map((c) => state[stickerIndex(face, r, c)]).join('');
  const lines: string[] = [];
  for (let r = 0; r < 3; r++) lines.push(`        ${row('U', r)}`);
  for (let r = 0; r < 3; r++) lines.push(`    ${(['L', 'F', 'R', 'B'] as const).map((f) => row(f, r)).join(' ')}`);
  for (let r = 0; r < 3; r++) lines.push(`        ${row('D', r)}`);
  return lines.join('\n');
}

/** The shortest solution of a start under the recipe's goal and mask, searching up to `cap` moves. */
const shortest = (recipe: Recipe, start: CubeState, cap: number) => findShortestSolution(start, goalOf(recipe), recipe.mask, cap);

/** For a seeded M: the first seed whose start needs exactly the target number of moves. */
function chooseSeed(recipe: Recipe): number {
  if (typeof recipe.m === 'string') throw new Error('not a seeded recipe');
  for (let seed = 1; seed <= 500; seed++) {
    const start = buildStart(recipe, seed);
    if (!recipe.promises.every((p) => matchesGoal(start, solved, p.mask))) continue;
    if (shortest(recipe, start, recipe.targetOptimum!)?.length === recipe.targetOptimum) return seed;
  }
  throw new Error(`${recipe.id}: no seed up to 500 gives an optimum of ${recipe.targetOptimum}`);
}

for (const recipe of RECIPES) {
  console.log(`\n=== ${recipe.id} ===`);
  const seeded = typeof recipe.m !== 'string';
  if (seeded && (scan || (recipe.m as { seed: number }).seed === 0)) {
    console.log(`  first seed whose start needs exactly ${recipe.targetOptimum} moves: ${chooseSeed(recipe)}  (put this in the recipe)`);
    if ((recipe.m as { seed: number }).seed === 0) continue;
  }

  const y = buildY(recipe);
  const m = movesOf(recipe);
  const start = buildStart(recipe);
  const goal = goalOf(recipe);

  console.log(`  Y: random cube, seed ${recipe.ySeed}, holding ${recipe.yHeld.join(' ')}${recipe.yThen ? `, then: ${recipe.yThen}` : ''}`);
  console.log(`     Y satisfies the goal: ${matchesGoal(y, goal, recipe.mask)}; Y is a reachable cube: ${checkReachable(y).reachable}`);
  console.log(`  M: ${m}   (${countMoves(m)} moves${seeded ? `, randomScramble seed ${(recipe.m as { seed: number }).seed}` : ', written out'})`);
  console.log(`  start = Y with M undone: ${stateToString(start)}`);
  console.log(net(start));
  console.log(`     start already at the goal: ${matchesGoal(start, goal, recipe.mask)}; start reachable: ${checkReachable(start).reachable}`);
  for (const promise of recipe.promises) {
    console.log(`     promise "${promise.what}" holds at the start: ${matchesGoal(start, solved, promise.mask)}`);
  }

  const began = performance.now();
  const shorter = shortest(recipe, start, countMoves(m) - 1);
  const ms = Math.round(performance.now() - began);
  const reference = shorter ? formatMoves(shorter) : m;
  console.log(
    shorter
      ? `  search (${ms} ms): found a shorter solution, ${reference} (${shorter.length} moves) -> reference from "search"`
      : `  search (${ms} ms): nothing shorter than M within ${countMoves(m) - 1} moves -> reference is M ("constructed"), and it is optimal`,
  );

  // What each move of the reference gets done: the goal's pieces that are solved after it.
  const pieces = piecesTouchedBy(recipe.mask);
  const done = (state: CubeState) =>
    pieces.filter((piece) => stickersOfPiece(piece).every((i) => !recipe.mask[i] || state[i] === goal[i])).join(' ') || '(none)';
  console.log(`  pieces the goal asks about: ${pieces.join(' ')}`);
  console.log(`     at the start, in place: ${done(start)}`);
  let state = start;
  for (const move of parseMoves(reference)) {
    state = applyMove(state, move);
    console.log(`     after ${formatMove(move).padEnd(2)}: ${done(state)}`);
  }
  console.log(`     reference reaches the goal: ${matchesGoal(state, goal, recipe.mask)}`);
}
