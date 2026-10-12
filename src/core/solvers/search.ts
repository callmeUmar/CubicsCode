/**
 * The shortest way to a goal, found by trying every sequence, shortest first.
 *
 * This is the generic form of the 3x3 engine's findShortestSolution. It works
 * on any puzzle of the core and any goal that can be tested on a state, and it
 * is exact: if it returns a sequence of n moves, no shorter one exists; if it
 * returns null, nothing of at most `maxDepth` moves reaches the goal.
 *
 * Lengths are counted in the block turn metric (metric.ts): each move of the
 * list counts 1. Sequences that would only repeat others are skipped: two
 * turns of the same block in a row (they merge into one), and turns on the
 * same axis in the "wrong" order (turns about one axis do not disturb each
 * other, so only one order needs trying).
 *
 * It is slow in the way all such searches are: each extra move multiplies the
 * work by about the number of moves. SEARCH_DEPTH_LIMITS says how deep is
 * practical for each cube, from measured timings.
 */
import { isWholeTurn, type PuzzleMove } from '../frame';
import { poseTable, type Puzzle, type PuzzleState } from '../model';
import { allMoves } from '../frame';

/** Every move of the block turn metric: each block of neighbouring layers by each amount, without whole-puzzle turns. */
export function blockMoves(puzzle: Puzzle): PuzzleMove[] {
  return allMoves(puzzle).filter((move) => !isWholeTurn(puzzle, move));
}

/**
 * The block moves that leave the first layer of every axis alone.
 *
 * A block that includes the first layer does the same, as far as the pieces'
 * places relative to each other go, as the rest of that axis turned the other
 * way; the two differ by a turn of the whole puzzle. So when the goal does not
 * depend on how the puzzle is held (the solved rule, for one), these moves find
 * solutions of exactly the same lengths as all the block moves, with less work.
 * Do not use them for a goal that names particular places in space.
 */
export function blockMovesUpToRotation(puzzle: Puzzle): PuzzleMove[] {
  return blockMoves(puzzle).filter((move) => move.from > 0);
}

export interface SearchOptions {
  /** No sequence longer than this is tried. */
  readonly maxDepth: number;
  /** The moves that may be used; each counts 1. Defaults to every block move. */
  readonly moves?: readonly PuzzleMove[];
}

export interface SearchResult {
  /** The shortest sequence, or null if none of at most `maxDepth` moves exists. */
  readonly solution: PuzzleMove[] | null;
  /** How many states were looked at. */
  readonly nodes: number;
}

/**
 * The shortest sequence of at most `maxDepth` moves that takes `start` to a
 * state for which `isGoal` is true, with the number of states looked at.
 * An empty sequence means `start` already is one.
 *
 * `isGoal` is called very many times and is handed a state that is reused: it
 * must not keep it.
 */
export function searchShortest(puzzle: Puzzle, start: PuzzleState, isGoal: (state: PuzzleState) => boolean, options: SearchOptions): SearchResult {
  const moves = options.moves ?? blockMoves(puzzle);
  const tables = moves.map((move) => poseTable(puzzle, move));
  const pieces = start.length;
  // One scratch state per depth, so the search allocates nothing as it runs.
  const states = Array.from({ length: options.maxDepth + 1 }, () => new Uint16Array(pieces));
  for (let piece = 0; piece < pieces; piece++) states[0][piece] = start[piece];
  const path: number[] = [];
  let nodes = 0;

  /** True if `next` straight after `previous` would only repeat a sequence tried in another form. */
  const redundant = (previous: PuzzleMove, next: PuzzleMove) =>
    previous.axis === next.axis && (next.from < previous.from || (next.from === previous.from && next.to <= previous.to));

  const search = (depth: number, remaining: number): boolean => {
    const state = states[depth];
    nodes++;
    // Shorter solutions were already ruled out by the earlier, shallower passes.
    if (remaining === 0) return isGoal(state);
    const next = states[depth + 1];
    const previous = depth > 0 ? moves[path[depth - 1]] : undefined;
    for (let m = 0; m < moves.length; m++) {
      if (previous && redundant(previous, moves[m])) continue;
      const table = tables[m];
      for (let piece = 0; piece < pieces; piece++) next[piece] = table[state[piece]];
      path[depth] = m;
      if (search(depth + 1, remaining - 1)) return true;
    }
    return false;
  };

  for (let depth = 0; depth <= options.maxDepth; depth++) {
    path.length = 0;
    if (search(0, depth)) return { solution: path.slice(0, depth).map((m) => moves[m]), nodes };
  }
  return { solution: null, nodes };
}

/** The shortest sequence alone (see `searchShortest`). */
export function findShortestSolution(
  puzzle: Puzzle,
  start: PuzzleState,
  isGoal: (state: PuzzleState) => boolean,
  options: SearchOptions,
): PuzzleMove[] | null {
  return searchShortest(puzzle, start, isGoal, options).solution;
}
