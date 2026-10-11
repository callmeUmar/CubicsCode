/**
 * Making MIX puzzles on the puzzles of the shared core (every puzzle but the
 * 3x3, whose MIX is in generate.ts). What each level means on each puzzle, and
 * why, is in puzzleMixPlan.ts.
 *
 * Like generate.ts, nothing here touches React or storage, and every random
 * choice comes from the source of random numbers that is handed in. In the app
 * this runs in the solver worker, off the main thread, because proving that a
 * puzzle needs as many moves as it claims takes a moment on the big cubes.
 *
 * Every state made here can be reached by turning the puzzle: it is either a
 * sequence of moves applied to the solved puzzle, or a random state from the
 * group toolkit, which only makes reachable ones. The tests check both, and
 * that every scramble that is shown makes exactly the start it is shown with.
 */
import type { PuzzleFrame, PuzzleMove } from '../core/frame';
import { randomState } from '../core/group/toolkit';
import { countMoves } from '../core/metric';
import { applyMoves, invertMoves, solvedState, solvedTest, type Puzzle, type PuzzleState } from '../core/model';
import { randomBelow } from '../core/random';
import type { Solve3x3 } from '../core/solvers/cubes';
import { blockMoves, blockMovesUpToRotation, searchShortest } from '../core/solvers/search';
import { cubeKit, type PuzzleKit } from '../puzzles/cubeKit';
import { cubeSizeOf, solverFor } from '../solvers/service';
import type { MixLevel, ShortMixLevel } from './generate';
import { mixPlan, type HardMix, type PuzzleMix } from './puzzleMixPlan';

/** How many times a puzzle may be thrown away and made again before giving up. It is almost always kept at once. */
const MAX_TRIES = 1000;

const poses = (state: PuzzleState): number[] => Array.from({ length: state.length }, (_, piece) => state[piece]);

/**
 * True if no sequence of fewer than `atLeast` moves solves the state: every
 * shorter sequence is tried. The solved rule does not care how the puzzle is
 * held, so the moves that leave one corner of the puzzle alone are enough.
 */
export function needsAtLeast(puzzle: Puzzle, state: PuzzleState, atLeast: number): boolean {
  if (atLeast <= 0) return true;
  return searchShortest(puzzle, state, solvedTest(puzzle), { maxDepth: atLeast - 1, moves: blockMovesUpToRotation(puzzle) }).solution === null;
}

/**
 * The moves a random-move scramble is made of: the ones the WCA has names for
 * (Regulations 12a1 and 12a2), which are a face alone or a face together with
 * the layers behind it, up to half of the puzzle.
 *
 * On a puzzle with an even number of layers, exactly half of it from one side
 * is the other half from the other side turned the opposite way, with the
 * whole puzzle turned too. Only one of the two is used, so that no two moves
 * of the list are the same move in disguise.
 */
export function outerBlockMoves(puzzle: PuzzleFrame): PuzzleMove[] {
  const moves: PuzzleMove[] = [];
  for (const axis of puzzle.axes) {
    const last = axis.layerCount - 1;
    const half = Math.floor(axis.layerCount / 2);
    for (let layers = 1; layers <= half; layers++) {
      const blocks = [{ from: last - layers + 1, to: last }];
      if (2 * layers !== axis.layerCount) blocks.push({ from: 0, to: layers - 1 });
      for (const block of blocks) {
        for (let turns = 1; turns < axis.order; turns++) moves.push({ axis: axis.index, ...block, turns });
      }
    }
  }
  return moves;
}

/**
 * `length` moves drawn at random from `pool`, such that nothing in the
 * sequence merges: within a run of moves about one axis (which do not disturb
 * each other, whatever their order) no block of layers is turned twice.
 */
export function randomMoves(pool: readonly PuzzleMove[], length: number, random: () => number): PuzzleMove[] {
  const moves: PuzzleMove[] = [];
  /** The blocks turned so far in the run of moves about one axis that the sequence ends with. */
  let run: PuzzleMove[] = [];
  while (moves.length < length) {
    const move = pool[randomBelow(random, pool.length)];
    if (run.length > 0 && run[0].axis !== move.axis) run = [];
    if (run.some((earlier) => earlier.from === move.from && earlier.to === move.to)) continue;
    run.push(move);
    moves.push(move);
  }
  return moves;
}

/** `length` moves drawn at random from `pool`, no two neighbours about the same axis. */
function randomTurns(pool: readonly PuzzleMove[], length: number, random: () => number): PuzzleMove[] {
  const moves: PuzzleMove[] = [];
  while (moves.length < length) {
    const move = pool[randomBelow(random, pool.length)];
    if (moves.length > 0 && moves[moves.length - 1].axis === move.axis) continue;
    moves.push(move);
  }
  return moves;
}

/**
 * An Easy or Medium puzzle: as many random moves as the level aims for, kept
 * only if no shorter sequence solves it. The scramble played backwards is then
 * a shortest solution.
 */
function shortMix(kit: PuzzleKit, level: ShortMixLevel, targets: readonly number[], random: () => number): PuzzleMix {
  const { puzzle, notation } = kit;
  const target = targets[randomBelow(random, targets.length)];
  const pool = blockMoves(puzzle);
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const scramble = randomTurns(pool, target, random);
    const start = applyMoves(puzzle, solvedState(puzzle), scramble);
    if (!needsAtLeast(puzzle, start, target)) continue;
    return {
      puzzleId: puzzle.id,
      level,
      made: 'few moves',
      start: poses(start),
      scramble: null,
      solution: notation.format(invertMoves(puzzle, scramble)),
      solutionIs: 'shortest',
      optimum: target,
    };
  }
  throw new Error(`No ${level} puzzle with ${target} moves turned up on the ${puzzle.name} in ${MAX_TRIES} tries.`);
}

/**
 * A Hard puzzle that is a random state. `draw` hands over one random state
 * each time it is called; a state that is too close to solved is thrown away
 * and another is drawn, which leaves every state that is far enough equally likely.
 */
export async function randomStateMix(
  kit: PuzzleKit,
  plan: Extract<HardMix, { kind: 'random state' }>,
  draw: () => PuzzleState,
  solve3x3: Solve3x3,
): Promise<PuzzleMix> {
  const { puzzle, notation } = kit;
  const common = { puzzleId: puzzle.id, level: 'Hard', made: 'random state' } as const;
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const state = draw();
    if (!plan.scrambleText) {
      if (!needsAtLeast(puzzle, state, plan.atLeast)) continue;
      return { ...common, start: poses(state), scramble: null, solution: null, solutionIs: null, optimum: null };
    }
    // A scramble is shown only where the solver is exact: its answer is then the shortest solution, and that
    // answer played backwards is the shortest scramble.
    const solver = solverFor(puzzle.id, solve3x3);
    if (solver.label !== 'optimal') throw new Error(`The ${puzzle.name} has no exact solver, so its random states have no scramble to show.`);
    const solution = await solver.solve(state);
    const optimum = countMoves(puzzle, solution);
    if (optimum < plan.atLeast) continue;
    const scramble = invertMoves(puzzle, solution);
    // The solver may have solved it into the solved puzzle held another way; the start is what the scramble makes.
    const start = applyMoves(puzzle, solvedState(puzzle), scramble);
    return { ...common, start: poses(start), scramble: notation.format(scramble), solution: notation.format(solution), solutionIs: 'shortest', optimum };
  }
  throw new Error(`No random state of the ${puzzle.name} that needs at least ${plan.atLeast} moves turned up in ${MAX_TRIES} tries.`);
}

/** A Hard puzzle that is random moves from solved, as the WCA scrambles the biggest cubes. */
export function randomMovesMix(kit: PuzzleKit, plan: Extract<HardMix, { kind: 'random moves' }>, random: () => number): PuzzleMix {
  const { puzzle, notation } = kit;
  const pool = outerBlockMoves(puzzle);
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    const scramble = randomMoves(pool, plan.length, random);
    const start = applyMoves(puzzle, solvedState(puzzle), scramble);
    if (!needsAtLeast(puzzle, start, plan.atLeast)) continue;
    return {
      puzzleId: puzzle.id,
      level: 'Hard',
      made: 'random moves',
      start: poses(start),
      scramble: notation.format(scramble),
      solution: notation.format(invertMoves(puzzle, scramble)),
      solutionIs: 'scramble backwards',
      optimum: null,
    };
  }
  throw new Error(`No scramble of ${plan.length} random moves that needs at least ${plan.atLeast} moves turned up on the ${puzzle.name} in ${MAX_TRIES} tries.`);
}

/**
 * A MIX puzzle for a puzzle of the core at a level. Rejects for a puzzle that
 * has no plan here (the 3x3, whose MIX is generate.ts, or no such puzzle).
 */
export async function generatePuzzleMix(puzzleId: string, level: MixLevel, random: () => number, solve3x3: Solve3x3): Promise<PuzzleMix> {
  const plan = mixPlan(puzzleId);
  const size = cubeSizeOf(puzzleId);
  if (!plan || size === null) throw new Error(`MIX has no puzzles for "${puzzleId}".`);
  const kit = cubeKit(size);
  if (level !== 'Hard') return shortMix(kit, level, plan.targets[level], random);
  if (plan.hard.kind === 'random moves') return randomMovesMix(kit, plan.hard, random);
  return randomStateMix(kit, plan.hard, () => randomState(kit.toolkit(), random), solve3x3);
}
