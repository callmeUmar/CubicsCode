/**
 * The puzzle suite: checks every puzzle on the shared model must pass.
 *
 * This file holds the parts that need neither a solver nor random states. Call
 * `describePuzzleSuite` from a test file with a puzzle and its notation; it
 * registers the tests. It is only ever imported by tests.
 *
 * "Identical state" below means every piece in the same place and turned the
 * same way, including pieces that look alike (`sameState`).
 */
import { describe, expect, it } from 'vitest';
import {
  allMoves,
  applyMove,
  applyMoves,
  invertMove,
  invertMoves,
  isSolved,
  isWholeTurn,
  moveOrder,
  picture,
  rotateWhole,
  sameState,
  solvedState,
  stickerTable,
  type Puzzle,
  type PuzzleMove,
  type PuzzleState,
} from '../model';
import type { Notation } from '../notation/cube';

/** Small deterministic random number generator (mulberry32), so every run tests the same sequences. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random sequence of moves of the puzzle: any block of layers of any axis, by any number of steps. */
export function randomMoves(puzzle: Puzzle, random: () => number, length: number): PuzzleMove[] {
  const moves: PuzzleMove[] = [];
  for (let i = 0; i < length; i++) {
    const axis = puzzle.axes[Math.floor(random() * puzzle.axes.length)];
    const a = Math.floor(random() * axis.layerCount);
    const b = Math.floor(random() * axis.layerCount);
    moves.push({ axis: axis.index, from: Math.min(a, b), to: Math.max(a, b), turns: 1 + Math.floor(random() * (axis.order - 1)) });
  }
  return moves;
}

/** How many times a move really has to be repeated before the puzzle is back in the identical state. */
function repeatsUntilBack(puzzle: Puzzle, start: PuzzleState, move: PuzzleMove, limit: number): number {
  let state = applyMove(puzzle, start, move);
  let repeats = 1;
  while (!sameState(state, start) && repeats <= limit) {
    state = applyMove(puzzle, state, move);
    repeats++;
  }
  return repeats;
}

export interface SuiteOptions {
  /** Seed for the random sequences, so that each puzzle tests different ones. */
  readonly seed: number;
}

export function describePuzzleSuite(puzzle: Puzzle, notation: Notation, options: SuiteOptions): void {
  describe(`puzzle suite: ${puzzle.name}`, () => {
    const solved = solvedState(puzzle);
    const moves = allMoves(puzzle);
    const random = seededRandom(options.seed);
    /** A scrambled state to start from, so that nothing is tested only on the solved puzzle. */
    const mixed = applyMoves(puzzle, solved, randomMoves(puzzle, random, 40));

    it('has moves to test', () => {
      expect(moves.length).toBeGreaterThan(0);
      expect(sameState(mixed, solved)).toBe(false);
    });

    it('each move, repeated its order, returns to the identical state, and no smaller count does', () => {
      for (const move of moves) {
        // The order comes from the geometry: 360 degrees divided by the angle the move turns through.
        const order = moveOrder(puzzle, move);
        const angle = move.turns * puzzle.axes[move.axis].turnAngle;
        expect((order * angle) % 360).toBe(0);
        for (const start of [solved, mixed]) {
          expect(repeatsUntilBack(puzzle, start, move, order + 1), notation.formatMove(move)).toBe(order);
        }
      }
    });

    it('each move followed by its inverse returns to the identical state', () => {
      for (const move of moves) {
        for (const start of [solved, mixed]) {
          const there = applyMove(puzzle, start, move);
          expect(sameState(there, start), notation.formatMove(move)).toBe(false);
          expect(sameState(applyMove(puzzle, there, invertMove(puzzle, move)), start), notation.formatMove(move)).toBe(true);
        }
      }
    });

    it('a sequence followed by its inverse returns to the identical state', () => {
      for (let i = 0; i < 20; i++) {
        const sequence = randomMoves(puzzle, random, 1 + Math.floor(random() * 30));
        const there = applyMoves(puzzle, mixed, sequence);
        expect(sameState(applyMoves(puzzle, there, invertMoves(puzzle, sequence)), mixed)).toBe(true);
      }
    });

    it('a move never changes a state it is given', () => {
      const before = Array.from({ length: mixed.length }, (_, i) => mixed[i]);
      for (const move of moves) applyMove(puzzle, mixed, move);
      expect(Array.from({ length: mixed.length }, (_, i) => mixed[i])).toEqual(before);
    });

    it('notation round-trips: format then parse gives the same move, parse then format the same text', () => {
      for (const move of moves) {
        const text = notation.formatMove(move);
        expect(notation.parse(text), text).toEqual([move]);
        expect(notation.format(notation.parse(text))).toBe(text);
      }
      for (let i = 0; i < 20; i++) {
        const sequence = randomMoves(puzzle, random, 25);
        const text = notation.format(sequence);
        expect(notation.parse(text)).toEqual(sequence);
        expect(notation.format(notation.parse(text))).toBe(text);
      }
    });

    it('every move has its own spelling', () => {
      const spellings = new Set(moves.map((move) => notation.formatMove(move)));
      expect(spellings.size).toBe(moves.length);
    });

    it('the picture of the pieces agrees with shuffling the stickers directly', () => {
      // Two separate derivations from the geometry: poses of pieces, and a shuffle of sticker places.
      for (let i = 0; i < 25; i++) {
        const sequence = randomMoves(puzzle, random, 1 + Math.floor(random() * 40));
        let state = solved;
        let stickers = picture(puzzle, solved);
        for (const move of sequence) {
          state = applyMove(puzzle, state, move);
          const source = stickerTable(puzzle, move);
          stickers = Array.from(source, (from) => stickers[from]);
        }
        expect(picture(puzzle, state)).toEqual(stickers);
      }
    });

    it('turning every layer of an axis together is a turn of the whole puzzle', () => {
      const whole = moves.filter((move) => isWholeTurn(puzzle, move));
      expect(whole.length).toBe(puzzle.axes.reduce((sum, axis) => sum + axis.order - 1, 0));
      for (const move of whole) {
        const rotation = puzzle.turnRotation[move.axis][move.turns];
        for (const start of [solved, mixed]) {
          expect(sameState(applyMove(puzzle, start, move), rotateWhole(puzzle, start, rotation))).toBe(true);
        }
      }
    });

    it('a turn of the whole puzzle keeps it solved, but is not the identical state', () => {
      expect(isSolved(puzzle, solved)).toBe(true);
      for (let r = 1; r < puzzle.rotations.size; r++) {
        const turned = rotateWhole(puzzle, solved, r);
        expect(isSolved(puzzle, turned)).toBe(true);
        expect(sameState(turned, solved)).toBe(false);
        // Being scrambled does not depend on how the puzzle is held either.
        expect(isSolved(puzzle, rotateWhole(puzzle, mixed, r))).toBe(isSolved(puzzle, mixed));
      }
    });

    it('a single turn of part of the puzzle leaves it unsolved', () => {
      for (const move of moves) {
        if (isWholeTurn(puzzle, move)) continue;
        expect(isSolved(puzzle, applyMove(puzzle, solved, move)), notation.formatMove(move)).toBe(false);
      }
    });

    it('turns of different layers of the same axis do not disturb each other', () => {
      for (const axis of puzzle.axes) {
        for (let a = 0; a < axis.layerCount; a++) {
          for (let b = a + 1; b < axis.layerCount; b++) {
            const first: PuzzleMove = { axis: axis.index, from: a, to: a, turns: 1 };
            const second: PuzzleMove = { axis: axis.index, from: b, to: b, turns: 1 };
            expect(sameState(applyMoves(puzzle, mixed, [first, second]), applyMoves(puzzle, mixed, [second, first]))).toBe(true);
            // A block is the same as its layers turned one after another.
            if (b === a + 1) {
              const together: PuzzleMove = { axis: axis.index, from: a, to: b, turns: 1 };
              expect(sameState(applyMove(puzzle, mixed, together), applyMoves(puzzle, mixed, [first, second]))).toBe(true);
            }
          }
        }
      }
    });

    it('every piece is always in exactly one place, and every sticker place shows one colour', () => {
      const size = puzzle.rotations.size;
      const state = applyMoves(puzzle, mixed, randomMoves(puzzle, random, 60));
      // No two pieces of an orbit in the same place.
      const taken = new Set<string>();
      puzzle.pieces.forEach((piece, index) => {
        expect(Math.floor(state[index] / size)).toBe(piece.orbit);
        const places = puzzle.stickerPlaces[index];
        const first = places[(state[index] % size) * piece.stickers.length];
        taken.add(`${piece.orbit}:${puzzle.sites[first].position.join(',')}`);
      });
      expect(taken.size).toBe(puzzle.pieces.length);
      // The picture is complete and keeps the number of stickers of each colour.
      const count = (colours: readonly string[]) => {
        const totals = new Map<string, number>();
        for (const colour of colours) totals.set(colour, (totals.get(colour) ?? 0) + 1);
        return [...totals.entries()].sort();
      };
      const shown = picture(puzzle, state);
      expect(shown.every((colour) => typeof colour === 'string')).toBe(true);
      expect(count(shown)).toEqual(count(picture(puzzle, solved)));
    });
  });
}
