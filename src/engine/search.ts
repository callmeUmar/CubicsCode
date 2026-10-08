/**
 * A small exhaustive search for the shortest move sequence that reaches a goal,
 * with an optional mask. It is used to find reference solutions for partial
 * goals and to prove that short reference solutions cannot be beaten.
 *
 * The method is iterative deepening (IDA*): try every sequence of 0 moves, then
 * 1, then 2, and so on, so the first solution found is a shortest one. Two
 * things keep it fast:
 *
 *  - Redundant sequences are skipped: the same face twice in a row ("R R'"),
 *    and the second ordering of two opposite faces ("D U" when "U D" is tried).
 *  - A lower bound cuts off branches that cannot finish in time. A sticker that
 *    is wrong can only be fixed by turning a face whose layer contains it, so a
 *    solution needs at least as many moves as it takes faces to "cover" every
 *    wrong sticker.
 *
 * The cost grows about 13x per extra move, so this is meant for short
 * solutions and callers must pass a depth cap. Measured on a mostly masked
 * goal far from the start: a cap of 6 takes about 0.3 s and a cap of 7 about
 * 4 s. Goals where every sticker counts are pruned much harder and run faster.
 */
import { FACES, STICKER_COUNT, type CubeState, type Face, type Mask, type Move, type Turns } from './types';
import { STICKERS, inLayer } from './layout';
import { MOVE_TABLES } from './moves';

/** For each sticker, the set of faces (as bits, in FACES order) whose turn moves it. */
const LAYERS_OF_STICKER: readonly number[] = STICKERS.map((s) =>
  FACES.reduce((bits, face, i) => (inLayer(s.cubie, face) ? bits | (1 << i) : bits), 0),
);

const countBits = (n: number) => n.toString(2).replace(/0/g, '').length;

const ALL_FACES = 0b111111;

/**
 * Every non-empty set of faces, smallest first. `missLow`/`missHigh` are bit
 * sets over the 64 possible "layers of a sticker" values, marking the values
 * this set of faces does not touch (so it fails to cover a wrong sticker there).
 */
const FACE_SETS = Array.from({ length: ALL_FACES }, (_, i) => {
  const bits = i + 1;
  let missLow = 0;
  let missHigh = 0;
  for (let layers = 0; layers < 64; layers++) {
    if ((layers & bits) !== 0) continue;
    if (layers < 32) missLow |= 1 << layers;
    else missHigh |= 1 << (layers - 32);
  }
  return { bits, size: countBits(bits), missLow, missHigh };
}).sort((x, y) => x.size - y.size);

/** Faces are opposite when their indices differ by 3 (U/D, R/L, F/B). */
const isOpposite = (a: number, b: number) => Math.abs(a - b) === 3;

/**
 * The rule that skips redundant sequences. `face` and `previous` are positions
 * in FACES; pass -1 as `previous` for the first turn of a sequence.
 *
 * A turn is redundant after a turn of the same face (the two merge into one),
 * and after a turn of the opposite face when it would come second in the
 * "wrong" order: opposite faces do not affect each other, so "D U" does the
 * same as "U D" and only one of the two needs to be tried.
 *
 * Skipping these loses no cube states; a test checks that directly.
 */
export function isRedundantTurn(face: number, previous: number): boolean {
  return face === previous || (isOpposite(face, previous) && face < previous);
}

/**
 * The shortest sequence of at most `maxDepth` moves that takes `start` to a
 * state matching `goal` on every sticker the mask counts, or `null` if there is
 * none that short. An empty array means `start` already matches.
 *
 * With `allowedFaces`, only turns of those faces are tried, so the result is the
 * shortest solution under that restriction.
 */
export function findShortestSolution(
  start: CubeState,
  goal: CubeState,
  mask: Mask | undefined,
  maxDepth: number,
  allowedFaces?: readonly Face[],
): Move[] | null {
  const usable = allowedFaces
    ? FACES.reduce((bits, face, i) => (allowedFaces.includes(face) ? bits | (1 << i) : bits), 0)
    : ALL_FACES;
  const colorIndex = (state: CubeState) => Uint8Array.from(state, (c) => FACES.indexOf(c));
  const target = colorIndex(goal);
  const counted: number[] = [];
  for (let i = 0; i < STICKER_COUNT; i++) if (mask === undefined || mask[i]) counted.push(i);

  // One scratch state per depth, so the search allocates nothing as it runs.
  const states = Array.from({ length: maxDepth + 1 }, () => new Uint8Array(STICKER_COUNT));
  states[0].set(colorIndex(start));
  const path: Move[] = [];

  const search = (depth: number, remaining: number, lastFace: number): boolean => {
    const state = states[depth];

    // Which layer combinations hold a wrong sticker, as a bit set over the 64
    // possible values, plus the faces whose layer holds every wrong sticker.
    let wrongLow = 0;
    let wrongHigh = 0;
    let facesTouchingAll = ALL_FACES;
    for (let k = 0; k < counted.length; k++) {
      const i = counted[k];
      if (state[i] === target[i]) continue;
      const layers = LAYERS_OF_STICKER[i];
      if (layers < 32) wrongLow |= 1 << layers;
      else wrongHigh |= 1 << (layers - 32);
      facesTouchingAll &= layers;
    }
    const matches = wrongLow === 0 && wrongHigh === 0;
    // Shorter solutions were already ruled out by the earlier, shallower passes.
    if (matches || remaining === 0) return matches && remaining === 0;

    // Lower bound: the smallest set of faces that covers every wrong sticker.
    for (const set of FACE_SETS) {
      if (set.size > remaining) return false;
      if ((wrongLow & set.missLow) === 0 && (wrongHigh & set.missHigh) === 0) break;
    }

    // The very last move has to be on a face that holds every wrong sticker.
    const candidates = remaining === 1 ? facesTouchingAll & usable : usable;
    const next = states[depth + 1];
    for (let face = 0; face < FACES.length; face++) {
      if ((candidates & (1 << face)) === 0) continue;
      if (isRedundantTurn(face, lastFace)) continue;
      for (let turns = 1; turns <= 3; turns++) {
        const table = MOVE_TABLES[FACES[face]][turns as Turns];
        for (let i = 0; i < STICKER_COUNT; i++) next[i] = state[table[i]];
        path[depth] = { face: FACES[face], turns: turns as Turns };
        if (search(depth + 1, remaining - 1, face)) return true;
      }
    }
    return false;
  };

  for (let depth = 0; depth <= maxDepth; depth++) {
    path.length = 0;
    if (search(0, depth, -1)) return path.slice(0, depth);
  }
  return null;
}
