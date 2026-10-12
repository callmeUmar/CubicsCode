/**
 * How the starter problems of the 2x2, 4x4, 5x5, 6x6 and 7x7 tracks (numbers 61
 * to 83) were made. Dev-only: `npm run starter-problems` prints what these
 * recipes give and checks the problem files against them, and a test does the
 * same.
 *
 * Nothing in these problems was typed in as a fact. A recipe starts from one
 * of four things, and everything else follows from it:
 *
 *   - a few moves chosen by hand, which define a warm-up (its reference is
 *     those moves taken back);
 *   - a seed, for a random sequence or a random state. Where a seed had to be
 *     chosen, the rule is "the first seed, counting from the problem's number,
 *     that gives what is wanted";
 *   - a picture built from the solved puzzle by giving named stickers other
 *     colours (a position to judge possible or impossible);
 *   - a sequence to repeat (its answer is worked out wherever it is needed).
 *
 * What a problem then claims (fewest moves, possible or not, the rule a
 * position breaks) is proven by `npm run validate`, not here.
 */
import type { PuzzleMove } from '../src/core/frame';
import { isReachable, lookAlikes, randomState, stateFromPicture } from '../src/core/group/toolkit';
import { countMoves } from '../src/core/metric';
import { applyMoves, invertMoves, picture, solvedState, type PuzzleState } from '../src/core/model';
import { randomBelow, seededRandom } from '../src/core/random';
import { blockMoves } from '../src/core/solvers/search';
import { cubeStickerIndex, type CubeFace } from '../src/core/shapes/cube';
import { exchanged, turnedInPlace } from '../src/core/testing/assemblies';
import { needsAtLeast, outerBlockMoves, randomMoves } from '../src/mix/puzzleMix';
import { cubeKit, type PuzzleKit } from '../src/puzzles/cubeKit';
import { nodeSolverFor } from '../src/solvers/node';

// --- Helpers -----------------------------------------------------------------

const kitOf = (size: number): PuzzleKit => cubeKit(size);
const idOf = (size: number) => `${size}x${size}`;

/** A state as the sticker string a problem stores: the six faces, with a space between them. */
export function stickers(size: number, colours: readonly string[]): string {
  const perFace = size * size;
  return Array.from({ length: 6 }, (_, face) => colours.slice(face * perFace, (face + 1) * perFace).join('')).join(' ');
}

const stickersOfState = (size: number, state: PuzzleState) => stickers(size, picture(kitOf(size).puzzle, state));

/** `length` block moves drawn with a seed, no two neighbours about the same axis. */
function seededTurns(size: number, length: number, seed: number): PuzzleMove[] {
  const pool = blockMoves(kitOf(size).puzzle);
  const random = seededRandom(seed);
  const moves: PuzzleMove[] = [];
  while (moves.length < length) {
    const move = pool[randomBelow(random, pool.length)];
    if (moves.length > 0 && moves[moves.length - 1].axis === move.axis) continue;
    moves.push(move);
  }
  return moves;
}

/** How far the seeds are tried before a recipe gives up. Every recipe here finds its seed within a few. */
const SEED_TRIES = 200;

// --- What a recipe gives -------------------------------------------------------

export interface MatchBuild {
  readonly kind: 'match';
  readonly start: { readonly kind: 'scramble'; readonly moves: string } | { readonly kind: 'state'; readonly stickers: string };
  readonly referenceSolution: string;
  readonly bestKnownMoves: number;
  /** The seed the start was made with, where it was made with one. */
  readonly seed?: number;
}

export interface PossibleBuild {
  readonly kind: 'possible';
  readonly position: string;
  /** For a position that can be reached: moves that solve it. */
  readonly referenceSolution?: string;
}

export interface CycleBuild {
  readonly kind: 'cycle';
  readonly sequence: string;
}

export type StarterBuild = MatchBuild | PossibleBuild | CycleBuild;

// --- Match problems --------------------------------------------------------------

/** A warm-up: a few moves chosen by hand. The reference is those moves taken back, last one first. */
function byHand(size: number, moves: string): MatchBuild {
  const { puzzle, notation } = kitOf(size);
  const scramble = notation.parse(moves);
  const back = invertMoves(puzzle, scramble);
  return { kind: 'match', start: { kind: 'scramble', moves: notation.format(scramble) }, referenceSolution: notation.format(back), bestKnownMoves: countMoves(puzzle, back) };
}

/**
 * A short scramble that is not shown: `length` seeded moves, kept only if no
 * shorter sequence solves what they make. The start is stored as stickers, and
 * the reference is the moves taken back. (On the 2x2 the exact solver's answer
 * is used instead, which has the same length by the choice of seed.)
 */
async function shortScramble(size: number, length: number, firstSeed: number): Promise<MatchBuild> {
  const { puzzle, notation } = kitOf(size);
  for (let seed = firstSeed; seed < firstSeed + SEED_TRIES; seed++) {
    const scramble = seededTurns(size, length, seed);
    const start = applyMoves(puzzle, solvedState(puzzle), scramble);
    if (!needsAtLeast(puzzle, start, length)) continue;
    const solver = nodeSolverFor(idOf(size));
    const back = solver.label === 'optimal' ? await solver.solve(start) : invertMoves(puzzle, scramble);
    return { kind: 'match', start: { kind: 'state', stickers: stickersOfState(size, start) }, referenceSolution: notation.format(back), bestKnownMoves: countMoves(puzzle, back), seed };
  }
  throw new Error(`No seed from ${firstSeed} gives a ${idOf(size)} state that needs exactly ${length} moves.`);
}

/**
 * A full solve from a random state: drawn evenly from every state turning can
 * reach, with the seed that is the problem's number (the first from there
 * whose state needs at least `atLeast` moves, as the WCA asks of a scramble).
 * The reference is the puzzle's own solver's answer.
 */
async function randomStateSolve(size: number, firstSeed: number, atLeast: number): Promise<MatchBuild> {
  const kit = kitOf(size);
  const { puzzle, notation } = kit;
  for (let seed = firstSeed; seed < firstSeed + SEED_TRIES; seed++) {
    const start = randomState(kit.toolkit(), seededRandom(seed));
    if (!needsAtLeast(puzzle, start, atLeast)) continue;
    const solution = await nodeSolverFor(idOf(size)).solve(start);
    return { kind: 'match', start: { kind: 'state', stickers: stickersOfState(size, start) }, referenceSolution: notation.format(solution), bestKnownMoves: countMoves(puzzle, solution), seed };
  }
  throw new Error(`No seed from ${firstSeed} gives a ${idOf(size)} state that needs at least ${atLeast} moves.`);
}

/**
 * A full solve from random moves, as the WCA scrambles the biggest cubes:
 * `length` seeded moves, each a face or a face with layers behind it. The
 * reference is the scramble taken back: proof that it can be solved, not a
 * target.
 */
function randomMovesSolve(size: number, length: number, firstSeed: number): MatchBuild {
  const { puzzle, notation } = kitOf(size);
  for (let seed = firstSeed; seed < firstSeed + SEED_TRIES; seed++) {
    const scramble = randomMoves(outerBlockMoves(puzzle), length, seededRandom(seed));
    const start = applyMoves(puzzle, solvedState(puzzle), scramble);
    if (!needsAtLeast(puzzle, start, 2)) continue;
    const back = invertMoves(puzzle, scramble);
    return { kind: 'match', start: { kind: 'scramble', moves: notation.format(scramble) }, referenceSolution: notation.format(back), bestKnownMoves: countMoves(puzzle, back), seed };
  }
  throw new Error(`No seed from ${firstSeed} gives a ${idOf(size)} scramble of ${length} moves that needs at least 2.`);
}

// --- Positions to judge ------------------------------------------------------------

type Change = readonly [face: CubeFace, row: number, col: number, colour: string];

/** The solved cube with some stickers given other colours. */
function solvedWith(size: number, changes: readonly Change[]): string[] {
  const { puzzle } = kitOf(size);
  const colours = picture(puzzle, solvedState(puzzle));
  for (const [face, row, col, colour] of changes) colours[cubeStickerIndex(size, face, row, col)] = colour;
  return colours;
}

/** The pieces of the top-front edge in these columns, shown the other way round: top colour in front, front colour on top. */
const edgeTurnedOver = (size: number, columns: readonly number[]): Change[] => columns.flatMap((col): Change[] => [['U', size - 1, col, 'F'], ['F', 0, col, 'U']]);

/** The centre blocks of the top and the bottom face exchanged (on an odd cube, the very middle too). */
function centresExchanged(size: number): Change[] {
  const changes: Change[] = [];
  for (let row = 1; row < size - 1; row++) for (let col = 1; col < size - 1; col++) changes.push(['U', row, col, 'D'], ['D', row, col, 'U']);
  return changes;
}

/**
 * Two neighbouring corners of the top exchanged (front-right and front-left),
 * each keeping its top colour on top. Each corner is carried round the top to
 * the other's place, so its front sticker shows on the side and its side
 * sticker in front.
 */
const TWO_CORNERS: readonly Change[] = [
  ['F', 0, 1, 'L'],
  ['R', 0, 0, 'F'],
  ['F', 0, 0, 'R'],
  ['L', 0, 1, 'F'],
];

/**
 * A state that shows the picture and that turning can reach, for a picture
 * that is reachable. The state read off a picture is one of several that look
 * the same (pieces of one colour standing in each other's places, face centres
 * turned unseen), and the solver wants one that is itself reachable. Those are
 * tried in turn: one exchange of two look-alike pieces in any of the kinds of
 * piece that have them, and a face centre turned where it sits.
 */
function reachableStateShowing(size: number, colours: readonly string[]): PuzzleState {
  const kit = kitOf(size);
  const toolkit = kit.toolkit();
  const read = stateFromPicture(toolkit, colours);
  if (!read) throw new Error(`The picture is not the ${idOf(size)} put together from its pieces.`);
  const alike = lookAlikes(toolkit);
  // One pair of look-alike pieces for each kind of piece that has look-alikes.
  const pairs = new Map<number, readonly [number, number]>();
  for (const group of alike.groups) {
    const orbit = toolkit.positionMoveOrbit[toolkit.posePosition[read[group[0]]]];
    if (!pairs.has(orbit)) pairs.set(orbit, [group[0], group[1]]);
  }
  const exchanges = [...pairs.values()];
  const turnable = alike.hiddenTurns.flatMap((turns, piece) => (turns > 1 ? [piece] : []));
  for (let chosen = 0; chosen < 2 ** exchanges.length; chosen++) {
    let state = read;
    exchanges.forEach(([a, b], i) => {
      if (chosen & (2 ** i)) state = exchanged(state, a, b);
    });
    const candidates = [state, ...turnable.flatMap((piece) => [1, 2, 3].map((turns) => turnedInPlace(toolkit, state, piece, turns)))];
    const found = candidates.find((candidate) => picture(kit.puzzle, candidate).join('') === colours.join('') && isReachable(toolkit, candidate));
    if (found) return found;
  }
  throw new Error(`No state of the ${idOf(size)} that shows this picture and can be reached was found.`);
}

/** A position that cannot be reached: only its picture. */
const impossible = (size: number, changes: readonly Change[]): PossibleBuild => ({ kind: 'possible', position: stickers(size, solvedWith(size, changes)) });

/** A position that can be reached, with the puzzle's own solver's solution of it. */
async function possibleBySolver(size: number, changes: readonly Change[]): Promise<PossibleBuild> {
  const colours = solvedWith(size, changes);
  const solution = await nodeSolverFor(idOf(size)).solve(reachableStateShowing(size, colours));
  return { kind: 'possible', position: stickers(size, colours), referenceSolution: kitOf(size).notation.format(solution) };
}

/**
 * The sequence proposed for problem 69, the one remembered sequence in this
 * batch. It is only a candidate: `npm run validate` proves that it solves the
 * position, which is built from stickers and owes nothing to it. (The same
 * sequence written with wide turns, Rw and Lw, was tried first and does not.)
 */
export const FLIPPED_EDGE_CANDIDATE = "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2";

// --- The 23 recipes -----------------------------------------------------------------

export const STARTER_RECIPES: Readonly<Record<number, () => StarterBuild | Promise<StarterBuild>>> = {
  // 2x2
  61: () => byHand(2, "R U' F"),
  62: () => shortScramble(2, 6, 62),
  63: () => ({ kind: 'cycle', sequence: 'R U' }),
  64: () => possibleBySolver(2, TWO_CORNERS),
  65: () => randomStateSolve(2, 65, 4),
  // 4x4
  66: () => byHand(4, "Rw U2 2F'"),
  67: () => shortScramble(4, 5, 67),
  68: () => ({ kind: 'cycle', sequence: 'Rw Uw' }),
  69: () => ({ kind: 'possible', position: stickers(4, solvedWith(4, edgeTurnedOver(4, [1, 2]))), referenceSolution: FLIPPED_EDGE_CANDIDATE }),
  70: () => randomStateSolve(4, 70, 2),
  // 5x5
  71: () => byHand(5, "Rw 3U 2F'"),
  72: () => shortScramble(5, 4, 72),
  73: () => impossible(5, edgeTurnedOver(5, [2])),
  74: () => possibleBySolver(5, edgeTurnedOver(5, [1, 3])),
  75: () => randomMovesSolve(5, 60, 75),
  // 6x6
  76: () => byHand(6, "3Rw 2-3Uw' 2F"),
  77: () => shortScramble(6, 4, 77),
  78: () => possibleBySolver(6, centresExchanged(6)),
  79: () => randomMovesSolve(6, 80, 79),
  // 7x7
  80: () => byHand(7, "3Rw 4U' 2-3Fw"),
  81: () => shortScramble(7, 4, 81),
  82: () => impossible(7, centresExchanged(7)),
  83: () => randomMovesSolve(7, 100, 83),
};

export const STARTER_NUMBERS: readonly number[] = Object.keys(STARTER_RECIPES).map(Number);
