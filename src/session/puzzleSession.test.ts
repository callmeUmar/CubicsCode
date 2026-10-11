/**
 * The play session of the puzzles of the shared core: the reducer of
 * puzzleSession.ts, driven directly.
 */
import { describe, expect, it } from 'vitest';
import type { PuzzleMove } from '../core/frame';
import { pictureGoalTest } from '../core/goals';
import { applyMoves, isSolved, picture, sameState, solvedState, type PuzzleState } from '../core/model';
import { cubeKit } from '../puzzles/cubeKit';
import {
  buildPuzzleAttempt,
  canTurn,
  createPuzzleSessionReducer,
  initialPuzzleSession,
  isTurnAllowed,
  puzzleMoveCount,
  type PuzzleSessionAction,
  type PuzzleSessionState,
  type PuzzleSetup,
} from './puzzleSession';

const kit = cubeKit(4);
const { puzzle, notation } = kit;
const parse = (text: string) => notation.parse(text);
const after = (text: string, from: PuzzleState = solvedState(puzzle)) => applyMoves(puzzle, from, parse(text));
const one = (text: string): PuzzleMove => parse(text)[0];

/** A 4x4 three moves from solved. */
const setup: PuzzleSetup = { puzzle, start: after("Rw U 2F'"), isGoal: (state) => isSolved(puzzle, state) };

/** An action with the time left out: `run` fills it in. */
type Untimed<A> = A extends unknown ? Omit<A, 'now'> & { now?: number } : never;

/** Run actions through a reducer, with the clock going up by a second each time. */
function run(over: PuzzleSetup, actions: readonly Untimed<PuzzleSessionAction>[], options = {}, from?: PuzzleSessionState) {
  const reduce = createPuzzleSessionReducer(over, options);
  let state = from ?? initialPuzzleSession(over);
  let now = 1000;
  for (const action of actions) {
    state = reduce(state, { now, ...action } as PuzzleSessionAction);
    now += 1000;
  }
  return state;
}
const move = (text: string, dragged = false) => ({ type: 'move' as const, move: one(text), dragged });

describe('a puzzle session: turns', () => {
  it('starts ready, with the clock not running', () => {
    const state = initialPuzzleSession(setup);
    expect([state.status, state.startedAt, state.moves.length, state.result]).toEqual(['ready', null, 0, null]);
    expect(sameState(state.state, setup.start)).toBe(true);
    expect(state.transition).toEqual({ kind: 'jump', seq: 0 });
    expect(canTurn(state)).toBe(true);
  });

  it('a turn by a button is animated from the state before it', () => {
    const state = run(setup, [move('2F')]);
    expect(state.status).toBe('playing');
    expect(state.startedAt).toBe(1000);
    expect(state.moves).toEqual([{ move: one('2F'), t: 0 }]);
    expect(sameState(state.state, after('2F', setup.start))).toBe(true);
    expect(state.transition).toEqual({ kind: 'moves', seq: 1, from: setup.start, moves: [one('2F')] });
  });

  it('a turn made by dragging is not animated again', () => {
    const state = run(setup, [move('2F', true)]);
    expect(sameState(state.state, after('2F', setup.start))).toBe(true);
    expect(state.transition).toEqual({ kind: 'dragged', seq: 1 });
  });

  it('reaching the goal ends the attempt with its count and time', () => {
    const state = run(setup, [move('2F'), move("U'"), move("Rw'")]);
    expect(state.status).toBe('solved');
    expect(state.result).toEqual({ moves: 3, timeMs: 2000, solutionViewed: false });
    expect(canTurn(state)).toBe(false);
    // Nothing more is taken.
    expect(run(setup, [move('R')], {}, state)).toBe(state);
  });

  it('the goal is whatever the set-up says it is', () => {
    // The picture after F, held as shown.
    const goal = picture(puzzle, after('F'));
    const fixed: PuzzleSetup = { puzzle, start: solvedState(puzzle), isGoal: pictureGoalTest(puzzle, goal, undefined, 'asShown') };
    expect(run(fixed, [move('F')]).status).toBe('solved');
    expect(run(fixed, [move('R')]).status).toBe('playing');
    // The same cube held with its front face on top: turning the top now makes the same picture, tipped over.
    const tipped: PuzzleSetup = { ...fixed, start: after('x') };
    expect(run(tipped, [move('U')]).status).toBe('playing');
    // Held any way round, that counts.
    const free: PuzzleSetup = { ...tipped, isGoal: pictureGoalTest(puzzle, goal, undefined, 'any') };
    expect(run(free, [move('U')]).status).toBe('solved');
    expect(run(free, [move('R')]).status).toBe('playing');
  });
});

describe('a puzzle session: counting', () => {
  it('a run of turns of one block is one move, and so is a wide turn or an inner layer', () => {
    const far: PuzzleSetup = { ...setup, start: after("Rw U 2F' D L2 B") };
    const state = run(far, [move('R'), move('R'), move('Rw'), move('2R'), move("2R'"), move('2-3Rw')]);
    // R R | Rw | 2R 2R' | 2-3Rw
    expect(puzzleMoveCount(puzzle, state)).toBe(4);
    expect(state.moves).toHaveLength(6);
  });

  it('a turn of the whole puzzle counts as none, and ends a run', () => {
    const far: PuzzleSetup = { ...setup, start: after("Rw U 2F' D L2 B") };
    expect(puzzleMoveCount(puzzle, run(far, [move('x'), move('y2')]))).toBe(0);
    expect(puzzleMoveCount(puzzle, run(far, [move('R'), move('x'), move('R')]))).toBe(2);
    // It is recorded all the same, and starts the clock.
    expect(run(far, [move('x')]).startedAt).toBe(1000);
  });

  it('turning the whole puzzle can finish a goal that must be held as shown, in no moves', () => {
    const goal = picture(puzzle, solvedState(puzzle));
    const fixed: PuzzleSetup = { puzzle, start: after('x'), isGoal: pictureGoalTest(puzzle, goal, undefined, 'asShown') };
    const state = run(fixed, [move("x'")]);
    expect(state.result).toEqual({ moves: 0, timeMs: 0, solutionViewed: false });
  });
});

describe('a puzzle session: several turns at once (typed notation)', () => {
  it('makes them in order as one animation', () => {
    const state = run(setup, [{ type: 'moves', moves: parse("2F U'") }]);
    expect(state.moves.map((timed) => timed.t)).toEqual([0, 0]);
    expect(state.transition).toEqual({ kind: 'moves', seq: 1, from: setup.start, moves: parse("2F U'") });
    expect(state.undoStack).toEqual(parse("2F U'"));
    expect(state.canDouble).toBe(false);
  });

  it('stops at the turn that reaches the goal and drops the rest', () => {
    const state = run(setup, [{ type: 'moves', moves: parse("2F U' Rw' R U") }]);
    expect(state.status).toBe('solved');
    expect(state.result?.moves).toBe(3);
    expect(state.moves).toHaveLength(3);
    expect(state.transition).toMatchObject({ kind: 'moves', moves: parse("2F U' Rw'") });
  });

  it('an empty sequence changes nothing', () => {
    const before = initialPuzzleSession(setup);
    expect(run(setup, [{ type: 'moves', moves: [] }], {}, before)).toBe(before);
  });
});

describe('a puzzle session: undo, double and reset', () => {
  it('undo makes the inverse turn, which is recorded, and the counter does not go back', () => {
    const state = run(setup, [move('R'), move('U'), { type: 'undo' }]);
    expect(state.moves.map((timed) => notation.formatMove(timed.move))).toEqual(['R', 'U', "U'"]);
    expect(state.undoStack).toEqual([one('R')]);
    expect(puzzleMoveCount(puzzle, state)).toBe(2);
    expect(sameState(state.state, after('R', setup.start))).toBe(true);
    expect(state.transition).toMatchObject({ kind: 'moves', moves: [one("U'")] });
  });

  it('undo with nothing to take back changes nothing', () => {
    const before = initialPuzzleSession(setup);
    expect(run(setup, [{ type: 'undo' }], {}, before)).toBe(before);
    const emptied = run(setup, [move('R'), { type: 'undo' }]);
    expect(run(setup, [{ type: 'undo' }], {}, emptied)).toBe(emptied);
  });

  it('"2" repeats the single-step turn just made, once', () => {
    const state = run(setup, [move("R'"), { type: 'double' }]);
    expect(sameState(state.state, after('R2', setup.start))).toBe(true);
    expect(puzzleMoveCount(puzzle, state)).toBe(1);
    expect(state.canDouble).toBe(false);
    expect(run(setup, [{ type: 'double' }], {}, state)).toBe(state);
    // Not after a half turn, an undo, or a typed sequence.
    for (const actions of [[move('R2')], [move('R'), move('U'), { type: 'undo' as const }], [{ type: 'moves' as const, moves: parse('R') }]]) {
      const made = run(setup, actions);
      expect(run(setup, [{ type: 'double' }], {}, made)).toBe(made);
    }
  });

  it('reset starts a new attempt and remembers that a solution was seen', () => {
    const state = run(setup, [move('R'), { type: 'solutionViewed' }, { type: 'reset' }]);
    expect([state.status, state.moves.length, state.startedAt, state.solutionViewed]).toEqual(['ready', 0, null, true]);
    expect(sameState(state.state, setup.start)).toBe(true);
    expect(state.transition).toEqual({ kind: 'jump', seq: 2 });
  });
});

describe('a puzzle session: what a problem allows', () => {
  const allowed = [one('R'), one('U'), one('Rw')];
  const limited: PuzzleSetup = { ...setup, start: after('R U Rw'), allowed, maxMoves: 3 };

  it('isTurnAllowed goes by the block of layers, whatever the amount', () => {
    for (const text of ['R', "R'", 'R2', 'U2', "Rw'"]) expect(isTurnAllowed(puzzle, one(text), allowed), text).toBe(true);
    for (const text of ['L', 'F', '2R', 'Uw', '3Rw']) expect(isTurnAllowed(puzzle, one(text), allowed), text).toBe(false);
    // The whole puzzle may always be turned: that is not a move.
    for (const text of ['x', "y'", 'z2']) expect(isTurnAllowed(puzzle, one(text), allowed), text).toBe(true);
    expect(isTurnAllowed(puzzle, one('F'), null)).toBe(true);
    expect(isTurnAllowed(puzzle, one('F'), undefined)).toBe(true);
  });

  it('a turn that is not allowed is refused and noted, and nothing else changes', () => {
    const state = run(limited, [move('F')]);
    expect([state.status, state.moves.length, state.startedAt]).toEqual(['ready', 0, null]);
    expect(state.rejected).toEqual({ move: one('F'), seq: 1 });
    expect(state.transition).toEqual({ kind: 'jump', seq: 0 });
    expect(run(limited, [move('F'), move('L')]).rejected).toEqual({ move: one('L'), seq: 2 });
    // The note goes away with the next turn that is made.
    expect(run(limited, [move('F'), move('R')]).rejected).toBeNull();
  });

  it('a refused drag is put back in the view', () => {
    const state = run(limited, [move('F', true)]);
    expect(state.rejected).toEqual({ move: one('F'), seq: 1 });
    expect(state.transition).toEqual({ kind: 'jump', seq: 1 });
    expect(sameState(state.state, limited.start)).toBe(true);
  });

  it('a typed sequence stops at the first turn that is not allowed', () => {
    const state = run(limited, [{ type: 'moves', moves: parse('U R F R') }]);
    expect(state.moves).toHaveLength(2);
    expect(state.rejected).toEqual({ move: one('F'), seq: 1 });
    expect(state.transition).toMatchObject({ kind: 'moves', moves: parse('U R') });
    // Nothing made at all: only the note changes.
    const none = run(limited, [{ type: 'moves', moves: parse('F R') }]);
    expect([none.moves.length, none.transition.seq]).toEqual([0, 0]);
    expect(none.rejected).toEqual({ move: one('F'), seq: 1 });
  });

  it('one move over the limit ends the attempt, and turning the same block again does not', () => {
    const state = run(limited, [move('R'), move('U'), move('R'), move('R')]);
    expect([state.status, puzzleMoveCount(puzzle, state)]).toEqual(['playing', 3]);
    const over = run(limited, [move('U')], {}, state);
    expect([over.status, over.result, puzzleMoveCount(puzzle, over)]).toEqual(['limit', null, 4]);
    expect(canTurn(over)).toBe(false);
  });

  it('reaching the goal on the move that passes the limit does not count', () => {
    // Three moves from solved, with a detour first.
    const state = run(limited, [move('U'), move("U'"), move("Rw'"), move("U'"), move("R'")]);
    // U U' is one move, so the last turn is move 4 of 3.
    expect(isSolved(puzzle, state.state)).toBe(true);
    expect([state.status, state.result]).toEqual(['limit', null]);
    // Within the limit it is a solve.
    expect(run(limited, [move("Rw'"), move("U'"), move("R'")]).result?.moves).toBe(3);
  });
});

describe('a puzzle session: replays', () => {
  const solution = parse("2F U' Rw'");

  it('is refused before the goal is reached, unless the page allows it', () => {
    const before = initialPuzzleSession(setup);
    expect(run(setup, [{ type: 'replayStart', source: 'reference', moves: solution }], {}, before)).toBe(before);
    const allowed = run(setup, [{ type: 'replayStart', source: 'reference', moves: solution }], { replayAnytime: true });
    expect([allowed.status, allowed.solutionViewed]).toEqual(['replaying', true]);
  });

  it('plays from the start, one move a step, and then stops', () => {
    let state = run(setup, [move('R'), { type: 'replayStart', source: 'reference', moves: solution }], { replayAnytime: true });
    expect(sameState(state.state, setup.start)).toBe(true);
    expect(state.transition).toEqual({ kind: 'jump', seq: 2 });
    expect(canTurn(state)).toBe(false);
    const steps: string[] = [];
    while (state.status === 'replaying') {
      const from = state.state;
      state = run(setup, [{ type: 'replayStep' }], { replayAnytime: true }, state);
      expect(state.transition).toMatchObject({ kind: 'moves', from });
      steps.push(state.transition.kind === 'moves' ? notation.format(state.transition.moves) : '?');
    }
    expect(steps).toEqual(['2F', "U'", "Rw'"]);
    expect([state.status, state.replay?.index]).toEqual(['replayed', 3]);
    expect(isSolved(puzzle, state.state)).toBe(true);
    // The user's own record is untouched by a replay, and a replay is not a solve.
    expect(state.moves).toHaveLength(1);
    expect(state.result).toBeNull();
    expect(run(setup, [{ type: 'replayStep' }], {}, state)).toBe(state);
  });

  it('replaying your own moves does not mark the solution as seen', () => {
    const solved = run(setup, [move('2F'), move("U'"), move("Rw'")]);
    const state = run(setup, [{ type: 'replayStart', source: 'own', moves: solution }], {}, solved);
    expect([state.status, state.solutionViewed, state.result?.moves]).toEqual(['replaying', false, 3]);
  });

  it('a replay of no moves is over at once', () => {
    expect(run(setup, [{ type: 'replayStart', source: 'own', moves: [] }], { replayAnytime: true }).status).toBe('replayed');
  });

  it('a drag that arrives while nothing can be turned is put back in the view', () => {
    const replaying = run(setup, [{ type: 'replayStart', source: 'reference', moves: solution }], { replayAnytime: true });
    const state = run(setup, [move('R', true)], { replayAnytime: true }, replaying);
    expect(state.transition).toEqual({ kind: 'jump', seq: replaying.transition.seq + 1 });
    expect(sameState(state.state, replaying.state)).toBe(true);
    // A button press in the same moment is simply ignored.
    expect(run(setup, [move('R')], { replayAnytime: true }, replaying)).toBe(replaying);
  });

  it('a solve after the solution was seen says so', () => {
    const state = run(setup, [{ type: 'solutionViewed' }, move('2F'), move("U'"), move("Rw'")]);
    expect(state.result).toEqual({ moves: 3, timeMs: 2000, solutionViewed: true });
  });
});

describe('buildPuzzleAttempt', () => {
  const problem = { id: 'a-4x4-problem', puzzle: '4x4' };

  it('is null before the first turn', () => {
    expect(buildPuzzleAttempt(problem, setup, notation, initialPuzzleSession(setup))).toBeNull();
  });

  it('records every turn in the puzzle\'s notation, with its time', () => {
    const state = run(setup, [move('2F'), move('x'), { type: 'undo' }, move("U'")]);
    expect(buildPuzzleAttempt(problem, setup, notation, state)).toEqual({
      problemId: 'a-4x4-problem',
      puzzle: '4x4',
      startedAt: new Date(1000).toISOString(),
      moves: [
        { move: '2F', t: 0 },
        { move: 'x', t: 1000 },
        { move: "x'", t: 2000 },
        { move: "U'", t: 3000 },
      ],
      solved: false,
      moveCount: 2,
      timeMs: 3000,
      solutionViewed: false,
    });
  });

  it('a solved attempt carries its result', () => {
    const state = run(setup, [{ type: 'solutionViewed' }, move('2F'), move("U'"), move("Rw'")]);
    expect(buildPuzzleAttempt(problem, setup, notation, state)).toMatchObject({ solved: true, moveCount: 3, timeMs: 2000, solutionViewed: true });
  });
});
