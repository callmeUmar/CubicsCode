import { describe, expect, it } from 'vitest';
import { applyMoves, fullMask, isSolved, parseMoves, solvedState, type Move } from '../engine';
import type { PlaySetup } from '../problems';
import { buildAttempt } from './attempt';
import { createSessionReducer, initialSession, moveCount, type SessionAction, type SessionState } from './session';

const solved = solvedState();
const after = (moves: string) => applyMoves(solved, moves);
const whole = { goal: solved, mask: fullMask() };

/** Two cubes, each with its own moves: the first is one R from solved, the second one U. */
const two: PlaySetup = {
  starts: [after("R'"), after("U'")],
  stages: [{ goals: [whole, whole] }],
  constraints: undefined,
  mode: 'independent',
};

function game(setup: PlaySetup, options?: { replayAnytime?: boolean }) {
  const reduce = createSessionReducer(setup, options);
  let state: SessionState = initialSession(setup);
  let now = 1000;
  const api = {
    get state() {
      return state;
    },
    dispatch: (action: SessionAction) => (state = reduce(state, action)),
    turn: (sequence: string) => {
      for (const move of parseMoves(sequence)) {
        state = reduce(state, { type: 'move', move, now });
        now += 100;
      }
      return api;
    },
    select: (cube: number) => {
      state = reduce(state, { type: 'select', cube });
      return api;
    },
    undo: () => {
      state = reduce(state, { type: 'undo', now });
      now += 100;
      return api;
    },
    double: () => {
      state = reduce(state, { type: 'double', now });
      now += 100;
      return api;
    },
  };
  return api;
}

describe('cubes with their own moves', () => {
  it('starts with the first cube selected', () => {
    const { state } = game(two);
    expect([state.active, state.status, state.cubes.length]).toEqual([0, 'ready', 2]);
    expect(state.cube).toEqual(two.starts[0]);
  });

  it('a turn is made on the selected cube and on no other', () => {
    const { state } = game(two).turn('R');
    expect(isSolved(state.cubes[0])).toBe(true);
    expect(state.cubes[1]).toEqual(two.starts[1]);
    expect(state.moves).toEqual([{ move: { face: 'R', turns: 1 }, t: 0, cube: 0 }]);
    // One cube done is not the problem done.
    expect([state.status, state.result]).toEqual(['playing', null]);
  });

  it('selecting a cube shows it and sends the next turns to it; solved when every cube is', () => {
    const play = game(two).turn('R');
    const before = play.state.transition.seq;
    play.select(1);
    expect([play.state.active, play.state.transition.kind, play.state.transition.seq]).toEqual([1, 'jump', before + 1]);
    expect(play.state.cube).toEqual(two.starts[1]);
    expect(play.state.moves).toHaveLength(1);
    play.turn('U');
    expect([play.state.status, play.state.stage]).toEqual(['solved', 1]);
    expect(play.state.result).toMatchObject({ moves: 2 });
    expect(play.state.moves.map((timed) => timed.cube)).toEqual([0, 1]);
    expect(play.state.cubes.every(isSolved)).toBe(true);
  });

  it('moves are counted cube by cube: a run on one face is one move only while it stays on one cube', () => {
    // The same face on two different cubes is two moves.
    expect(moveCount(game(two).turn('F').select(1).turn('F').state)).toBe(2);
    // Twice on the same cube is one visit to that face.
    expect(moveCount(game(two).turn('F F').state)).toBe(1);
    // Going away to another cube and coming back does not start a new visit.
    const back = game(two).turn('F').select(1).turn('B').select(0).turn('F').state;
    expect(back.moves.map((timed) => timed.cube)).toEqual([0, 1, 0]);
    expect(moveCount(back)).toBe(2);
    expect(back.cubes[0]).toEqual(applyMoves(two.starts[0], 'F2'));
    expect(back.cubes[1]).toEqual(applyMoves(two.starts[1], 'B'));
  });

  it('Undo takes the last turn back on the cube it was made on, and selects that cube', () => {
    const play = game(two).turn('F').select(1).turn('B');
    expect(play.state.undoTargets).toEqual([0, 1]);
    play.select(0).undo();
    // The last turn was B on the second cube.
    expect(play.state.active).toBe(1);
    expect(play.state.cubes[1]).toEqual(two.starts[1]);
    expect(play.state.cubes[0]).toEqual(applyMoves(two.starts[0], 'F'));
    play.undo();
    expect(play.state.active).toBe(0);
    expect(play.state.cubes).toEqual(two.starts);
    expect(play.state.moves.map((timed) => timed.cube)).toEqual([0, 1, 1, 0]);
    expect([play.state.undoStack, play.state.undoTargets]).toEqual([[], []]);
  });

  it('the half-turn key repeats a turn only on the cube it was just made on', () => {
    const play = game(two).turn('F').select(1).double();
    expect(play.state.moves).toHaveLength(1);
    expect(play.state.cubes[1]).toEqual(two.starts[1]);
    play.turn('B').double();
    expect(play.state.cubes[1]).toEqual(applyMoves(two.starts[1], 'B2'));
    expect(play.state.moves.map((timed) => timed.cube)).toEqual([0, 1, 1]);
  });

  it('selecting is ignored for a cube that does not exist or is already selected', () => {
    const play = game(two);
    const before = play.state;
    expect(play.select(0).state).toBe(before);
    expect(play.select(2).state).toBe(before);
    expect(play.select(-1).state).toBe(before);
    expect(play.select(1.5).state).toBe(before);
  });

  it('the move limit is on all the cubes together, and the allowed faces apply to each', () => {
    const limited = game({ ...two, constraints: { maxMoves: 2 } }).turn('F').select(1).turn('B');
    expect(limited.state.status).toBe('playing');
    limited.select(0).turn('D');
    expect([limited.state.status, moveCount(limited.state)]).toEqual(['limit', 3]);

    const narrow = game({ ...two, constraints: { allowedMoves: ['R', 'U'] } }).turn('F');
    expect(narrow.state.rejected?.face).toBe('F');
    expect(narrow.state.cubes).toEqual(two.starts);
    expect(narrow.turn('R').select(1).turn('U').state.status).toBe('solved');
  });

  it('a replay plays each move on its own cube, showing a cube before turning it', () => {
    const play = game(two, { replayAnytime: true });
    const moves: Move[] = parseMoves('R U');
    play.dispatch({ type: 'replayStart', source: 'reference', moves, targets: [0, 1] });
    expect([play.state.status, play.state.active, play.state.cubes]).toEqual(['replaying', 0, two.starts]);
    play.dispatch({ type: 'replayStep' });
    expect([play.state.replay!.index, play.state.active, isSolved(play.state.cubes[0])]).toEqual([1, 0, true]);
    // The next move is on the other cube: one step shows that cube, without playing anything yet.
    play.dispatch({ type: 'replayStep' });
    expect([play.state.replay!.index, play.state.active, play.state.transition.kind]).toEqual([1, 1, 'jump']);
    expect(play.state.cubes[1]).toEqual(two.starts[1]);
    play.dispatch({ type: 'replayStep' });
    expect([play.state.replay!.index, play.state.status, play.state.transition.kind]).toEqual([2, 'replayed', 'turn']);
    expect(play.state.cubes.every(isSolved)).toBe(true);
    // Selecting another cube is refused while a replay runs, and allowed once it is over.
    const again = game(two, { replayAnytime: true });
    again.dispatch({ type: 'replayStart', source: 'reference', moves, targets: [0, 1] });
    const running = again.state;
    expect(again.select(1).state).toBe(running);
    expect(play.select(0).state.active).toBe(0);
  });

  it('reset goes back to every start with the first cube selected', () => {
    const play = game(two).turn('F').select(1).turn('B');
    play.dispatch({ type: 'reset' });
    expect([play.state.cubes, play.state.active, play.state.moves, play.state.status]).toEqual([two.starts, 0, [], 'ready']);
  });

  it('the stored attempt says which cube each move was made on', () => {
    const { state } = game(two).turn('R').select(1).turn('U');
    const attempt = buildAttempt({ id: 'two-cubes', puzzle: '3x3' }, state)!;
    expect(attempt).toMatchObject({ solved: true, moveCount: 2 });
    expect(attempt.moves).toEqual([
      { move: 'R', t: 0, cube: 0 },
      { move: 'U', t: 100, cube: 1 },
    ]);
  });
});

describe('the other kinds of session are as they were', () => {
  it('cubes turned together, and a single cube, have no selected cube and record none', () => {
    const together: PlaySetup = { ...two, mode: undefined };
    const play = game(together).turn('R');
    expect(play.state.cubes).toEqual(two.starts.map((start) => applyMoves(start, 'R')));
    expect(play.state.moves).toEqual([{ move: { face: 'R', turns: 1 }, t: 0 }]);
    // Selecting does nothing when the cubes are turned together.
    const before = play.state;
    expect(play.select(1).state).toBe(before);
    expect([before.active, before.undoTargets]).toEqual([0, [0]]);
  });
});
