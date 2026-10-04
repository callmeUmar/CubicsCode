import { describe, expect, it } from 'vitest';
import { applyMoves, formatMoves, matchesGoal, parseMoves, type Move } from '../engine';
import { PROBLEMS, getProblem, resolveProblem } from '../problems';
import { createSessionReducer, initialSession, type SessionAction, type SessionState } from './session';

function play(id: string, actions: (string | SessionAction)[], startTime = 1000) {
  const problem = resolveProblem(getProblem(id)!);
  const reduce = createSessionReducer(problem);
  let now = startTime;
  let state: SessionState = initialSession(problem);
  for (const action of actions) {
    if (typeof action !== 'string') {
      state = reduce(state, action);
      continue;
    }
    for (const move of parseMoves(action)) {
      state = reduce(state, { type: 'move', move, now });
      now += 500;
    }
  }
  return { state, problem, reduce };
}

const move = (notation: string): Move => parseMoves(notation)[0];

describe('session', () => {
  it('starts at the problem start with no moves and no timer', () => {
    const { state, problem } = play('undo-the-trigger', []);
    expect(state.cube).toEqual(problem.start);
    expect(state.status).toBe('ready');
    expect(state.startedAt).toBeNull();
    expect(state.history).toEqual([]);
  });

  it('starts the timer on the first move and counts moves', () => {
    const { state } = play('undo-the-trigger', ['U R']);
    expect(state.status).toBe('playing');
    expect(state.startedAt).toBe(1000);
    expect(formatMoves(state.history)).toBe('U R');
    expect(state.transition).toEqual({ seq: 2, kind: 'turn', move: move('R') });
  });

  it('detects the goal, records the result and locks further moves', () => {
    const { state, reduce } = play('undo-the-trigger', ["U R U' R'"]);
    expect(state.status).toBe('solved');
    expect(state.result).toEqual({ moves: 4, timeMs: 1500 });
    expect(reduce(state, { type: 'move', move: move('R'), now: 9999 })).toBe(state);
    expect(reduce(state, { type: 'undo' })).toBe(state);
  });

  it('solving every problem with its reference solution reports bestKnownMoves', () => {
    for (const p of PROBLEMS) {
      const { state } = play(p.id, [p.referenceSolution]);
      expect(state.status).toBe('solved');
      expect(state.result?.moves).toBe(p.bestKnownMoves);
    }
  });

  it('accepts a masked goal reached a different way', () => {
    // The white cross can be finished with extra bottom-layer turns in between.
    const { state } = play('white-cross', ["D B' R2 F2 D D' L'"]);
    expect(state.status).toBe('solved');
    expect(state.result?.moves).toBe(7);
  });

  it('undo takes back the last move, animates its inverse, and keeps the timer', () => {
    const { state, problem } = play('one-twist-away', ['U F', { type: 'undo' }, { type: 'undo' }]);
    expect(state.cube).toEqual(problem.start);
    expect(state.history).toEqual([]);
    expect(state.startedAt).toBe(1000);
    expect(state.transition).toMatchObject({ kind: 'turn', move: move("U'") });
  });

  it('"2" turns the last quarter turn into a half turn that counts once', () => {
    const { state, problem } = play('checkerboard', ['R', { type: 'double', now: 2000 }, "L'", { type: 'double', now: 3000 }]);
    expect(formatMoves(state.history)).toBe('R2 L2');
    expect(state.cube).toEqual(applyMoves(problem.start, 'R2 L2'));
    // A second "2" does nothing, and neither does one after an undo.
    const { state: again, reduce } = play('checkerboard', ['R', { type: 'double', now: 2000 }]);
    expect(reduce(again, { type: 'double', now: 2500 })).toBe(again);
    const { state: undone, reduce: reduce2 } = play('checkerboard', ['U R', { type: 'undo' }]);
    expect(reduce2(undone, { type: 'double', now: 2500 })).toBe(undone);
  });

  it('typing the checkerboard with letters and "2" solves it in 6 moves', () => {
    const actions: (string | SessionAction)[] = [];
    for (const face of ['R', 'L', 'U', 'D', 'F', 'B']) actions.push(face, { type: 'double', now: 5000 });
    const { state } = play('checkerboard', actions);
    expect(state.status).toBe('solved');
    expect(state.result?.moves).toBe(6);
  });

  it('reset returns to the start and clears everything', () => {
    const { state, problem } = play('undo-the-trigger', ["U R U' R'", { type: 'reset' }]);
    expect(state.cube).toEqual(problem.start);
    expect(state).toMatchObject({ status: 'ready', startedAt: null, result: null, history: [] });
    expect(state.transition.kind).toBe('jump');
  });

  it('replays the reference solution from the start, one move per step', () => {
    const { state: solved, problem, reduce } = play('the-sune', ["R U R' U R U2 R'"]);
    let state = reduce(solved, { type: 'replayStart' });
    expect(state.cube).toEqual(problem.start);
    expect(state.status).toBe('replaying');
    expect(state.result).toEqual(solved.result);
    for (let i = 0; i < 7; i++) state = reduce(state, { type: 'replayStep' });
    expect(state.status).toBe('replayed');
    expect(matchesGoal(state.cube, problem.goal, problem.mask)).toBe(true);
    expect(reduce(state, { type: 'replayStep' })).toBe(state);
  });

  it('replay is not available before solving', () => {
    const { state, reduce } = play('the-sune', ['R']);
    expect(reduce(state, { type: 'replayStart' })).toBe(state);
  });
});
