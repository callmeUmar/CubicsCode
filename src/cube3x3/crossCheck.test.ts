/**
 * The cross-check everything in this folder depends on: our engine and the
 * cubejs library must turn the cube the same way. Both describe a cube as a
 * string of 54 face letters in the same order, so the comparison goes through
 * the one existing conversion (stateToString) and nothing else.
 */
import { describe, expect, it } from 'vitest';
import Cube from 'cubejs';
import {
  ALL_MOVES,
  FACES,
  applyMoves,
  formatMove,
  formatMoves,
  seededRandom,
  solvedState,
  stateFromString,
  stateToString,
  type Move,
} from '../engine';

const solved = solvedState();
const viaCubejs = (moves: string) => new Cube().move(moves).asString();

describe('our engine and cubejs agree', () => {
  it('on the solved cube', () => {
    expect(stateToString(solved)).toBe(new Cube().asString());
  });

  it('on each of the 18 single moves', () => {
    expect(ALL_MOVES).toHaveLength(18);
    for (const move of ALL_MOVES) {
      const notation = formatMove(move);
      expect(stateToString(applyMoves(solved, notation)), notation).toBe(viaCubejs(notation));
    }
  });

  it('on 300 seeded random sequences', () => {
    const turns = [1, 2, 3] as const;
    for (let seed = 1; seed <= 300; seed++) {
      const random = seededRandom(seed);
      // Any face after any face, so repeats and cancellations are covered too.
      const length = 1 + Math.floor(random() * 40);
      const moves: Move[] = Array.from({ length }, () => ({
        face: FACES[Math.floor(random() * FACES.length)],
        turns: turns[Math.floor(random() * 3)],
      }));
      const notation = formatMoves(moves);
      expect(stateToString(applyMoves(solved, notation)), `seed ${seed}: ${notation}`).toBe(viaCubejs(notation));
    }
  });

  it('and the conversion goes both ways: a cubejs string reads back as the same state', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const random = seededRandom(1000 + seed);
      const notation = formatMoves(
        Array.from({ length: 25 }, () => ALL_MOVES[Math.floor(random() * ALL_MOVES.length)]),
      );
      expect(stateFromString(viaCubejs(notation))).toEqual(applyMoves(solved, notation));
      expect(Cube.fromString(stateToString(applyMoves(solved, notation))).asString()).toBe(viaCubejs(notation));
    }
  });
});
