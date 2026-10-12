/**
 * A generic solver for pieces that have one way round in each place: it moves
 * them three at a time.
 *
 * On a big cube those are the "wing" edges and the movable centres: unlike a
 * corner, such a piece cannot be turned in its place, so putting it in the
 * right place is all there is to do.
 *
 * Nothing here is a remembered algorithm. Everything is found by search when
 * the solver is first made:
 *
 *   1. MACROS. Short sequences of the form "do A, do B, undo A, undo B" (a
 *      commutator) are tried in bulk. The ones kept are those that move exactly
 *      three pieces round in a loop and leave every other piece of the puzzle
 *      exactly as it was.
 *   2. SET-UPS. If a sequence loops three pieces, then "do a move m, do the
 *      sequence, undo m" loops the three pieces that m brings to their places.
 *      Repeating this from the macros reaches every loop of three pieces of an
 *      orbit, each with the shortest sequence found for it.
 *   3. SOLVING. An orbit is solved by applying, again and again, the loop that
 *      puts the most pieces right for the turns it costs.
 *
 * A loop of three is an even shuffle, so it cannot fix an orbit whose pieces
 * are shuffled oddly. For orbits of pieces that all look different, one extra
 * quarter turn of the right inner layer makes the shuffle even first. Orbits
 * with look-alike pieces (centres) never need it: two pieces that look the same
 * can always be counted as swapped.
 *
 * The result is long (hundreds of turns on a big cube) and makes no attempt to
 * be short. It is a "reference" solver in the sense of rule R8.
 */
import { lookAlikes, type GroupToolkit } from '../group/toolkit';
import { permutationSign } from '../group/permutation';
import type { PuzzleMove } from '../frame';
import { poseTable, type PuzzleState } from '../model';

type Table = Uint16Array;

const compose = (first: Table, second: Table): Table => {
  const out = new Uint16Array(first.length);
  for (let i = 0; i < first.length; i++) out[i] = second[first[i]];
  return out;
};

interface Entry {
  /** Turns in the sequence. */
  readonly cost: number;
  /** A macro found directly: its turns. */
  readonly word?: readonly number[];
  /** Or: the entry it was made from by a set-up move, and that move. */
  readonly parent?: number;
  readonly via?: number;
}

export interface ThreeCycleSolver {
  /** How many different loops of three pieces it knows, over all orbits. */
  readonly loops: number;
  /** How many macros were found directly, before set-ups. */
  readonly macros: number;
  /** The longest sequence it uses for one loop, in turns. */
  readonly longestLoop: number;
  /**
   * Turns that put every one-way-round piece in place, for a state held with
   * its reference pieces at home. Pieces of other kinds are not looked at and
   * are left exactly as they are.
   */
  solve(state: PuzzleState): PuzzleMove[];
}

export function createThreeCycleSolver(toolkit: GroupToolkit): ThreeCycleSolver {
  const { puzzle, posePosition, poseAt, homePiece, positionMoveOrbit } = toolkit;
  const poseCount = puzzle.poseCount;

  // Every single layer of every axis, by every amount. A macro may use any of them: one that moves exactly
  // three pieces necessarily puts everything else, the held pieces included, back.
  const turns: PuzzleMove[] = [];
  for (const axis of puzzle.axes) {
    for (let layer = 0; layer < axis.layerCount; layer++) {
      for (let amount = 1; amount < axis.order; amount++) turns.push({ axis: axis.index, from: layer, to: layer, turns: amount });
    }
  }
  const tables = turns.map((turn) => poseTable(puzzle, turn));
  const inverseOf = turns.map((turn) =>
    turns.findIndex((other) => other.axis === turn.axis && other.from === turn.from && other.turns === puzzle.axes[turn.axis].order - turn.turns),
  );
  const sameLayer = (a: number, b: number) => turns[a].axis === turns[b].axis && turns[a].from === turns[b].from;

  // The orbits this solver handles: three or more places, one way round in each.
  const orbits = toolkit.moveOrbits.filter((orbit) => orbit.orientations === 1 && orbit.positions.length >= 3);
  const handled = new Uint8Array(toolkit.moveOrbits.length);
  for (const orbit of orbits) handled[orbit.index] = 1;
  const orbitOfPose = (pose: number) => positionMoveOrbit[posePosition[pose]];

  // --- 1. Macros: commutators that move exactly three pieces.
  const key = (a: number, b: number, c: number) => {
    // A loop a -> b -> c -> a is the same loop started anywhere; start it at its smallest pose.
    const least = Math.min(a, b, c);
    const [x, y, z] = least === a ? [a, b, c] : least === b ? [b, c, a] : [c, a, b];
    return (x * poseCount + y) * poseCount + z;
  };
  const unkey = (k: number): [number, number, number] => [Math.floor(k / (poseCount * poseCount)), Math.floor(k / poseCount) % poseCount, k % poseCount];
  const entries = new Map<number, Entry>();
  const consider = (first: readonly number[], firstTable: Table, second: number) => {
    const undoFirst = first.map((turn) => inverseOf[turn]).reverse();
    let table = compose(firstTable, tables[second]);
    for (const turn of undoFirst) table = compose(table, tables[turn]);
    table = compose(table, tables[inverseOf[second]]);
    let moved = 0;
    let start = -1;
    for (let pose = 0; pose < poseCount; pose++) {
      if (table[pose] === pose) continue;
      if (++moved > 3) return;
      if (start < 0) start = pose;
    }
    if (moved !== 3 || !handled[orbitOfPose(start)]) return;
    const word = [...first, second, ...undoFirst, inverseOf[second]];
    const k = key(start, table[start], table[table[start]]);
    const known = entries.get(k);
    if (!known || known.cost > word.length) entries.set(k, { cost: word.length, word });
  };
  for (let x = 0; x < turns.length; x++) {
    for (let b = 0; b < turns.length; b++) if (!sameLayer(b, x)) consider([x], tables[x], b);
    for (let y = 0; y < turns.length; y++) {
      if (sameLayer(y, x)) continue;
      const xy = compose(tables[x], tables[y]);
      const xyx = compose(xy, tables[inverseOf[x]]);
      for (let b = 0; b < turns.length; b++) {
        consider([x, y], xy, b);
        consider([x, y, inverseOf[x]], xyx, b);
      }
    }
  }
  const macros = entries.size;

  // --- 2. Set-ups: "m, loop, undo m" is the loop of the pieces that m brings there. Shortest first.
  const byCost = new Map<number, number[]>();
  const queue = (cost: number, k: number) => {
    if (!byCost.has(cost)) byCost.set(cost, []);
    byCost.get(cost)!.push(k);
  };
  for (const [k, entry] of entries) queue(entry.cost, k);
  const inverseTables = turns.map((_, turn) => tables[inverseOf[turn]]);
  let longestLoop = 0;
  for (let cost = 1; cost <= 60; cost++) {
    for (const k of byCost.get(cost) ?? []) {
      if (entries.get(k)!.cost !== cost) continue;
      longestLoop = Math.max(longestLoop, cost);
      const [a, b, c] = unkey(k);
      for (let m = 0; m < turns.length; m++) {
        const back = inverseTables[m];
        const next = key(back[a], back[b], back[c]);
        const known = entries.get(next);
        if (!known || known.cost > cost + 2) {
          entries.set(next, { cost: cost + 2, parent: k, via: m });
          queue(cost + 2, next);
        }
      }
    }
  }
  const wordOf = (k: number): number[] => {
    const entry = entries.get(k)!;
    return entry.word ? [...entry.word] : [entry.via!, ...wordOf(entry.parent!), inverseOf[entry.via!]];
  };

  // Every loop of three places of every handled orbit must be there, or the solver could get stuck.
  const loopsOfOrbit = new Map<number, number[]>(orbits.map((orbit) => [orbit.index, []]));
  for (const k of entries.keys()) loopsOfOrbit.get(orbitOfPose(unkey(k)[0]))!.push(k);
  for (const orbit of orbits) {
    const n = orbit.positions.length;
    const found = loopsOfOrbit.get(orbit.index)!.length;
    if (found !== (n * (n - 1) * (n - 2)) / 3) {
      throw new Error(`The three-piece solver found ${found} of the ${(n * (n - 1) * (n - 2)) / 3} loops of an orbit of ${n} pieces of the ${puzzle.name}.`);
    }
  }

  // --- What "in place" means: the look of the piece whose home a place is.
  const alike = lookAlikes(toolkit);
  const lookOfPiece = puzzle.pieces.map((piece) => piece.index);
  alike.groups.forEach((group) => group.forEach((piece) => (lookOfPiece[piece] = group[0])));
  const wantedAt = (pose: number) => lookOfPiece[homePiece[posePosition[pose]]];
  const allDifferent = (orbitIndex: number) => !alike.groups.some((group) => positionMoveOrbit[posePosition[puzzle.pieces[group[0]].homePose]] === orbitIndex);

  // --- A quarter turn that makes an oddly shuffled orbit even: odd on that orbit, even on the other orbits whose
  // pieces all look different, and touching no piece outside the handled orbits.
  const signOn = (table: Table, orbit: (typeof orbits)[number]) => {
    const local = new Map(orbit.positions.map((position, i) => [position, i]));
    return permutationSign(orbit.positions.map((position) => local.get(posePosition[table[poseAt[position][0]]])!));
  };
  const strict = orbits.filter((orbit) => allDifferent(orbit.index));
  const parityFix = new Map<number, number>();
  for (const orbit of strict) {
    const fix = turns.findIndex((turn, m) => {
      if (turn.turns !== 1) return false;
      for (let pose = 0; pose < poseCount; pose++) if (tables[m][pose] !== pose && !handled[orbitOfPose(pose)]) return false;
      return strict.every((other) => signOn(tables[m], other) === (other === orbit ? 1 : 0));
    });
    if (fix < 0) throw new Error(`No single turn changes the parity of one orbit of the ${puzzle.name} alone.`);
    parityFix.set(orbit.index, fix);
  }

  const solve = (given: PuzzleState): PuzzleMove[] => {
    const state = Uint16Array.from({ length: given.length }, (_, piece) => given[piece]);
    const solution: number[] = [];
    /** occupant[pose]: the piece with that pose, for poses of handled orbits. */
    const occupant = new Int32Array(poseCount).fill(-1);
    const refresh = () => {
      occupant.fill(-1);
      for (let piece = 0; piece < state.length; piece++) if (handled[orbitOfPose(state[piece])]) occupant[state[piece]] = piece;
    };
    const apply = (word: readonly number[]) => {
      for (const turn of word) {
        const table = tables[turn];
        for (let piece = 0; piece < state.length; piece++) state[piece] = table[state[piece]];
        solution.push(turn);
      }
      refresh();
    };
    refresh();
    const right = (pose: number, piece: number) => lookOfPiece[piece] === wantedAt(pose);

    // Make every all-different orbit an even shuffle.
    for (const orbit of strict) {
      const local = new Map(orbit.positions.map((position, i) => [position, i]));
      const shuffle = orbit.positions.map((position) => local.get(posePosition[state[homePiece[position]]])!);
      if (permutationSign(shuffle) === 1) apply([parityFix.get(orbit.index)!]);
    }

    for (const orbit of orbits) {
      const loops = loopsOfOrbit.get(orbit.index)!;
      const poses = orbit.positions.map((position) => poseAt[position][0]);
      for (let step = 0; ; step++) {
        if (poses.every((pose) => right(pose, occupant[pose]))) break;
        if (step > 4 * orbit.positions.length) throw new Error(`The three-piece solver is going round in circles on the ${puzzle.name}.`);
        let best = -1;
        let bestBackwards = false;
        let bestScore = -1;
        for (const k of loops) {
          const [a, b, c] = unkey(k);
          const before = +right(a, occupant[a]) + +right(b, occupant[b]) + +right(c, occupant[c]);
          if (before === 3) continue;
          const cost = entries.get(k)!.cost;
          // Forwards the pieces go a -> b -> c -> a; with the sequence undone, a -> c -> b -> a.
          const forwards = +right(b, occupant[a]) + +right(c, occupant[b]) + +right(a, occupant[c]) - before;
          const backwards = +right(c, occupant[a]) + +right(a, occupant[b]) + +right(b, occupant[c]) - before;
          for (const [gain, isBackwards] of [[forwards, false], [backwards, true]] as const) {
            // A loop that puts nothing right is only ever a last resort.
            const score = gain > 0 ? gain / cost : gain === 0 ? 1e-6 / cost : -1;
            if (score > bestScore) {
              bestScore = score;
              best = k;
              bestBackwards = isBackwards;
            }
          }
        }
        if (best < 0) throw new Error(`The three-piece solver is stuck on the ${puzzle.name}.`);
        const word = wordOf(best);
        apply(bestBackwards ? word.map((turn) => inverseOf[turn]).reverse() : word);
      }
    }
    return solution.map((turn) => turns[turn]);
  };

  return { loops: entries.size, macros, longestLoop, solve };
}
