import { describe, expect, it, vi } from 'vitest';
import { applyMoves, invert, isSolved, parseMoves, randomScramble, solvedState } from '../engine';
import { buildEffect, randomState, randomStateHolding } from '.';
import { createSolver, once } from './solver';
import { getSolver } from './solverNode';

const solved = solvedState();

// Preparing the solver takes about a second and each solve some tens of milliseconds,
// which adds up when the other test files are running at the same time.
vi.setConfig({ testTimeout: 60_000 });

describe('the cubejs solver bridge', () => {
  it('is loaded once: asking twice gives the same solver', async () => {
    const first = getSolver();
    expect(getSolver()).toBe(first);
    const solver = await first;
    expect(solver.runsIn).toBe('this thread');
    expect(solver.initMs).toBeGreaterThan(0);
    expect(await getSolver()).toBe(solver);
  });

  it('solves 50 random states, and its solution undone reproduces each state', async () => {
    const solver = await getSolver();
    for (let seed = 1; seed <= 50; seed++) {
      const state = randomState(seed);
      const solution = await solver.solve(state);
      expect(isSolved(applyMoves(state, solution)), `seed ${seed}`).toBe(true);
      expect(applyMoves(solved, invert(solution)), `seed ${seed}`).toEqual(state);
    }
  });

  it('returns sequences in our notation with no face turned twice in a row', async () => {
    const solver = await getSolver();
    const moves = parseMoves(await solver.solve(randomState(7)));
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.some((move, i) => i > 0 && move.face === moves[i - 1].face)).toBe(false);
  });

  it('answers the solved cube with no moves', async () => {
    expect(await (await getSolver()).solve(solved)).toBe('');
  });

  it('solveBetween(a, b) applied to a gives b, for 50 seeded pairs', async () => {
    const solver = await getSolver();
    for (let seed = 1; seed <= 50; seed++) {
      // A mix of fully random states, scrambles and states with pieces held solved.
      const a = seed % 3 === 0 ? applyMoves(solved, randomScramble(20, seed)) : randomState(seed);
      const b = seed % 5 === 0 ? randomStateHolding(seed + 500, ['DF', 'DR', 'DB', 'DL']) : randomState(seed + 500);
      const moves = await solver.solveBetween(a, b);
      expect(applyMoves(a, moves), `seed ${seed}`).toEqual(b);
    }
  });

  it('solveBetween handles the easy cases: same state, from solved, to solved', async () => {
    const solver = await getSolver();
    const state = randomState(3);
    expect(await solver.solveBetween(state, state)).toBe('');
    expect(applyMoves(solved, await solver.solveBetween(solved, state))).toEqual(state);
    expect(isSolved(applyMoves(state, await solver.solveBetween(state, solved)))).toBe(true);
  });

  it('refuses a state no real cube can reach, without running the solver', async () => {
    const solver = await getSolver();
    const twisted = buildEffect({ cornerTwists: { URF: 'clockwise' } }, { allowUnreachable: true });
    await expect(solver.solve(twisted)).rejects.toThrow(/The solver was not run: the state cannot be reached by turning a real cube/);
    await expect(solver.solveBetween(solved, twisted)).rejects.toThrow(/the second state cannot be reached/);
    await expect(solver.solveBetween(twisted, solved)).rejects.toThrow(/the first state cannot be reached/);
    // And a picture that is not a physical cube at all.
    const badCentre = [...solved];
    [badCentre[4], badCentre[31]] = [badCentre[31], badCentre[4]];
    await expect(solver.solve(badCentre)).rejects.toThrow(/not a physical cube/);
  });

  it('solutions come back simplified, whatever the raw solver returns', async () => {
    // A stand-in for cubejs that answers with turns that cancel and merge.
    const sloppy = createSolver({
      runsIn: 'this thread',
      initMs: 0,
      solveFacelets: async () => "U  U' R R  R2 R'",
    });
    expect(await sloppy.solve(applyMoves(solved, 'R'))).toBe("R'");
  });

  it('a start that fails is not remembered: the next request tries again', async () => {
    let attempts = 0;
    const flaky = once(async () => {
      attempts++;
      if (attempts === 1) throw new Error('could not load');
      return { runsIn: 'this thread' as const, initMs: 1, solveFacelets: async () => '' };
    });
    await expect(flaky()).rejects.toThrow('could not load');
    const solver = await flaky();
    expect(attempts).toBe(2);
    expect(await flaky()).toBe(solver);
    expect(attempts).toBe(2);
  });
});
