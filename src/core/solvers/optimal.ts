/**
 * An exact solver for small puzzles: it always returns a shortest solution.
 *
 * The method is the standard one for small puzzles (iterative deepening with
 * distance tables, "IDA*"). The state of each move-orbit is boiled down to two
 * small numbers, called coordinates here:
 *
 *   - where its pieces are (which piece is in which place);
 *   - how the pieces in each place are turned.
 *
 * For each coordinate on its own, every value's distance from solved is found
 * once by trying all moves outwards from solved, and kept in a table. A state
 * can never be solved in fewer moves than any one of its coordinates needs, so
 * the largest of those table values is a floor under the true distance. The
 * search then tries sequences of 0, 1, 2, ... moves, and abandons a sequence as
 * soon as the moves made plus that floor exceed the length being tried. The
 * first sequence that solves the puzzle is a shortest one: every shorter
 * length was tried in full and failed.
 *
 * Lengths are in the block turn metric. The puzzle is solved with its reference
 * pieces held still (see the group toolkit), which loses nothing, because any
 * turn of a layer holding a reference piece is a turn of the rest of that axis
 * seen with the puzzle held differently. That is only true when every block
 * move, up to how the puzzle is held, leaves the reference in place; puzzles
 * for which it is not are refused. So are puzzles with pieces that look alike,
 * and puzzles whose orbits are too big for tables. Of the cubes, that leaves
 * the 2x2.
 */
import { isReachable, lookAlikes, stateCounts, type GroupToolkit } from '../group/toolkit';
import { turnedMove } from '../frame';
import type { PuzzleMove } from '../frame';
import { poseTable, rotateWhole, type PuzzleState } from '../model';
import { blockMovesUpToRotation } from './search';

/** The largest tables this solver will build, in entries. */
const TABLE_LIMIT = 500_000;

interface OrbitCoordinates {
  /** The orbit's places, as position numbers. */
  readonly positions: readonly number[];
  readonly orientations: number;
  /** For each move: where each value of the "which piece is where" coordinate goes. */
  readonly placeMove: readonly Uint32Array[];
  readonly placeDistance: Uint8Array;
  /** The same for the "how are the pieces turned" coordinate; empty if the pieces cannot be turned in place. */
  readonly turnMove: readonly Uint32Array[];
  readonly turnDistance: Uint8Array;
}

export interface OptimalSolver {
  /** The moves it uses: each counts 1 in the block turn metric. */
  readonly moves: readonly PuzzleMove[];
  /** How many table entries it holds in all. */
  readonly tableEntries: number;
  /** A shortest solution. Throws for a state that cannot be reached. */
  solve(state: PuzzleState): PuzzleMove[];
}

const factorial = (n: number) => {
  let product = 1;
  for (let i = 2; i <= n; i++) product *= i;
  return product;
};

/** The number of an arrangement among all arrangements of its length (its rank, counting from 0). */
function rankArrangement(arrangement: ArrayLike<number>): number {
  const n = arrangement.length;
  let rank = 0;
  for (let i = 0; i < n; i++) {
    let smaller = 0;
    for (let j = i + 1; j < n; j++) if (arrangement[j] < arrangement[i]) smaller++;
    rank = rank * (n - i) + smaller;
  }
  return rank;
}

/** The arrangement with a given rank. */
function unrankArrangement(rank: number, n: number): number[] {
  const digits = new Array<number>(n);
  for (let i = n - 1; i >= 0; i--) {
    digits[i] = rank % (n - i);
    rank = Math.floor(rank / (n - i));
  }
  const left = Array.from({ length: n }, (_, i) => i);
  return digits.map((digit) => left.splice(digit, 1)[0]);
}

/** Distance of every value of a coordinate from value 0, by trying all moves outwards from 0. */
function distancesFromZero(size: number, moveTables: readonly Uint32Array[]): Uint8Array {
  const distance = new Uint8Array(size).fill(255);
  distance[0] = 0;
  let frontier = [0];
  for (let depth = 1; frontier.length > 0; depth++) {
    const next: number[] = [];
    for (const value of frontier) {
      for (const table of moveTables) {
        const to = table[value];
        if (distance[to] === 255) {
          distance[to] = depth;
          next.push(to);
        }
      }
    }
    frontier = next;
  }
  return distance;
}

export function createOptimalSolver(toolkit: GroupToolkit): OptimalSolver {
  const { puzzle, posePosition, poseTurn, poseAt, homePiece } = toolkit;
  const moves = blockMovesUpToRotation(puzzle);
  const tables = moves.map((move) => poseTable(puzzle, move));
  const holdsReference = tables.every((table) =>
    puzzle.reference.every((piece) => table[puzzle.pieces[piece].homePose] === puzzle.pieces[piece].homePose),
  );
  if (!holdsReference) {
    throw new Error(`The exact solver cannot be used for the ${puzzle.name}: some of its moves move the pieces that are held still.`);
  }
  if (stateCounts(toolkit).lookAlikeRearrangements !== 1n || lookAlikes(toolkit).groups.length > 0) {
    throw new Error(`The exact solver cannot be used for the ${puzzle.name}: it has pieces that look alike or turns that cannot be seen.`);
  }

  const orbits: OrbitCoordinates[] = [];
  for (const moveOrbit of toolkit.moveOrbits) {
    const positions = moveOrbit.positions;
    const n = positions.length;
    const k = moveOrbit.orientations;
    const local = new Map(positions.map((position, i) => [position, i]));
    // What each move does to the orbit: where the piece in each place goes, and how much it is turned on the way.
    const effect = tables.map((table) => {
      const goes = new Uint8Array(n);
      const turned = new Uint8Array(n);
      positions.forEach((position, i) => {
        const after = table[poseAt[position][0]];
        goes[i] = local.get(posePosition[after])!;
        turned[i] = poseTurn[after];
      });
      return { goes, turned };
    });
    if (effect.every(({ goes, turned }) => goes.every((to, i) => to === i) && turned.every((t) => t === 0))) continue; // never moves

    const placeCount = factorial(n);
    const turnCount = k > 1 ? k ** n : 1;
    if (placeCount > TABLE_LIMIT || turnCount > TABLE_LIMIT) {
      throw new Error(`The exact solver cannot be used for the ${puzzle.name}: an orbit of ${n} pieces is too large for its tables.`);
    }
    // "Which piece is where": entry i of the arrangement is the place of the piece whose home is place i.
    const placeMove = effect.map(({ goes }) => {
      const table = new Uint32Array(placeCount);
      for (let rank = 0; rank < placeCount; rank++) table[rank] = rankArrangement(unrankArrangement(rank, n).map((place) => goes[place]));
      return table;
    });
    // "How are they turned": digit i (base k) is the turn of whatever piece sits in place i.
    const turnMove =
      k > 1
        ? effect.map(({ goes, turned }) => {
            const table = new Uint32Array(turnCount);
            const digits = new Uint8Array(n);
            const next = new Uint8Array(n);
            for (let code = 0; code < turnCount; code++) {
              let rest = code;
              for (let i = n - 1; i >= 0; i--) {
                digits[i] = rest % k;
                rest = Math.floor(rest / k);
              }
              for (let i = 0; i < n; i++) next[goes[i]] = (digits[i] + turned[i]) % k;
              let to = 0;
              for (let i = 0; i < n; i++) to = to * k + next[i];
              table[code] = to;
            }
            return table;
          })
        : [];
    orbits.push({
      positions,
      orientations: k,
      placeMove,
      placeDistance: distancesFromZero(placeCount, placeMove),
      turnMove,
      turnDistance: k > 1 ? distancesFromZero(turnCount, turnMove) : new Uint8Array(1),
    });
  }

  /** The coordinates of a state held in the frame: for each orbit, its place number and its turn number. */
  const coordinatesOf = (state: PuzzleState): number[] => {
    const out: number[] = [];
    for (const orbit of orbits) {
      const local = new Map(orbit.positions.map((position, i) => [position, i]));
      const n = orbit.positions.length;
      const arrangement = new Array<number>(n);
      const digits = new Array<number>(n).fill(0);
      orbit.positions.forEach((position, i) => {
        const pose = state[homePiece[position]];
        const place = local.get(posePosition[pose])!;
        arrangement[i] = place;
        digits[place] = poseTurn[pose];
      });
      // On the solved puzzle the arrangement is 0, 1, 2, ... (rank 0) and every digit is 0.
      out.push(rankArrangement(arrangement), orbit.orientations > 1 ? digits.reduce((code, digit) => code * orbit.orientations + digit, 0) : 0);
    }
    return out;
  };

  const floorOf = (coordinates: readonly number[]) => {
    let floor = 0;
    orbits.forEach((orbit, o) => {
      floor = Math.max(floor, orbit.placeDistance[coordinates[2 * o]], orbit.turnDistance[coordinates[2 * o + 1]]);
    });
    return floor;
  };

  const solveHeld = (start: readonly number[]): number[] => {
    const path: number[] = [];
    const width = start.length;
    const stack: number[][] = [Array.from(start)];
    const search = (depth: number, remaining: number): boolean => {
      const here = stack[depth];
      const floor = floorOf(here);
      if (floor > remaining) return false;
      if (remaining === 0) return true; // the floor is 0 only when every coordinate is solved
      const previous = depth > 0 ? moves[path[depth - 1]] : undefined;
      const next = (stack[depth + 1] ??= new Array<number>(width));
      for (let m = 0; m < moves.length; m++) {
        const move = moves[m];
        if (previous && previous.axis === move.axis && (move.from < previous.from || (move.from === previous.from && move.to <= previous.to))) continue;
        for (let o = 0; o < orbits.length; o++) {
          next[2 * o] = orbits[o].placeMove[m][here[2 * o]];
          next[2 * o + 1] = orbits[o].orientations > 1 ? orbits[o].turnMove[m][here[2 * o + 1]] : 0;
        }
        path[depth] = m;
        if (search(depth + 1, remaining - 1)) return true;
      }
      return false;
    };
    for (let length = floorOf(start); ; length++) {
      path.length = 0;
      if (search(0, length)) return path.slice(0, length);
      if (length > 250) throw new Error('The exact solver found no solution; this should not happen for a reachable state.');
    }
  };

  return {
    moves,
    tableEntries: orbits.reduce((sum, orbit) => sum + orbit.placeDistance.length + orbit.turnDistance.length, 0),
    solve: (state) => {
      if (!isReachable(toolkit, state)) throw new Error(`This state of the ${puzzle.name} cannot be reached by turning it, so it has no solution.`);
      // Hold the puzzle so that its reference pieces are at home, solve it there, and hand the moves back as
      // they are for the puzzle held the way it was given.
      for (let r = 0; r < puzzle.rotations.size; r++) {
        const held = r === 0 ? state : rotateWhole(puzzle, state, r);
        if (!puzzle.reference.every((piece) => held[piece] === puzzle.pieces[piece].homePose)) continue;
        const back = puzzle.rotations.inverse[r];
        return solveHeld(coordinatesOf(held)).map((m) => turnedMove(puzzle, moves[m], back));
      }
      throw new Error('No way of holding the puzzle puts its reference pieces at home.');
    },
  };
}
