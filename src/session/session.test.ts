import { describe, expect, it } from 'vitest';
import { applyMoves, formatMoves, matchesGoal, parseMoves, simplifyMoves, type Move } from '../engine';
import { PROBLEMS, getProblem, resolveProblem } from '../problems';
import { buildAttempt } from './attempt';
import { createSessionReducer, initialSession, moveCount, type SessionAction, type SessionState } from './session';

/** The session actions that need a timestamp, written without one; `play` fills it in. */
type Step = string | 'undo' | 'double' | SessionAction;

/** Plays moves and actions against a problem, 500 ms apart, starting at `startTime`. */
function play(id: string, steps: Step[], startTime = 1000) {
  const problem = resolveProblem(getProblem(id)!);
  const reduce = createSessionReducer(problem);
  let now = startTime;
  let state: SessionState = initialSession(problem);
  const tick = (action: SessionAction) => {
    state = reduce(state, action);
    now += 500;
  };
  for (const step of steps) {
    if (step === 'undo' || step === 'double') tick({ type: step, now });
    else if (typeof step !== 'string') state = reduce(state, step);
    else for (const move of parseMoves(step)) tick({ type: 'move', move, now });
  }
  return { state, problem, reduce, now };
}

const move = (notation: string): Move => parseMoves(notation)[0];
const recorded = (state: SessionState) => formatMoves(state.moves.map((m) => m.move));

describe('session', () => {
  it('starts at the problem start with no moves and no timer', () => {
    const { state, problem } = play('undo-the-trigger', []);
    expect(state.cube).toEqual(problem.start);
    expect(state.status).toBe('ready');
    expect(state.startedAt).toBeNull();
    expect(state.moves).toEqual([]);
    expect(moveCount(state)).toBe(0);
  });

  it('starts the timer on the first move and records every move with its time', () => {
    const { state } = play('undo-the-trigger', ['U R']);
    expect(state.status).toBe('playing');
    expect(state.startedAt).toBe(1000);
    expect(state.moves).toEqual([
      { move: move('U'), t: 0 },
      { move: move('R'), t: 500 },
    ]);
    expect(moveCount(state)).toBe(2);
    expect(state.transition).toEqual({ seq: 2, kind: 'turn', move: move('R') });
  });

  it('detects the goal, records the result and locks further moves', () => {
    const { state, reduce } = play('undo-the-trigger', ["U R U' R'"]);
    expect(state.status).toBe('solved');
    expect(state.result).toEqual({ moves: 4, timeMs: 1500, solutionViewed: false });
    expect(reduce(state, { type: 'move', move: move('R'), now: 9999 })).toBe(state);
    expect(reduce(state, { type: 'undo', now: 9999 })).toBe(state);
    expect(reduce(state, { type: 'double', now: 9999 })).toBe(state);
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
    // "D D'" is one visit to the bottom face, so it counts as one move.
    const { state } = play('white-cross', ["D B' R2 F2 D D' L'"]);
    expect(state.status).toBe('solved');
    expect(state.moves).toHaveLength(7);
    expect(state.result?.moves).toBe(6);
  });
});

describe('move counter', () => {
  it('counts a run of turns of the same face once', () => {
    expect(moveCount(play('the-full-solve', ['R R']).state)).toBe(1);
    expect(moveCount(play('the-full-solve', ['R U R']).state)).toBe(3);
    expect(moveCount(play('the-full-solve', ['R2 R']).state)).toBe(1);
    expect(moveCount(play('the-full-solve', ["R R' R"]).state)).toBe(1);
  });

  it('the result uses the same count', () => {
    // One Twist Away is solved by R'. Getting there as R R R is still one move.
    const { state } = play('one-twist-away', ['R R R']);
    expect(state.status).toBe('solved');
    expect(state.result?.moves).toBe(1);
    expect(recorded(state)).toBe('R R R');
  });
});

describe('undo', () => {
  it('takes back the last turn by making its inverse, which is recorded', () => {
    const { state, problem } = play('the-full-solve', ['U F', 'undo']);
    expect(state.cube).toEqual(applyMoves(problem.start, 'U'));
    expect(recorded(state)).toBe("U F F'");
    expect(state.moves[2].t).toBe(1000);
    expect(state.transition).toMatchObject({ kind: 'turn', move: move("F'") });
  });

  it('undoing twice takes back two turns, not the undo itself', () => {
    const { state, problem } = play('the-full-solve', ['U F', 'undo', 'undo']);
    expect(state.cube).toEqual(problem.start);
    expect(recorded(state)).toBe("U F F' U'");
    expect(state.undoStack).toEqual([]);
    // Nothing left to take back.
    const { reduce } = play('the-full-solve', []);
    expect(reduce(state, { type: 'undo', now: 5000 })).toBe(state);
  });

  it('counts: the counter never goes back down', () => {
    // U, then F and its undo (one visit to F), then the undo of U.
    expect(moveCount(play('the-full-solve', ['U F', 'undo', 'undo']).state)).toBe(3);
    // A turn and its immediate undo are one run of the same face.
    expect(moveCount(play('the-full-solve', ['R', 'undo']).state)).toBe(1);
    expect(moveCount(play('the-full-solve', ['U R', 'undo', 'L']).state)).toBe(3);
  });

  it('keeps the timer running and does not start a new attempt', () => {
    const { state } = play('the-full-solve', ['U', 'undo']);
    expect(state.startedAt).toBe(1000);
    expect(state.status).toBe('playing');
  });

  it('simplifying the record gives the turns that were kept', () => {
    const { state } = play('the-full-solve', ['U R F', 'undo', 'undo', "L'"]);
    expect(formatMoves(simplifyMoves(state.moves.map((m) => m.move)))).toBe("U L'");
    expect(formatMoves(state.undoStack)).toBe("U L'");
  });
});

describe('the "2" key', () => {
  it('repeats the quarter turn just made, giving a half turn that counts once', () => {
    const { state, problem } = play('checkerboard', ['R', 'double', "L'", 'double']);
    expect(recorded(state)).toBe("R R L' L'");
    expect(moveCount(state)).toBe(2);
    expect(state.cube).toEqual(applyMoves(problem.start, 'R2 L2'));
  });

  it('works only once, only right after a quarter turn, and not after an undo', () => {
    const { state: again, reduce } = play('checkerboard', ['R', 'double']);
    expect(reduce(again, { type: 'double', now: 2500 })).toBe(again);
    const { state: afterHalf } = play('checkerboard', ['R2']);
    expect(reduce(afterHalf, { type: 'double', now: 2500 })).toBe(afterHalf);
    const { state: undone } = play('checkerboard', ['U R', 'undo']);
    expect(reduce(undone, { type: 'double', now: 2500 })).toBe(undone);
    const { state: fresh } = play('checkerboard', []);
    expect(reduce(fresh, { type: 'double', now: 2500 })).toBe(fresh);
  });

  it('typing the checkerboard with letters and "2" solves it in 6 moves', () => {
    const steps: Step[] = [];
    for (const face of ['R', 'L', 'U', 'D', 'F', 'B']) steps.push(face, 'double');
    const { state } = play('checkerboard', steps);
    expect(state.status).toBe('solved');
    expect(state.moves).toHaveLength(12);
    expect(state.result?.moves).toBe(6);
  });
});

describe('reset', () => {
  it('returns to the start and begins a new attempt with an empty record', () => {
    const { state, problem } = play('undo-the-trigger', ["U R U' R'", { type: 'reset' }]);
    expect(state.cube).toEqual(problem.start);
    expect(state).toMatchObject({ status: 'ready', startedAt: null, result: null, moves: [], undoStack: [], replay: null });
    expect(state.transition.kind).toBe('jump');
  });

  it('the new attempt has its own clock', () => {
    const { state } = play('undo-the-trigger', ['U R', { type: 'reset' }, 'F']);
    expect(state.startedAt).toBe(2000);
    expect(state.moves).toEqual([{ move: move('F'), t: 0 }]);
  });
});

describe('replay', () => {
  const SUNE = "R U R' U R U2 R'";

  it('plays the reference solution from the start, one move per step', () => {
    const { state: solved, problem, reduce } = play('the-sune', [SUNE]);
    let state = reduce(solved, { type: 'replayStart', source: 'reference', moves: problem.reference });
    expect(state.cube).toEqual(problem.start);
    expect(state.status).toBe('replaying');
    expect(state.replay).toEqual({ source: 'reference', moves: problem.reference, index: 0 });
    for (let i = 0; i < 7; i++) state = reduce(state, { type: 'replayStep' });
    expect(state.status).toBe('replayed');
    expect(state.replay?.index).toBe(7);
    expect(matchesGoal(state.cube, problem.goal, problem.mask)).toBe(true);
    expect(reduce(state, { type: 'replayStep' })).toBe(state);
  });

  it("plays the user's own moves, raw or simplified, and ends on the goal", () => {
    // A solve with a wasted turn and an undo in it.
    const { state: solved, problem, reduce } = play('undo-the-trigger', ['D', 'undo', "U R U' R'"]);
    const raw = solved.moves.map((m) => m.move);
    expect(formatMoves(raw)).toBe("D D' U R U' R'");
    for (const moves of [raw, simplifyMoves(raw)]) {
      let state = reduce(solved, { type: 'replayStart', source: 'own', moves });
      expect(state.cube).toEqual(problem.start);
      while (state.status === 'replaying') state = reduce(state, { type: 'replayStep' });
      expect(state.replay?.index).toBe(moves.length);
      expect(matchesGoal(state.cube, problem.goal, problem.mask)).toBe(true);
    }
  });

  it('leaves the recorded attempt and its result untouched', () => {
    const { state: solved, problem, reduce } = play('the-sune', [SUNE]);
    let state = reduce(solved, { type: 'replayStart', source: 'own', moves: solved.moves.map((m) => m.move) });
    state = reduce(state, { type: 'replayStep' });
    expect(state.moves).toBe(solved.moves);
    expect(state.result).toBe(solved.result);
    expect(problem.reference).toHaveLength(7);
  });

  it('locks input while it runs and afterwards, until reset', () => {
    const { state: solved, problem, reduce } = play('the-sune', [SUNE]);
    let state = reduce(solved, { type: 'replayStart', source: 'reference', moves: problem.reference });
    expect(reduce(state, { type: 'move', move: move('R'), now: 9999 })).toBe(state);
    while (state.status === 'replaying') state = reduce(state, { type: 'replayStep' });
    expect(reduce(state, { type: 'move', move: move('R'), now: 9999 })).toBe(state);
    expect(reduce(state, { type: 'reset' }).status).toBe('ready');
  });

  it('is not available before solving', () => {
    const { state, problem, reduce } = play('the-sune', ['R']);
    expect(reduce(state, { type: 'replayStart', source: 'reference', moves: problem.reference })).toBe(state);
    expect(reduce(state, { type: 'replayStart', source: 'own', moves: [move('R')] })).toBe(state);
  });
});

describe('whether the reference solution was viewed', () => {
  it('a solve with no help is recorded as not viewed', () => {
    const { state } = play('undo-the-trigger', ["U R U' R'"]);
    expect(state.result?.solutionViewed).toBe(false);
  });

  it('viewing it before the goal marks the solve', () => {
    const { state } = play('undo-the-trigger', ['U', { type: 'solutionViewed' }, "R U' R'"]);
    expect(state.result?.solutionViewed).toBe(true);
  });

  it('viewing it after the goal does not change that solve, but marks the next attempt', () => {
    const { state: solved, problem, reduce } = play('undo-the-trigger', ["U R U' R'"]);
    let state = reduce(solved, { type: 'replayStart', source: 'reference', moves: problem.reference });
    expect(state.result?.solutionViewed).toBe(false);
    expect(state.solutionViewed).toBe(true);

    state = reduce(state, { type: 'reset' });
    expect(state.solutionViewed).toBe(true);
    let now = 20000;
    for (const m of parseMoves("U R U' R'")) state = reduce(state, { type: 'move', move: m, now: (now += 100) });
    expect(state.result?.solutionViewed).toBe(true);
  });

  it("replaying your own moves does not count as viewing the solution", () => {
    const { state: solved, reduce } = play('undo-the-trigger', ["U R U' R'"]);
    const state = reduce(solved, { type: 'replayStart', source: 'own', moves: solved.moves.map((m) => m.move) });
    expect(state.solutionViewed).toBe(false);
  });
});

describe('buildAttempt', () => {
  const problemOf = (id: string) => getProblem(id)!;

  it('is null before the first move', () => {
    expect(buildAttempt(problemOf('one-twist-away'), play('one-twist-away', []).state)).toBeNull();
  });

  it('a solved attempt, in the shape a submission would have', () => {
    const { state } = play('undo-the-trigger', ['D', 'undo', "U R U' R'"], Date.UTC(2026, 9, 8, 12, 0, 0));
    expect(buildAttempt(problemOf('undo-the-trigger'), state)).toEqual({
      problemId: 'undo-the-trigger',
      puzzle: '3x3',
      startedAt: '2026-10-08T12:00:00.000Z',
      moves: [
        { move: 'D', t: 0 },
        { move: "D'", t: 500 },
        { move: 'U', t: 1000 },
        { move: 'R', t: 1500 },
        { move: "U'", t: 2000 },
        { move: "R'", t: 2500 },
      ],
      solved: true,
      moveCount: 5,
      timeMs: 2500,
      solutionViewed: false,
    });
  });

  it('an abandoned attempt is unsolved, timed to its last move', () => {
    const { state } = play('the-full-solve', ['R U', { type: 'solutionViewed' }, 'F']);
    expect(buildAttempt(problemOf('the-full-solve'), state)).toMatchObject({
      solved: false,
      moveCount: 3,
      timeMs: 1000,
      solutionViewed: true,
    });
  });
});
