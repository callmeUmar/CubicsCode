import { describe, expect, it } from 'vitest';
import { applyMoves, crossMask, formatMoves, fullMask, isSolved, parseMoves, solvedState, type Move } from '../engine';
import { getMatchProblem, resolveProblem, toPlayable, type PlaySetup } from '../problems';
import { sampleChain, sampleMulti } from '../dev/samples';
import { buildAttempt } from './attempt';
import { createSessionReducer, initialSession, moveCount, toSetup, type SessionProblem, type SessionState } from './session';

const solved = solvedState();
const EVERY = fullMask();
const after = (moves: string) => applyMoves(solved, moves);
const whole = (goal: ReturnType<typeof solvedState>) => ({ goal, mask: EVERY });

/** Play a sequence from the start, 100 ms apart. */
function play(problem: SessionProblem, moves: string, options?: { replayAnytime?: boolean }) {
  const reduce = createSessionReducer(problem, options);
  let state: SessionState = initialSession(problem);
  let now = 1000;
  const make = (sequence: string) => {
    for (const move of parseMoves(sequence)) {
      state = reduce(state, { type: 'move', move, now });
      now += 100;
    }
    return state;
  };
  make(moves);
  return {
    get state() {
      return state;
    },
    make,
    dispatch: (action: Parameters<typeof reduce>[1]) => (state = reduce(state, action)),
    tick: () => (now += 100),
    now: () => now,
  };
}

const twins = toPlayable(sampleMulti)!.setup;
const stages = toPlayable(sampleChain)!.setup;

describe('toSetup', () => {
  it('one cube with one goal is one start and one stage', () => {
    const resolved = resolveProblem(getMatchProblem('undo-the-trigger')!);
    expect(toSetup(resolved)).toEqual({
      starts: [resolved.start],
      stages: [{ goals: [{ goal: resolved.goal, mask: resolved.mask }] }],
      constraints: undefined,
    });
  });

  it('the general form is taken as it is', () => {
    expect(toSetup(twins)).toBe(twins);
    expect([twins.starts.length, twins.stages.length, stages.starts.length, stages.stages.length]).toEqual([2, 1, 1, 3]);
  });
});

describe('several cubes turned together', () => {
  it('starts with every cube at its own start, and the first one as "the cube"', () => {
    const { state } = play(twins, '');
    expect(state.cubes).toEqual(twins.starts);
    expect(state.cube).toEqual(twins.starts[0]);
    expect([state.stage, state.status, state.result]).toEqual([0, 'ready', null]);
  });

  it('every turn is made on every cube', () => {
    const { state } = play(twins, 'R U');
    expect(state.cubes).toEqual(twins.starts.map((start) => applyMoves(start, 'R U')));
    expect(state.cube).toEqual(state.cubes[0]);
    expect(moveCount(state)).toBe(2);
    expect(state.status).toBe('playing');
  });

  it('is solved when every cube matches its goal at the same moment, and records no stage', () => {
    const { state } = play(twins, "R U F'");
    expect([state.status, state.stage]).toEqual(['solved', 1]);
    expect(state.result).toEqual({ moves: 3, timeMs: 200, solutionViewed: false });
    expect(isSolved(state.cubes[0])).toBe(true);
    expect(state.cubes[1]).toEqual(after("R U F'"));
    expect(state.moves.every((timed) => timed.stage === undefined)).toBe(true);
    expect(buildAttempt(sampleMulti, state)).toMatchObject({ problemId: 'sample-multi', solved: true, moveCount: 3 });
    expect(buildAttempt(sampleMulti, state)!.moves).toEqual([
      { move: 'R', t: 0 },
      { move: 'U', t: 100 },
      { move: "F'", t: 200 },
    ]);
  });

  it('one cube at its goal is not enough, and neither is each cube in turn', () => {
    // The first cube needs R to be solved. The second needs R U to make its picture.
    const setup: PlaySetup = {
      starts: [after("R'"), solved],
      stages: [{ goals: [whole(solved), whole(after('R U'))] }],
      constraints: undefined,
    };
    const game = play(setup, 'R');
    expect(isSolved(game.state.cubes[0])).toBe(true);
    expect([game.state.status, game.state.stage, game.state.result]).toEqual(['playing', 0, null]);
    game.make('U');
    expect(game.state.cubes[1]).toEqual(after('R U'));
    expect(isSolved(game.state.cubes[0])).toBe(false);
    expect([game.state.status, game.state.stage]).toEqual(['playing', 0]);
  });

  it('undo, reset and the half-turn key act on every cube', () => {
    const game = play(twins, 'R U');
    game.dispatch({ type: 'undo', now: game.now() });
    expect(game.state.cubes).toEqual(twins.starts.map((start) => applyMoves(start, "R U U'")));
    game.dispatch({ type: 'reset' });
    expect(game.state.cubes).toEqual(twins.starts);
    expect([game.state.moves, game.state.stage, game.state.status]).toEqual([[], 0, 'ready']);
    game.make('F');
    game.dispatch({ type: 'double', now: game.now() });
    expect(game.state.cubes).toEqual(twins.starts.map((start) => applyMoves(start, 'F2')));
    expect(moveCount(game.state)).toBe(1);
  });

  it('a turn the rules refuse turns no cube', () => {
    const game = play({ ...twins, constraints: { allowedMoves: ['R', 'U'] } }, 'R F');
    expect(game.state.cubes).toEqual(twins.starts.map((start) => applyMoves(start, 'R')));
    expect(game.state.rejected?.face).toBe('F');
    expect(moveCount(game.state)).toBe(1);
  });

  it('a replay starts every cube again and plays the moves on all of them', () => {
    const game = play(twins, "R U F'");
    const moves: Move[] = parseMoves("R U F'");
    game.dispatch({ type: 'replayStart', source: 'own', moves });
    expect([game.state.status, game.state.cubes]).toEqual(['replaying', twins.starts]);
    game.dispatch({ type: 'replayStep' });
    expect(game.state.cubes).toEqual(twins.starts.map((start) => applyMoves(start, 'R')));
    game.dispatch({ type: 'replayStep' });
    game.dispatch({ type: 'replayStep' });
    expect(game.state.status).toBe('replayed');
    expect(isSolved(game.state.cubes[0])).toBe(true);
    // The result of the solve is still there, and the stage count is untouched.
    expect([game.state.result?.moves, game.state.stage]).toEqual([3, 1]);
  });
});

describe('one cube taken through several stages', () => {
  const [cross, layer, rest] = sampleChain.referenceSolutions;

  it('starts at stage 0 with nothing done', () => {
    const { state } = play(stages, '');
    expect([state.stage, state.status, state.cubes.length]).toEqual([0, 'ready', 1]);
  });

  it('a stage is done the first time its goal is met, and the next one carries on from there', () => {
    const game = play(stages, cross);
    expect([game.state.stage, game.state.status, game.state.result]).toEqual([1, 'playing', null]);
    game.make("R U");
    expect(game.state.stage).toBe(1);
    game.make("R'");
    expect([game.state.stage, game.state.status]).toEqual([2, 'playing']);
    game.make(rest);
    expect([game.state.stage, game.state.status]).toEqual([3, 'solved']);
    expect(isSolved(game.state.cube)).toBe(true);
    // The score is the number of moves over all the stages.
    expect(game.state.result).toMatchObject({ moves: 11 });
    expect(moveCount(game.state)).toBe(11);
    expect(parseMoves(`${cross} ${layer} ${rest}`)).toHaveLength(11);
  });

  it('every turn is recorded with the stage it was made in, the finishing turn included', () => {
    const { state } = play(stages, `${cross} ${layer} ${rest}`);
    expect(state.moves.map((timed) => timed.stage)).toEqual([0, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2]);
    const byStage = (stage: number) => formatMoves(state.moves.filter((timed) => timed.stage === stage).map((timed) => timed.move));
    expect([byStage(0), byStage(1), byStage(2)]).toEqual([cross, layer, rest]);
    const attempt = buildAttempt(sampleChain, state)!;
    expect(attempt).toMatchObject({ problemId: 'sample-chain', solved: true, moveCount: 11 });
    expect(attempt.moves[0]).toEqual({ move: "L'", t: 0, stage: 0 });
    expect(attempt.moves[4]).toEqual({ move: "L'", t: 400, stage: 2 });
  });

  it('a stage that is done stays done, even if its goal is broken again', () => {
    const game = play(stages, cross);
    game.dispatch({ type: 'undo', now: game.now() });
    // The cube is back where it started, with the cross broken, but stage 1 was done and stays done.
    expect(game.state.cube).toEqual(stages.starts[0]);
    expect([game.state.stage, game.state.status]).toEqual([1, 'playing']);
    // The turn that Undo made belongs to the stage that was current when it was made.
    expect(game.state.moves.map((timed) => timed.stage)).toEqual([0, 1]);
  });

  it('the last stage still has to be met for the attempt to be solved', () => {
    // Skip making the layer properly: go straight for the rest. Nothing is solved.
    const { state } = play(stages, `${cross} ${rest}`);
    expect([state.stage, state.status, state.result]).toEqual([1, 'playing', null]);
  });

  it('one turn can finish several stages at once', () => {
    // One turn from solved: that turn makes the cross and the whole cube together.
    const setup: PlaySetup = {
      starts: [after("R'")],
      stages: [{ goals: [{ goal: solved, mask: crossMask('D') }] }, { goals: [whole(solved)] }],
      constraints: undefined,
    };
    const { state } = play(setup, 'R');
    expect([state.stage, state.status, state.result?.moves]).toEqual([2, 'solved', 1]);
    expect(state.moves.map((timed) => timed.stage)).toEqual([0]);
  });

  it('a later goal met early does not count until the stages before it are done', () => {
    // Stage 1 wants the cube as R leaves it; stage 2 wants it solved. The cube starts one turn (U) from solved.
    const setup: PlaySetup = {
      starts: [after('U')],
      stages: [{ goals: [whole(after('R'))] }, { goals: [whole(solved)] }],
      constraints: undefined,
    };
    const game = play(setup, "U'");
    expect(isSolved(game.state.cube)).toBe(true);
    expect([game.state.stage, game.state.status]).toEqual([0, 'playing']);
    game.make('R');
    expect([game.state.stage, game.state.status]).toEqual([1, 'playing']);
    game.make("R'");
    // Three turns, counted as two moves: R and then R' are one visit to the right face.
    expect([game.state.stage, game.state.status, game.state.result?.moves]).toEqual([2, 'solved', 2]);
    expect(game.state.moves).toHaveLength(3);
  });

  it('the move limit is on the whole attempt: a stage reached too late does not count', () => {
    const setup: PlaySetup = {
      starts: [after("U' R'")],
      stages: [{ goals: [whole(after("U'"))] }, { goals: [whole(solved)] }],
      constraints: { maxMoves: 1 },
    };
    const game = play(setup, 'R');
    expect([game.state.stage, game.state.status]).toEqual([1, 'playing']);
    game.make('U');
    expect(isSolved(game.state.cube)).toBe(true);
    expect([game.state.stage, game.state.status, game.state.result]).toEqual([1, 'limit', null]);
  });

  it('reset goes back to stage 0; a replay leaves the stages and the result alone', () => {
    const game = play(stages, `${cross} ${layer} ${rest}`);
    game.dispatch({ type: 'replayStart', source: 'reference', moves: parseMoves(`${cross} ${layer} ${rest}`) });
    expect(game.state.cube).toEqual(stages.starts[0]);
    for (let i = 0; i < 11; i++) game.dispatch({ type: 'replayStep' });
    expect([game.state.status, game.state.stage, game.state.result?.moves]).toEqual(['replayed', 3, 11]);
    expect(isSolved(game.state.cube)).toBe(true);
    game.dispatch({ type: 'reset' });
    expect([game.state.stage, game.state.status, game.state.result, game.state.moves]).toEqual([0, 'ready', null, []]);
    expect(game.state.cube).toEqual(stages.starts[0]);
  });
});
