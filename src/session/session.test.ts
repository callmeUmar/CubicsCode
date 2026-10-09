import { describe, expect, it } from 'vitest';
import { applyMoves, formatMoves, matchesGoal, parseMoves, simplifyMoves, type Move } from '../engine';
import { MATCH_PROBLEMS, getMatchProblem, resolveProblem, type MatchProblem } from '../problems';
import { buildAttempt } from './attempt';
import { createSessionReducer, initialSession, moveCount, type SessionAction, type SessionState } from './session';

/** The session actions that need a timestamp, written without one; `play` fills it in. */
type Step = string | 'undo' | 'double' | SessionAction;

/**
 * Plays moves and actions against a problem, 500 ms apart, starting at `startTime`.
 * `changes` alters the problem first, for example to give it constraints.
 */
function play(id: string, steps: Step[], startTime = 1000, changes: Partial<MatchProblem> = {}) {
  const problem = resolveProblem({ ...getMatchProblem(id)!, ...changes });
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
    for (const p of MATCH_PROBLEMS) {
      const { state } = play(p.id, [p.referenceSolution]);
      expect(state.status).toBe('solved');
      expect(state.result?.moves).toBe(p.bestKnownMoves);
    }
  });

  it('accepts a masked goal reached a different way', () => {
    // The white cross on the bottom can be finished with extra top-layer turns in between.
    // "U U'" is one visit to the top face, so it counts as one move.
    const { state } = play('white-cross', ["U B' L2 F2 U U' R'"]);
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
  const problemOf = (id: string) => getMatchProblem(id)!;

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

describe('constraints: allowed faces', () => {
  const onlyRU = { constraints: { allowedMoves: ['R', 'U'] } } as const;

  it('a turn of a face that is not allowed does not happen and is not recorded', () => {
    const { state, problem } = play('undo-the-trigger', ['F'], 1000, onlyRU);
    expect(state.cube).toEqual(problem.start);
    expect(state.moves).toEqual([]);
    expect(state.status).toBe('ready');
    expect(state.startedAt).toBeNull();
    expect(state.rejected).toEqual({ face: 'F', seq: 1 });
  });

  it('refusals are numbered, and an accepted turn clears the notice', () => {
    const { state: twice } = play('undo-the-trigger', ["F L'"], 1000, onlyRU);
    expect(twice.rejected).toEqual({ face: 'L', seq: 2 });
    const { state: after } = play('undo-the-trigger', ['F U'], 1000, onlyRU);
    expect(after.rejected).toBeNull();
    expect(recorded(after)).toBe('U');
  });

  it('the problem can still be solved with the allowed faces', () => {
    const { state } = play('undo-the-trigger', ["U F R B2 U' R'"], 1000, onlyRU);
    expect(state.status).toBe('solved');
    expect(recorded(state)).toBe("U R U' R'");
    expect(state.result?.moves).toBe(4);
  });

  it('with no constraints nothing is refused', () => {
    const { state } = play('undo-the-trigger', ['F']);
    expect(state.rejected).toBeNull();
    expect(recorded(state)).toBe('F');
  });
});

describe('constraints: move limit', () => {
  const max4 = { constraints: { maxMoves: 4 } } as const;

  it('solving within the limit is a normal solve', () => {
    const { state } = play('undo-the-trigger', ["U R U' R'"], 1000, max4);
    expect(state.status).toBe('solved');
    expect(state.result?.moves).toBe(4);
  });

  it('passing the limit ends the attempt, with the turn made and recorded', () => {
    const { state, problem, reduce } = play('undo-the-trigger', ['F B L D U'], 1000, max4);
    expect(state.status).toBe('limit');
    expect(state.result).toBeNull();
    expect(recorded(state)).toBe('F B L D U');
    expect(moveCount(state)).toBe(5);
    expect(state.cube).toEqual(applyMoves(problem.start, 'F B L D U'));
    // Input is locked until reset.
    expect(reduce(state, { type: 'move', move: move('R'), now: 9999 })).toBe(state);
    expect(reduce(state, { type: 'undo', now: 9999 })).toBe(state);
    expect(reduce(state, { type: 'reset' }).status).toBe('ready');
  });

  it('turning the same face again at the limit does not end the attempt', () => {
    const { state } = play('undo-the-trigger', ['F B L D D D'], 1000, max4);
    expect(state.status).toBe('playing');
    expect(moveCount(state)).toBe(4);
  });

  it('reaching the goal one move too late is not a solve', () => {
    // Five moves: a wasted D D' pair of visits would be one move, so waste two different faces.
    const { state } = play('undo-the-trigger', ["D D' U R U' R'"], 1000, max4);
    expect(state.status).toBe('limit');
    expect(state.result).toBeNull();
  });

  it('an undo that passes the limit ends the attempt too', () => {
    // Four moves, then the first undo joins the last visit (D D'), which is still four...
    const { state: oneUndo } = play('undo-the-trigger', ['F B L D', 'undo'], 1000, max4);
    expect(oneUndo.status).toBe('playing');
    expect(moveCount(oneUndo)).toBe(4);
    // ...but the second undo turns a different face (L'), which makes five.
    const { state } = play('undo-the-trigger', ['F B L D', 'undo', 'undo'], 1000, max4);
    expect(recorded(state)).toBe("F B L D D' L'");
    expect(state.status).toBe('limit');
  });

  it('an attempt ended by the limit is stored as unsolved', () => {
    const { state } = play('undo-the-trigger', ['F B L D U'], 1000, max4);
    expect(buildAttempt(getMatchProblem('undo-the-trigger')!, state)).toMatchObject({ solved: false, moveCount: 5 });
  });
});

describe('replay before solving (review mode only)', () => {
  it('is refused by default and allowed with the replayAnytime option', () => {
    const problem = resolveProblem(getMatchProblem('the-sune')!);
    const fresh = initialSession(problem);
    const start = { type: 'replayStart', source: 'reference', moves: problem.reference } as const;
    expect(createSessionReducer(problem)(fresh, start)).toBe(fresh);

    const reduce = createSessionReducer(problem, { replayAnytime: true });
    let state = reduce(fresh, start);
    expect(state.status).toBe('replaying');
    while (state.status === 'replaying') state = reduce(state, { type: 'replayStep' });
    expect(matchesGoal(state.cube, problem.goal, problem.mask)).toBe(true);
    // Nothing was recorded as an attempt.
    expect(state.moves).toEqual([]);
    expect(state.result).toBeNull();
  });
});

describe('16. Fewer Than It Took: a real problem with a move limit', () => {
  it('is solved by its three-move reference, also when the half turn is made as two quarter turns', () => {
    expect(play('fewer-than-it-took', ["L' U2 B'"]).state.status).toBe('solved');
    const { state } = play('fewer-than-it-took', ["L' U U B'"]);
    expect(state.status).toBe('solved');
    expect(state.result?.moves).toBe(3);
  });

  it('undoing the six moves one by one runs into the limit', () => {
    const { state } = play('fewer-than-it-took', ["L' D U' D'"]);
    expect(state.status).toBe('limit');
    expect(moveCount(state)).toBe(4);
  });
});
