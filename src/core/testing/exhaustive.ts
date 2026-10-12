/**
 * Listing every state of a small puzzle, with its distance from solved.
 * For the slow tests and for scripts; far too slow and too large for the app.
 */
import type { GroupToolkit } from '../group/toolkit';
import type { PuzzleMove } from '../frame';
import { poseTable, solvedState, type PuzzleState } from '../model';

export interface ExhaustiveTable {
  /** How many states are at each distance: `byDistance[0]` is 1, the solved state. */
  readonly byDistance: number[];
  /** How many states were found in all. */
  readonly states: number;
  /** The distance of a state held with its reference pieces at home, or undefined if it was not found. */
  distanceOf(state: PuzzleState): number | undefined;
  /** One of the states that are as far from solved as any state is. */
  readonly farthest: PuzzleState;
}

/**
 * Every state that can be reached from solved with the given moves, each
 * counting 1, found by going outwards one move at a time. The moves must keep
 * the reference pieces at home.
 */
export function listEveryState(toolkit: GroupToolkit, moves: readonly PuzzleMove[]): ExhaustiveTable {
  const { puzzle } = toolkit;
  const pieces = puzzle.pieces.length;
  if (puzzle.poseCount ** pieces >= Number.MAX_SAFE_INTEGER) throw new Error(`The ${puzzle.name} is too big to list state by state.`);
  /** One number for a state: its poses as the digits of a number. */
  const key = (state: PuzzleState) => {
    let code = 0;
    for (let piece = 0; piece < pieces; piece++) code = code * puzzle.poseCount + state[piece];
    return code;
  };
  const tables = moves.map((move) => poseTable(puzzle, move));
  const distance = new Map<number, number>();
  let frontier: Uint16Array[] = [Uint16Array.from({ length: pieces }, (_, piece) => solvedState(puzzle)[piece])];
  distance.set(key(frontier[0]), 0);
  const byDistance: number[] = [];
  let farthest: PuzzleState = frontier[0];
  for (let depth = 1; frontier.length > 0; depth++) {
    byDistance.push(frontier.length);
    farthest = frontier[0];
    const next: Uint16Array[] = [];
    for (const state of frontier) {
      for (const table of tables) {
        const to = state.map((pose) => table[pose]);
        const code = key(to);
        if (!distance.has(code)) {
          distance.set(code, depth);
          next.push(to);
        }
      }
    }
    frontier = next;
  }
  return { byDistance, states: distance.size, distanceOf: (state) => distance.get(key(state)), farthest };
}
