import { describe, expect, it } from 'vitest';
import { applyMoves, buildToolkit, cubePuzzle, lookAlikes, picture, randomState, seededRandom, solvedState } from '..';
import { createThreeCycleSolver } from './threeCycles';

// The 4x4 is enough to test the method quickly; the slow suite runs it on every size.
const puzzle = cubePuzzle(4);
const toolkit = buildToolkit(puzzle);
const solver = createThreeCycleSolver(toolkit);

/** The places of the pieces this solver is responsible for: one-sticker and two-sticker pieces with one way round. */
const handled = puzzle.pieces.filter((piece) => puzzle.orbits[piece.orbit].orientations === 1);
const stickersOf = (pieces: typeof handled) => pieces.flatMap((piece) => Array.from(puzzle.stickerPlaces[piece.index].slice(0, piece.stickers.length)));

describe('the three-pieces-at-a-time solver, on the 4x4', () => {
  it('knows every loop of three pieces of the wings and of the centres', () => {
    // 24 wings and 24 centres: 24 * 23 * 22 / 3 loops each.
    expect(solver.loops).toBe(2 * ((24 * 23 * 22) / 3));
    expect(solver.macros).toBeGreaterThan(0);
    expect(solver.macros).toBeLessThan(solver.loops);
    expect(solver.longestLoop).toBeGreaterThanOrEqual(8);
  });

  it('a solved cube needs nothing', () => {
    expect(solver.solve(solvedState(puzzle))).toEqual([]);
  });

  it('puts every wing and centre right on 15 random states, and leaves the corners exactly as they were', () => {
    const random = seededRandom(404);
    const solvedPicture = picture(puzzle, solvedState(puzzle));
    const corners = puzzle.pieces.filter((piece) => piece.stickers.length === 3);
    for (let i = 0; i < 15; i++) {
      const state = randomState(toolkit, random);
      const solution = solver.solve(state);
      const after = applyMoves(puzzle, state, solution);
      const shown = picture(puzzle, after);
      // Every sticker place that belongs to a wing or a centre shows its solved colour.
      for (const place of stickersOf(handled)) expect(shown[place]).toBe(solvedPicture[place]);
      for (const corner of corners) expect(after[corner.index]).toBe(state[corner.index]);
      expect(solution.every((move) => move.from === move.to)).toBe(true);
    }
  });

  it('never changes the state it is given', () => {
    const state = randomState(toolkit, seededRandom(405));
    const before = Array.from({ length: state.length }, (_, i) => state[i]);
    solver.solve(state);
    expect(Array.from({ length: state.length }, (_, i) => state[i])).toEqual(before);
  });

  it('treats centres of one colour as the same: it does not insist on which of the four goes where', () => {
    // After solving, centre pieces need not be in their own homes, only in homes of their colour.
    const random = seededRandom(406);
    const alike = lookAlikes(toolkit);
    let somewhereElse = 0;
    for (let i = 0; i < 5; i++) {
      const state = randomState(toolkit, random);
      const after = applyMoves(puzzle, state, solver.solve(state));
      for (const group of alike.groups) for (const piece of group) if (after[piece] !== puzzle.pieces[piece].homePose) somewhereElse++;
    }
    expect(somewhereElse).toBeGreaterThan(0);
  });
});
