/**
 * The group toolkit: what can a puzzle reach?
 *
 * Everything here is worked out from the puzzle's own moves. Nothing about any
 * particular puzzle is typed in.
 *
 * HOLDING THE PUZZLE STILL. Turning the whole puzzle in space changes nothing
 * that matters, so the toolkit studies the puzzle with its reference pieces
 * held in place (see PuzzleGeometry.reference). The moves it uses are the
 * FRAME MOVES: the single-layer turns that leave every reference piece where
 * it is. Any other turn is a frame move seen with the puzzle held differently.
 *
 * INVARIANTS. Under the frame moves the places of the pieces fall into groups
 * that pieces can travel between, called move-orbits here. For each one, two
 * numbers are recorded for a state:
 *
 *   - sign: whether the pieces of the orbit have been shuffled by an even or
 *     an odd number of swaps;
 *   - twist: how far the pieces of the orbit are turned in their places, added
 *     up, modulo the number of ways one of them can be turned.
 *
 * Doing one state's moves after another's adds these numbers. So the lists of
 * numbers that the moves can produce (the REACHABLE CLASSES) are found by
 * adding up the lists of the frame moves themselves, and no reachable state can
 * have a list outside them.
 *
 * COMPLETENESS. The converse (every state whose list is a reachable class
 * really can be reached) is not assumed. `verifyCompleteness` counts the states
 * allowed by the invariants, counts the states actually reachable by the
 * Schreier-Sims method, and reports whether the two are equal. The first count
 * can only be too large and the second only too small, so if they are equal
 * both are exact, and the invariants then decide reachability exactly.
 *
 * LOOK-ALIKES. Pieces that look the same (the four centre pieces of one colour
 * on a 4x4 face), and turns that cannot be seen (a face centre of a 3x3 turned
 * in place), make different states show the same picture. The toolkit finds
 * them by comparing colours, and uses them in two ways: to count pictures
 * instead of states, and to decide whether a picture can be reached, which is
 * true when some way of telling the look-alikes apart gives a reachable state.
 */
import { buildChain, type StabilizerChain } from './chain';
import { permutationSign, type Permutation } from './permutation';
import type { PuzzleMove } from '../frame';
import { applyMove, picture, poseTable, rotateWhole, solvedState, type Puzzle, type PuzzleState } from '../model';
import { randomBelow, shuffled } from '../random';
import { rotate, sameVec, vecKey } from '../vectors';

/** A set of places that pieces can travel between under the frame moves. */
export interface MoveOrbit {
  readonly index: number;
  /** The orbit of the model these places belong to. */
  readonly orbit: number;
  /** The places, as position numbers. */
  readonly positions: readonly number[];
  /** How many ways a piece here can be turned without leaving its place. */
  readonly orientations: number;
}

/** One of the numbers recorded for a state. */
export interface InvariantComponent {
  readonly moveOrbit: number;
  readonly kind: 'sign' | 'twist';
  /** The number is counted modulo this. */
  readonly modulus: number;
}

export interface GroupToolkit {
  readonly puzzle: Puzzle;
  /** The single-layer, single-step turns that leave every reference piece in its place. */
  readonly frameMoves: readonly PuzzleMove[];
  readonly moveOrbits: readonly MoveOrbit[];
  readonly components: readonly InvariantComponent[];
  /** The lists of invariant numbers the moves can produce, each packed into one number (see `packVector`). */
  readonly reachableClasses: ReadonlySet<number>;
  /** How many positions (places for a piece) the puzzle has. */
  readonly positionCount: number;
  /** `posePosition[pose]`: the position a piece with that pose is in. */
  readonly posePosition: Uint16Array;
  /** `poseTurn[pose]`: how far a piece with that pose is turned in its place, from 0. */
  readonly poseTurn: Uint8Array;
  /** `poseAt[position][turn]`: the pose that is in that position, turned that far. */
  readonly poseAt: readonly Uint16Array[];
  /** `positionMoveOrbit[position]`: the move-orbit that position belongs to. */
  readonly positionMoveOrbit: Uint16Array;
  /** `homePiece[position]`: the piece whose home that position is. */
  readonly homePiece: Uint16Array;
  /** For each orbit of the model, the rotations that leave its reference piece in place. */
  readonly stabilisers: readonly (readonly number[])[];
}

// --- Building ----------------------------------------------------------------

export function buildToolkit(puzzle: Puzzle): GroupToolkit {
  const rotations = puzzle.rotations;
  const size = rotations.size;

  // Positions: the places a piece of each orbit can be. Poses in the same place share a position number.
  const posePosition = new Uint16Array(puzzle.poseCount);
  const positionOrbit: number[] = [];
  puzzle.orbits.forEach((orbit, o) => {
    const seen = new Map<string, number>();
    rotations.elements.forEach((rotation, r) => {
      const key = vecKey(rotate(rotation, orbit.reference));
      let position = seen.get(key);
      if (position === undefined) {
        position = positionOrbit.length;
        positionOrbit.push(o);
        seen.set(key, position);
      }
      posePosition[o * size + r] = position;
    });
  });
  const positionCount = positionOrbit.length;
  const homePiece = new Uint16Array(positionCount).fill(0xffff);
  puzzle.pieces.forEach((piece) => {
    homePiece[posePosition[piece.homePose]] = piece.index;
  });
  if (homePiece.includes(0xffff)) throw new Error('Some position is nobody\'s home.');

  // Turn in place. The rotations that keep an orbit's reference piece in its place are the powers of one of
  // them (they all turn about the line through the piece). A pose's turn is which power takes the home pose
  // of its place to it.
  const stabilisers: number[][] = [];
  const poseTurn = new Uint8Array(puzzle.poseCount);
  const poseAt: Uint16Array[] = Array.from({ length: positionCount }, () => new Uint16Array(0));
  puzzle.orbits.forEach((orbit, o) => {
    const stabiliser = rotations.elements.flatMap((rotation, r) => (sameVec(rotate(rotation, orbit.reference), orbit.reference) ? [r] : []));
    stabilisers.push(stabiliser);
    const generator = stabiliser.find((candidate) => {
      let power = candidate;
      let count = 1;
      while (power !== 0) {
        power = rotations.product[power][candidate];
        count++;
      }
      return count === stabiliser.length;
    });
    if (generator === undefined) throw new Error(`The pieces of orbit ${o} cannot be turned in place by steps of one size; this toolkit does not handle that.`);
    const powers = [0];
    for (let t = 1; t < stabiliser.length; t++) powers.push(rotations.product[powers[t - 1]][generator]);
    for (const piece of orbit.pieces) {
      const home = puzzle.pieces[piece].homePose;
      const position = posePosition[home];
      const here = new Uint16Array(powers.length);
      powers.forEach((power, turn) => {
        // The home pose followed by a turn in place: the turn is done first, about the reference piece.
        const pose = o * size + rotations.product[home % size][power];
        here[turn] = pose;
        poseTurn[pose] = turn;
      });
      poseAt[position] = here;
    }
  });

  // Frame moves: the single-layer turns that leave every reference piece in its place.
  const frameMoves: PuzzleMove[] = [];
  const frameTables: Uint16Array[] = [];
  for (const axis of puzzle.axes) {
    for (let layer = 0; layer < axis.layerCount; layer++) {
      const move: PuzzleMove = { axis: axis.index, from: layer, to: layer, turns: 1 };
      const table = poseTable(puzzle, move);
      const keeps = puzzle.reference.every((piece) => {
        const home = puzzle.pieces[piece].homePose;
        return posePosition[table[home]] === posePosition[home];
      });
      if (keeps) {
        frameMoves.push(move);
        frameTables.push(table);
      }
    }
  }

  // Move-orbits: positions joined whenever a frame move carries a piece from one to the other.
  const parent = Array.from({ length: positionCount }, (_, position) => position);
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]];
      x = parent[x];
    }
    return x;
  };
  for (const table of frameTables) {
    for (let position = 0; position < positionCount; position++) {
      const a = find(position);
      const b = find(posePosition[table[poseAt[position][0]]]);
      if (a !== b) parent[a] = b;
    }
  }
  const members = new Map<number, number[]>();
  for (let position = 0; position < positionCount; position++) {
    const root = find(position);
    if (!members.has(root)) members.set(root, []);
    members.get(root)!.push(position);
  }
  const moveOrbits: MoveOrbit[] = [...members.values()]
    .sort((a, b) => a[0] - b[0])
    .map((positions, index) => ({
      index,
      orbit: positionOrbit[positions[0]],
      positions,
      orientations: stabilisers[positionOrbit[positions[0]]].length,
    }));
  const positionMoveOrbit = new Uint16Array(positionCount);
  moveOrbits.forEach((moveOrbit) => moveOrbit.positions.forEach((position) => (positionMoveOrbit[position] = moveOrbit.index)));

  const components: InvariantComponent[] = [];
  for (const moveOrbit of moveOrbits) {
    if (moveOrbit.positions.length >= 2) components.push({ moveOrbit: moveOrbit.index, kind: 'sign', modulus: 2 });
    if (moveOrbit.orientations >= 2) components.push({ moveOrbit: moveOrbit.index, kind: 'twist', modulus: moveOrbit.orientations });
  }
  const classCount = components.reduce((count, component) => count * component.modulus, 1);
  if (classCount > Number.MAX_SAFE_INTEGER) throw new Error('Too many invariant classes to pack into one number.');

  const partial = { puzzle, frameMoves, moveOrbits, components, positionCount, posePosition, poseTurn, poseAt, positionMoveOrbit, homePiece, stabilisers };
  // The classes the moves can reach: start from "nothing done" and keep adding the frame moves' own lists.
  const solved = solvedState(puzzle);
  const generators = frameMoves.map((move) => {
    const vector = vectorIn(partial, applyMove(puzzle, solved, move));
    if (!vector) throw new Error('A frame move does not keep the pieces in their move-orbits.');
    return vector;
  });
  const reachableClasses = spanOf(partial.components, generators);
  return { ...partial, reachableClasses };
}

type Tables = Omit<GroupToolkit, 'reachableClasses'>;

// --- Invariant lists ---------------------------------------------------------

/** Pack a list of invariant numbers into one number (and `unpackVector` back). */
export function packVector(components: readonly InvariantComponent[], vector: readonly number[]): number {
  return vector.reduce((code, value, i) => code * components[i].modulus + value, 0);
}

export function unpackVector(components: readonly InvariantComponent[], code: number): number[] {
  const vector = new Array<number>(components.length);
  for (let i = components.length - 1; i >= 0; i--) {
    vector[i] = code % components[i].modulus;
    code = Math.floor(code / components[i].modulus);
  }
  return vector;
}

/**
 * Every list that can be made by adding up the given ones any number of times, packed.
 *
 * The lists are taken in one at a time. A list that can already be made adds nothing. Otherwise it adds
 * whole copies of everything made so far: shifted by the list once, twice, and so on, until a multiple of the
 * list is itself something already made. So the work is in proportion to the size of the answer.
 */
function spanOf(components: readonly InvariantComponent[], vectors: readonly (readonly number[])[]): Set<number> {
  const width = components.length;
  const moduli = components.map((component) => component.modulus);
  const seen = new Set<number>([0]);
  let made: number[][] = [moduli.map(() => 0)];
  const pack = (vector: readonly number[]) => {
    let code = 0;
    for (let i = 0; i < width; i++) code = code * moduli[i] + vector[i];
    return code;
  };
  for (const vector of vectors) {
    if (seen.has(pack(vector))) continue;
    const before = made;
    let multiple = [...vector];
    while (!seen.has(pack(multiple))) {
      const shifted = before.map((from) => from.map((value, i) => (value + multiple[i]) % moduli[i]));
      for (const list of shifted) seen.add(pack(list));
      made = made.concat(shifted);
      multiple = multiple.map((value, i) => (value + vector[i]) % moduli[i]);
    }
  }
  return seen;
}

/**
 * The invariant numbers of a state held in the frame, or null if the state is
 * not the puzzle put together in the frame at all: two pieces in one place, or
 * a piece outside the places its own move-orbit can reach.
 */
function vectorIn(tables: Tables, state: PuzzleState): number[] | null {
  const { puzzle, posePosition, poseTurn, positionMoveOrbit, positionCount } = tables;
  const size = puzzle.rotations.size;
  if (state.length !== puzzle.pieces.length) return null;
  // goesTo[position]: where the piece whose home is that position is now.
  const goesTo = new Int32Array(positionCount).fill(-1);
  const taken = new Uint8Array(positionCount);
  const twist = new Int32Array(tables.moveOrbits.length);
  for (const piece of puzzle.pieces) {
    const pose = state[piece.index];
    if (!Number.isInteger(pose) || Math.floor(pose / size) !== piece.orbit) return null;
    const home = posePosition[piece.homePose];
    const now = posePosition[pose];
    if (taken[now] || positionMoveOrbit[now] !== positionMoveOrbit[home]) return null;
    taken[now] = 1;
    goesTo[home] = now;
    twist[positionMoveOrbit[home]] += poseTurn[pose];
  }
  return tables.components.map((component) => {
    const moveOrbit = tables.moveOrbits[component.moveOrbit];
    if (component.kind === 'twist') return twist[moveOrbit.index] % component.modulus;
    // The shuffle of this orbit's places, renumbered from 0.
    const local = new Map(moveOrbit.positions.map((position, i) => [position, i]));
    return permutationSign(moveOrbit.positions.map((position) => local.get(goesTo[position])!));
  });
}

/** The invariant numbers of a state held in the frame (see `vectorIn`). */
export function invariantVector(toolkit: GroupToolkit, state: PuzzleState): number[] | null {
  return vectorIn(toolkit, state);
}

// --- Reachability ------------------------------------------------------------

/** The ways of turning the whole puzzle that put every reference piece back in its own place. */
function framings(toolkit: GroupToolkit, state: PuzzleState): PuzzleState[] {
  const { puzzle, posePosition } = toolkit;
  const inFrame = (candidate: PuzzleState) =>
    puzzle.reference.every((piece) => posePosition[candidate[piece]] === posePosition[puzzle.pieces[piece].homePose]);
  const out: PuzzleState[] = [];
  for (let r = 0; r < puzzle.rotations.size; r++) {
    const turned = r === 0 ? state : rotateWhole(puzzle, state, r);
    if (inFrame(turned)) out.push(turned);
  }
  return out;
}

function validPoses(puzzle: Puzzle, state: PuzzleState): boolean {
  if (state.length !== puzzle.pieces.length) return false;
  const size = puzzle.rotations.size;
  return puzzle.pieces.every((piece) => Number.isInteger(state[piece.index]) && Math.floor(state[piece.index] / size) === piece.orbit);
}

/**
 * Can this exact state be reached by turning layers? "Exact" means piece for
 * piece: look-alike pieces count as different. How the puzzle is held does not
 * matter. A state that is not the puzzle put together at all is not reachable.
 */
export function isReachable(toolkit: GroupToolkit, state: PuzzleState): boolean {
  if (!validPoses(toolkit.puzzle, state)) return false;
  return framings(toolkit, state).some((held) => {
    const vector = vectorIn(toolkit, held);
    return vector !== null && toolkit.reachableClasses.has(packVector(toolkit.components, vector));
  });
}

// --- Look-alikes -------------------------------------------------------------

export interface LookAlikes {
  /** Groups of pieces that look the same, for every group of two or more. */
  readonly groups: readonly (readonly number[])[];
  /** For each piece, how many of its turns in place cannot be seen (1 if every turn shows). */
  readonly hiddenTurns: readonly number[];
  /** How many ways the puzzle can be taken apart and put back in the frame so that it still looks solved. */
  readonly rearrangements: bigint;
  /** The invariant lists those rearrangements produce, packed. */
  readonly classes: ReadonlySet<number>;
}

const lookAlikeCache = new WeakMap<GroupToolkit, LookAlikes>();

/** The poses in which `piece`, put in `position`, shows there exactly what the solved puzzle shows. */
function posesThatLookRight(toolkit: GroupToolkit, solvedPicture: readonly string[], piece: number, position: number): number[] {
  const { puzzle } = toolkit;
  const size = puzzle.rotations.size;
  const { stickers } = puzzle.pieces[piece];
  const places = puzzle.stickerPlaces[piece];
  return Array.from(toolkit.poseAt[position]).filter((pose) => {
    const start = (pose % size) * stickers.length;
    return stickers.every((sticker, s) => solvedPicture[places[start + s]] === sticker.colour);
  });
}

/** Which pieces look alike, and which turns cannot be seen, found by comparing colours on the solved puzzle. */
export function lookAlikes(toolkit: GroupToolkit): LookAlikes {
  const cached = lookAlikeCache.get(toolkit);
  if (cached) return cached;
  const { puzzle, components, posePosition } = toolkit;
  const solved = solvedState(puzzle);
  const solvedPicture = picture(puzzle, solved);
  const homeOf = (piece: number) => posePosition[puzzle.pieces[piece].homePose];
  const put = (changes: readonly (readonly [number, number])[]): PuzzleState => {
    const moved = new Map(changes);
    return Uint16Array.from({ length: solved.length }, (_, piece) => moved.get(piece) ?? solved[piece]);
  };
  const vectorOf = (changes: readonly (readonly [number, number])[]) => {
    const vector = vectorIn(toolkit, put(changes));
    if (!vector) throw new Error('A look-alike rearrangement is not a state of the puzzle.');
    return vector;
  };

  const groups: number[][] = [];
  const hiddenTurns = puzzle.pieces.map(() => 1);
  const vectors: number[][] = [];
  let rearrangements = 1n;
  for (const moveOrbit of toolkit.moveOrbits) {
    const pieces = moveOrbit.positions.map((position) => toolkit.homePiece[position]);
    // Turns in place that cannot be seen.
    for (const piece of pieces) {
      const hidden = posesThatLookRight(toolkit, solvedPicture, piece, homeOf(piece));
      hiddenTurns[piece] = hidden.length;
      rearrangements *= BigInt(hidden.length);
      for (const pose of hidden) if (pose !== solved[piece]) vectors.push(vectorOf([[piece, pose]]));
    }
    // Pieces that can stand in for each other: the second, put in the first's place, shows what the first shows.
    const classes: number[][] = [];
    for (const piece of pieces) {
      const home = classes.find((group) => posesThatLookRight(toolkit, solvedPicture, piece, homeOf(group[0])).length > 0);
      if (home) home.push(piece);
      else classes.push([piece]);
    }
    for (const group of classes) {
      if (group.length < 2) continue;
      groups.push(group);
      for (let count = 2n; count <= BigInt(group.length); count++) rearrangements *= count;
      // Swapping neighbours in the list is enough to make every shuffle of the group.
      for (let i = 0; i + 1 < group.length; i++) {
        const [a, b] = [group[i], group[i + 1]];
        vectors.push(
          vectorOf([
            [a, posesThatLookRight(toolkit, solvedPicture, a, homeOf(b))[0]],
            [b, posesThatLookRight(toolkit, solvedPicture, b, homeOf(a))[0]],
          ]),
        );
      }
    }
  }
  const result: LookAlikes = { groups, hiddenTurns, rearrangements, classes: spanOf(components, vectors) };
  lookAlikeCache.set(toolkit, result);
  return result;
}

/**
 * The puzzle put together so that it shows a picture, or null if no way of
 * putting its pieces together shows it (a sticker recoloured, a piece that does
 * not exist). `colours` lists the colour at every sticker place, in the
 * puzzle's sticker order.
 *
 * Where several pieces look alike, or a piece can be turned unseen, one of the
 * possible states is returned. They all show the same picture, and questions
 * about the picture (is it reachable, is it solved, what does it look like
 * after these moves) have the same answer for every one of them.
 */
export function stateFromPicture(toolkit: GroupToolkit, colours: readonly string[]): PuzzleState | null {
  const { puzzle } = toolkit;
  if (colours.length !== puzzle.sites.length) return null;
  const size = puzzle.rotations.size;
  // For each place, any unused piece that can show those colours there. Pieces that could both go in a place
  // are look-alikes, so which one is taken changes nothing that can be seen.
  const state = new Uint16Array(puzzle.pieces.length);
  const used = new Uint8Array(puzzle.pieces.length);
  for (let position = 0; position < toolkit.positionCount; position++) {
    const orbit = puzzle.pieces[toolkit.homePiece[position]].orbit;
    let placed = false;
    for (const piece of puzzle.orbits[orbit].pieces) {
      if (used[piece]) continue;
      const { stickers } = puzzle.pieces[piece];
      const places = puzzle.stickerPlaces[piece];
      const pose = Array.from(toolkit.poseAt[position]).find((candidate) => {
        const start = (candidate % size) * stickers.length;
        return stickers.every((sticker, s) => colours[places[start + s]] === sticker.colour);
      });
      if (pose === undefined) continue;
      state[piece] = pose;
      used[piece] = 1;
      placed = true;
      break;
    }
    if (!placed) return null;
  }
  return state;
}

/**
 * Can this picture be reached by turning layers? `colours` lists the colour at
 * every sticker place, in the puzzle's sticker order. Pieces that look alike
 * may stand in for each other, turns that cannot be seen do not matter, and
 * neither does how the puzzle is held.
 */
export function isPictureReachable(toolkit: GroupToolkit, colours: readonly string[]): boolean {
  const state = stateFromPicture(toolkit, colours);
  if (!state) return false;
  const test = pictureListTest(toolkit);
  return framings(toolkit, state).some((held) => {
    const vector = vectorIn(toolkit, held);
    return vector !== null && test(vector);
  });
}

/**
 * A test for a list of invariant numbers: can a state with these numbers be
 * turned into one that turning reaches, by shuffling look-alike pieces and
 * turning pieces unseen? That is, is the list a reachable one plus one that a
 * look-alike rearrangement makes.
 */
function pictureListTest(toolkit: GroupToolkit): (vector: readonly number[]) => boolean {
  const alike = lookAlikes(toolkit);
  const { components, reachableClasses } = toolkit;
  // Go through the shorter of the two lists of lists, and look the difference up in the longer.
  const [small, large] = alike.classes.size <= reachableClasses.size ? [alike.classes, reachableClasses] : [reachableClasses, alike.classes];
  const others = [...small].map((code) => unpackVector(components, code));
  return (vector) => {
    for (const other of others) {
      const difference = vector.map((value, i) => (value - other[i] + components[i].modulus) % components[i].modulus);
      if (large.has(packVector(components, difference))) return true;
    }
    return false;
  };
}

/** One of the rules turning obeys, which a position breaks. */
export type BrokenInvariant =
  /**
   * The pieces that are held still are not arranged as on the solved puzzle,
   * however the puzzle is held. (On a cube with an odd number of layers these
   * are the six face centres, which turning never moves against each other.)
   */
  | { readonly kind: 'frame'; readonly pieces: number; readonly stickers: number }
  /**
   * One of the invariant numbers: the total twist of the pieces of a
   * move-orbit ("twist"), or whether their places have been shuffled by an odd
   * number of exchanges ("sign"). `value` is what the position has; turning
   * only gives `wanted`.
   */
  | {
      readonly kind: 'sign' | 'twist';
      readonly moveOrbit: number;
      readonly modulus: number;
      /** How many pieces the move-orbit has, and how many stickers each of them carries. */
      readonly pieces: number;
      readonly stickers: number;
      readonly value: number;
      readonly wanted: number;
    };

/**
 * Why a picture cannot be reached by turning layers: the rules it breaks.
 *
 *   null   the picture is not the puzzle put together from its real pieces
 *   []     nothing is broken: the picture can be reached
 *   [...]  the invariant numbers that are off
 *
 * The answer is the smallest set of numbers that would have to be different
 * for the picture to be reachable. Where two numbers are tied together (on a
 * 3x3, the corners and the edges are shuffled by an odd number of exchanges
 * together or not at all) and one of them is off, changing either would do, and
 * both are named: it is the tie that is broken. If no change of one or two
 * numbers is enough, every number that differs from the solved puzzle's is named.
 */
export function brokenInvariants(toolkit: GroupToolkit, colours: readonly string[]): BrokenInvariant[] | null {
  const state = stateFromPicture(toolkit, colours);
  if (!state) return null;
  const { puzzle, components, moveOrbits, homePiece } = toolkit;
  const vectors = framings(toolkit, state)
    .map((held) => vectorIn(toolkit, held))
    .filter((vector): vector is number[] => vector !== null);
  if (vectors.length === 0) {
    const reference = puzzle.reference.map((piece) => puzzle.pieces[piece]);
    return [{ kind: 'frame', pieces: reference.length, stickers: reference[0]?.stickers.length ?? 0 }];
  }
  const test = pictureListTest(toolkit);
  if (vectors.some(test)) return [];

  // A number is described for all the pieces of its kind. Where one piece of a kind is held still (a corner
  // of an even cube), the frame keeps its number apart from the others'; the rule is about them all together,
  // so the pieces are counted together and the rule is named after the first of the parts.
  const describe = (vector: readonly number[], component: number, wanted: number): BrokenInvariant => {
    const { kind, modulus, moveOrbit } = components[component];
    const { orbit, positions } = moveOrbits[moveOrbit];
    const family = components.filter((other) => other.kind === kind && other.modulus === modulus && moveOrbits[other.moveOrbit].orbit === orbit);
    const pieces = family.reduce((count, other) => count + moveOrbits[other.moveOrbit].positions.length, 0);
    const first = Math.min(...family.map((other) => other.moveOrbit));
    return { kind, moveOrbit: first, modulus, pieces, stickers: puzzle.pieces[homePiece[positions[0]]].stickers.length, value: vector[component], wanted };
  };
  /** Every way of changing `count` of the numbers of a list that makes it pass, as [component, new value] pairs. */
  const repairs = (vector: readonly number[], count: number): [number, number][][] => {
    const found: [number, number][][] = [];
    const visit = (from: number, changed: [number, number][], current: number[]) => {
      if (changed.length === count) {
        if (test(current)) found.push(changed);
        return;
      }
      for (let i = from; i < components.length; i++) {
        for (let value = 0; value < components[i].modulus; value++) {
          if (value === vector[i]) continue;
          const next = [...current];
          next[i] = value;
          visit(i + 1, [...changed, [i, value]], next);
        }
      }
    };
    visit(0, [], [...vector]);
    return found;
  };

  for (const count of [1, 2]) {
    const broken = new Map<number, BrokenInvariant>();
    for (const vector of vectors) {
      for (const repair of repairs(vector, count)) {
        for (const [component, wanted] of repair) if (!broken.has(component)) broken.set(component, describe(vector, component, wanted));
      }
    }
    if (broken.size > 0) {
      // The same rule may have been found through two of its parts: say it once.
      const said = new Map<string, BrokenInvariant>();
      for (const [, invariant] of [...broken].sort((a, b) => a[0] - b[0])) {
        const key = invariant.kind === 'frame' ? 'frame' : `${invariant.kind} ${invariant.modulus} ${invariant.moveOrbit}`;
        if (!said.has(key)) said.set(key, invariant);
      }
      return [...said.values()];
    }
  }
  // More than two numbers are off: name every one that is not as on the solved puzzle.
  const vector = vectors[0];
  return vector.flatMap((value, component) => (value === 0 ? [] : [describe(vector, component, 0)]));
}

// --- Counting ----------------------------------------------------------------

const factorial = (n: number) => {
  let product = 1n;
  for (let i = 2n; i <= BigInt(n); i++) product *= i;
  return product;
};

export interface StateCounts {
  /** Whole-puzzle rotations: each state below can be held this many ways. */
  readonly rotations: number;
  /** All invariant lists there are, and how many of them the moves can reach. */
  readonly classes: bigint;
  readonly reachableClasses: number;
  /**
   * States with the reference pieces held, counting every piece and every turn
   * as different, as allowed by the invariants. This is exact when the
   * invariants are complete (see `verifyCompleteness`).
   */
  readonly identicalStates: bigint;
  /** Ways of taking the puzzle apart and putting it back that still look solved, and how many of them are reachable. */
  readonly lookAlikeRearrangements: bigint;
  readonly reachableLookAlikeRearrangements: bigint;
  /** What can actually be seen: reachable pictures, with the reference pieces held. */
  readonly pictures: bigint;
}

export function stateCounts(toolkit: GroupToolkit): StateCounts {
  // Every way of putting the pieces of a move-orbit back in its places: n! orders times k turns each. Half
  // of the orders have each sign, and one in k of the turnings has each twist total, so the arrangements
  // with one particular sign and twist number n!/2 * k^(n-1).
  const perClass = toolkit.moveOrbits.reduce((count, moveOrbit) => {
    const n = moveOrbit.positions.length;
    const k = BigInt(moveOrbit.orientations);
    return n >= 2 ? count * (factorial(n) / 2n) * k ** BigInt(n - 1) : count;
  }, 1n);
  const classes = toolkit.components.reduce((count, component) => count * BigInt(component.modulus), 1n);
  const identicalStates = perClass * BigInt(toolkit.reachableClasses.size);

  const alike = lookAlikes(toolkit);
  let shared = 0;
  for (const code of alike.classes) if (toolkit.reachableClasses.has(code)) shared++;
  // The look-alike rearrangements are spread evenly over the classes they produce.
  const reachableLookAlikeRearrangements = (alike.rearrangements * BigInt(shared)) / BigInt(alike.classes.size);
  if ((alike.rearrangements * BigInt(shared)) % BigInt(alike.classes.size) !== 0n || identicalStates % reachableLookAlikeRearrangements !== 0n) {
    throw new Error('The look-alike count does not divide evenly; the toolkit\'s assumptions do not hold for this puzzle.');
  }
  return {
    rotations: toolkit.puzzle.rotations.size,
    classes,
    reachableClasses: toolkit.reachableClasses.size,
    identicalStates,
    lookAlikeRearrangements: alike.rearrangements,
    reachableLookAlikeRearrangements,
    pictures: identicalStates / reachableLookAlikeRearrangements,
  };
}

// --- The exact group, for checking -------------------------------------------

/**
 * A state as a shuffle of all the poses, the form the Schreier-Sims chain
 * works on, or null if the state is not the puzzle put together.
 */
export function statePermutation(toolkit: GroupToolkit, state: PuzzleState): Permutation | null {
  const { puzzle, stabilisers } = toolkit;
  if (!validPoses(puzzle, state)) return null;
  const size = puzzle.rotations.size;
  const product = puzzle.rotations.product;
  const image = new Uint16Array(puzzle.poseCount).fill(0xffff);
  const hit = new Uint8Array(puzzle.poseCount);
  for (const piece of puzzle.pieces) {
    const base = piece.orbit * size;
    const from = piece.homePose - base;
    const to = state[piece.index] - base;
    // The piece's other poses in its home place go where the same turn in place takes its new pose.
    for (const turn of stabilisers[piece.orbit]) {
      const target = base + product[to][turn];
      if (hit[target]) return null;
      hit[target] = 1;
      image[base + product[from][turn]] = target;
    }
  }
  return image.includes(0xffff) ? null : image;
}

/** The Schreier-Sims chain of the frame moves. Slow for big puzzles: for tests and scripts only. */
export function frameChain(toolkit: GroupToolkit): StabilizerChain {
  return buildChain(toolkit.frameMoves.map((move) => poseTable(toolkit.puzzle, move)), toolkit.puzzle.poseCount);
}

export interface Completeness {
  /** States allowed by the invariants: never fewer than can really be reached. */
  readonly allowedByInvariants: bigint;
  /** States found by the Schreier-Sims method: never more than can really be reached. */
  readonly foundByChain: bigint;
  /** True if the two agree, in which case both are exact and the invariants decide reachability exactly. */
  readonly complete: boolean;
}

/** Check the invariants against the exact size of the group. Slow for big puzzles. */
export function verifyCompleteness(toolkit: GroupToolkit, chain: StabilizerChain = frameChain(toolkit)): Completeness {
  const allowedByInvariants = stateCounts(toolkit).identicalStates;
  const foundByChain = chain.order();
  return { allowedByInvariants, foundByChain, complete: allowedByInvariants === foundByChain };
}

// --- Random states -----------------------------------------------------------

/**
 * A random reachable state with the reference pieces held, every one equally
 * likely (given complete invariants). The same `random` gives the same state.
 *
 * How: put the pieces of every move-orbit back in a random order, each turned
 * at random, which is every assembly equally often. Pick one of the reachable
 * classes at random. Then repair each invariant number that is off: a wrong
 * sign by exchanging two pieces, a wrong twist by turning one piece. Each
 * repair pairs the assemblies of one class with those of another one for one,
 * so the result is equally likely to be any state of the chosen class.
 */
export function randomState(toolkit: GroupToolkit, random: () => number): PuzzleState {
  const { puzzle, components, moveOrbits, homePiece, poseAt, posePosition, poseTurn } = toolkit;
  const state = new Uint16Array(puzzle.pieces.length);
  for (const moveOrbit of moveOrbits) {
    const targets = shuffled(moveOrbit.positions, random);
    moveOrbit.positions.forEach((position, i) => {
      state[homePiece[position]] = poseAt[targets[i]][randomBelow(random, moveOrbit.orientations)];
    });
  }
  const classes = [...toolkit.reachableClasses];
  const wanted = unpackVector(components, classes[randomBelow(random, classes.length)]);
  const have = vectorIn(toolkit, state)!;
  components.forEach((component, i) => {
    if (have[i] === wanted[i]) return;
    const moveOrbit = moveOrbits[component.moveOrbit];
    const first = homePiece[moveOrbit.positions[0]];
    if (component.kind === 'sign') {
      const second = homePiece[moveOrbit.positions[1]];
      [state[first], state[second]] = [state[second], state[first]];
    } else {
      const more = (wanted[i] - have[i] + component.modulus) % component.modulus;
      state[first] = poseAt[posePosition[state[first]]][(poseTurn[state[first]] + more) % component.modulus];
    }
  });
  return state;
}
