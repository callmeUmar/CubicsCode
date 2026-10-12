/**
 * The state of one attempt at a problem, as a pure reducer: the cube, every
 * move made, the timer and whether the goal has been reached. No React or
 * rendering in here, so it can be tested directly.
 *
 * An attempt begins with its first move and ends when the goal is reached or
 * the user resets. Every turn is recorded with its time, including the turns
 * that Undo makes. Nothing is ever removed from the record.
 *
 * In general an attempt has one or more cubes and one or more stages. The
 * cubes are either all turned by the same moves, or, with independent moves,
 * turned one at a time: a turn goes to the cube that is selected. A stage is done the first time every cube matches
 * what that stage asks of it; the next stage then starts from wherever the
 * cubes are, and a stage that is done stays done. The attempt is solved when
 * the last stage is done. The usual problem is one cube and one stage.
 */
import {
  applyMove,
  countMoves,
  invertMove,
  judgeMove,
  matchesGoal,
  type CubeState,
  type Face,
  type Move,
} from '../engine';
import type { PlaySetup, ResolvedProblem } from '../problems/resolve';

/** The general form of what a session runs: cubes turned together through stages. */
export type SessionSetup = PlaySetup;

/**
 * What a session can be started from: the general form, or simply one cube
 * with one goal, as a resolved match problem has it.
 */
export type SessionProblem = Pick<ResolvedProblem, 'start' | 'goal' | 'mask' | 'constraints'> | SessionSetup;

/** Any session problem in the general form. */
export function toSetup(problem: SessionProblem): SessionSetup {
  if ('starts' in problem) return problem;
  return {
    starts: [problem.start],
    stages: [{ goals: [{ goal: problem.goal, mask: problem.mask }] }],
    constraints: problem.constraints,
  };
}

export type SessionStatus =
  /** No move made yet; the timer has not started. */
  | 'ready'
  | 'playing'
  /** The goal was reached; input is locked until Reset. */
  | 'solved'
  /** The attempt used more moves than the problem allows; input is locked until Reset. */
  | 'limit'
  /** A sequence is being played back on the cube; input is locked. */
  | 'replaying'
  | 'replayed';

/**
 * How the cube got to its current state, so the 3D view knows whether to
 * animate a turn or simply redraw. `seq` changes on every transition.
 */
export type Transition =
  | { readonly seq: number; readonly kind: 'jump' }
  | { readonly seq: number; readonly kind: 'turn'; readonly move: Move };

/** One recorded turn of the attempt. */
export interface TimedMove {
  readonly move: Move;
  /** Milliseconds since the attempt's first move (which is at 0). */
  readonly t: number;
  /** In a problem with several stages: the stage the turn was made in, counting from 0. */
  readonly stage?: number;
  /** With independent moves: the cube the turn was made on, counting from 0. */
  readonly cube?: number;
}

export interface SolveSummary {
  /** The move counter when the goal was reached (see countMoves in the engine). */
  readonly moves: number;
  readonly timeMs: number;
  /** Whether the reference solution had been shown before the goal was reached. */
  readonly solutionViewed: boolean;
}

/** What is being played back: the problem's reference solution, or the user's own moves. */
export type ReplaySource = 'reference' | 'own';

export interface Replay {
  readonly source: ReplaySource;
  readonly moves: readonly Move[];
  /** How many of the moves have been played so far. */
  readonly index: number;
  /** With independent moves: the cube each move is made on. */
  readonly targets?: readonly number[];
}

export interface SessionState {
  /** The cube: the only one, the first of several turned together, or the selected one with independent moves. */
  readonly cube: CubeState;
  /** Every cube, in the problem's order. */
  readonly cubes: readonly CubeState[];
  /** With independent moves: which cube is selected, and so takes the next turn. Otherwise 0. */
  readonly active: number;
  /** How many stages are done. It never goes down, and equals the number of stages once the attempt is solved. */
  readonly stage: number;
  /** Every turn of this attempt in the order it was made, undo turns included. */
  readonly moves: readonly TimedMove[];
  /** The turns Undo can still take back, most recent last. */
  readonly undoStack: readonly Move[];
  /** With independent moves: the cube each of those turns was made on. */
  readonly undoTargets: readonly number[];
  readonly status: SessionStatus;
  /** Timestamp of the first move, or null before it. */
  readonly startedAt: number | null;
  readonly result: SolveSummary | null;
  /** True right after a quarter turn, when pressing "2" repeats it to make a half turn. */
  readonly canDouble: boolean;
  /**
   * True once the reference solution has been shown (last hint or "View
   * solution"). It survives Reset, so later attempts know they were assisted.
   */
  readonly solutionViewed: boolean;
  readonly replay: Replay | null;
  /**
   * The last turn that was refused because the problem does not allow that
   * face, or null once a turn has been made since. `seq` changes on every
   * refusal, so the same face refused twice is announced twice.
   */
  readonly rejected: { readonly face: Face; readonly seq: number } | null;
  readonly transition: Transition;
}

export interface SessionOptions {
  /**
   * Allow replays before the problem has been solved. The review page uses
   * this to play reference solutions; the problem page never sets it.
   */
  readonly replayAnytime?: boolean;
}

export type SessionAction =
  | { readonly type: 'move'; readonly move: Move; readonly now: number }
  /** Repeat the quarter turn just made, giving a half turn (R -> R R). */
  | { readonly type: 'double'; readonly now: number }
  /** Take back the last turn by making its inverse, which is recorded like any turn. */
  | { readonly type: 'undo'; readonly now: number }
  /** Abandon this attempt and start a new one from the problem's start. */
  | { readonly type: 'reset' }
  /** The reference solution has been shown to the user. */
  | { readonly type: 'solutionViewed' }
  /** With independent moves: select the cube that takes the next turn. */
  | { readonly type: 'select'; readonly cube: number }
  | {
      readonly type: 'replayStart';
      readonly source: ReplaySource;
      readonly moves: readonly Move[];
      /** With independent moves: the cube each move is made on. */
      readonly targets?: readonly number[];
    }
  | { readonly type: 'replayStep' };

export function initialSession(problem: SessionProblem, seq = 0, solutionViewed = false): SessionState {
  const { starts } = toSetup(problem);
  return {
    cube: starts[0],
    cubes: starts,
    active: 0,
    stage: 0,
    moves: [],
    undoStack: [],
    undoTargets: [],
    status: 'ready',
    startedAt: null,
    result: null,
    canDouble: false,
    solutionViewed,
    replay: null,
    rejected: null,
    transition: { seq, kind: 'jump' },
  };
}

export function canMove(state: SessionState): boolean {
  return state.status === 'ready' || state.status === 'playing';
}

/**
 * How many moves a record of turns counts as. Turns on different cubes are
 * counted cube by cube and added up: a run of turns of one face is one move
 * only while it stays on the same cube.
 */
function countTurns(moves: readonly TimedMove[]): number {
  const byCube = new Map<number, Move[]>();
  for (const { move, cube } of moves) {
    const key = cube ?? 0;
    byCube.set(key, [...(byCube.get(key) ?? []), move]);
  }
  let total = 0;
  for (const list of byCube.values()) total += countMoves(list);
  return total;
}

/** What the move counter shows for this attempt. */
export function moveCount(state: SessionState): number {
  return state.result ? state.result.moves : countTurns(state.moves);
}

export function createSessionReducer(problem: SessionProblem, options: SessionOptions = {}) {
  const setup = toSetup(problem);
  /** Whether turns are recorded with their stage: only when there is more than one. */
  const staged = setup.stages.length > 1;
  /** Whether every cube matches what a stage asks of it. */
  const stageMet = (cubes: readonly CubeState[], stage: number) =>
    setup.stages[stage].goals.every(({ goal, mask }, i) => matchesGoal(cubes[i], goal, mask));
  /** Whether a turn goes to one cube only, the selected one. */
  const independent = setup.mode === 'independent';

  /**
   * Put a turn to the judge. A refused turn changes nothing but the notice.
   * An accepted turn is made and recorded, and then either reaches the goal,
   * passes the move limit (which ends the attempt), or leaves play going.
   */
  function afterTurn(
    state: SessionState,
    turn: Move,
    undoStack: readonly Move[],
    now: number,
    canDouble: boolean,
    /** With independent moves: the cube the turn is made on, and the cubes of the turns Undo can take back. */
    target = state.active,
    undoTargets: readonly number[] = state.undoTargets,
  ): SessionState {
    const judgement = independent ? judgeOnOneCube(state, turn, target) : judgeMove(state.moves.map((m) => m.move), turn, setup.constraints);
    if (!judgement.accepted) {
      return { ...state, rejected: { face: judgement.face, seq: (state.rejected?.seq ?? 0) + 1 } };
    }

    const cubes = state.cubes.map((cube, i) => (independent && i !== target ? cube : applyMove(cube, turn)));
    const startedAt = state.startedAt ?? now;
    const timed: TimedMove = {
      move: turn,
      t: now - startedAt,
      ...(staged ? { stage: state.stage } : {}),
      ...(independent ? { cube: target } : {}),
    };
    const moves = [...state.moves, timed];
    // A turn can finish a stage, and with it any later stage whose goal happens to be met already.
    // Reaching a goal with too many moves does not count.
    let stage = state.stage;
    if (!judgement.overLimit) {
      while (stage < setup.stages.length && stageMet(cubes, stage)) stage++;
    }
    const solved = !judgement.overLimit && stage === setup.stages.length;
    return {
      ...state,
      cube: cubes[independent ? target : 0],
      cubes,
      active: independent ? target : state.active,
      undoTargets,
      stage,
      moves,
      undoStack,
      startedAt,
      status: judgement.overLimit ? 'limit' : solved ? 'solved' : 'playing',
      result: solved
        ? { moves: judgement.moveCount, timeMs: now - startedAt, solutionViewed: state.solutionViewed }
        : null,
      canDouble: canDouble && !solved && !judgement.overLimit,
      rejected: null,
      transition: { seq: state.transition.seq + 1, kind: 'turn', move: turn },
    };
  }

  /**
   * The judge for independent moves. A run of turns of one face is one move only
   * while it stays on one cube, so the count is this cube's count plus the others'.
   */
  function judgeOnOneCube(state: SessionState, turn: Move, target: number) {
    const onTarget = state.moves.filter((m) => m.cube === target).map((m) => m.move);
    const judgement = judgeMove(onTarget, turn, { allowedMoves: setup.constraints?.allowedMoves });
    if (!judgement.accepted) return judgement;
    const total = judgement.moveCount + countTurns(state.moves.filter((m) => m.cube !== target));
    const limit = setup.constraints?.maxMoves;
    return { ...judgement, moveCount: total, overLimit: limit !== undefined && total > limit };
  }

  return function reduce(state: SessionState, action: SessionAction): SessionState {
    switch (action.type) {
      case 'move': {
        if (!canMove(state)) return state;
        return afterTurn(
          state,
          action.move,
          [...state.undoStack, action.move],
          action.now,
          action.move.turns !== 2,
          state.active,
          [...state.undoTargets, state.active],
        );
      }
      case 'double': {
        const last = state.moves[state.moves.length - 1]?.move;
        if (!canMove(state) || !state.canDouble || !last) return state;
        return afterTurn(state, last, [...state.undoStack, last], action.now, false, state.active, [...state.undoTargets, state.active]);
      }
      case 'undo': {
        const last = state.undoStack[state.undoStack.length - 1];
        if (!canMove(state) || !last) return state;
        // With independent moves the turn is taken back on the cube it was made on, which becomes the selected one.
        const target = state.undoTargets[state.undoTargets.length - 1] ?? state.active;
        return afterTurn(state, invertMove(last), state.undoStack.slice(0, -1), action.now, false, target, state.undoTargets.slice(0, -1));
      }
      case 'select': {
        if (!independent || state.status === 'replaying') return state;
        if (!Number.isInteger(action.cube) || action.cube < 0 || action.cube >= state.cubes.length || action.cube === state.active) return state;
        return {
          ...state,
          active: action.cube,
          cube: state.cubes[action.cube],
          // "2" repeats the last turn, which was on another cube.
          canDouble: false,
          transition: { seq: state.transition.seq + 1, kind: 'jump' },
        };
      }
      case 'reset':
        return initialSession(setup, state.transition.seq + 1, state.solutionViewed);
      case 'solutionViewed':
        return state.solutionViewed ? state : { ...state, solutionViewed: true };
      case 'replayStart':
        if (state.result === null && !options.replayAnytime) return state;
        const first = independent ? (action.targets?.[0] ?? state.active) : 0;
        return {
          ...state,
          cube: setup.starts[first],
          cubes: setup.starts,
          active: independent ? first : state.active,
          status: action.moves.length === 0 ? 'replayed' : 'replaying',
          canDouble: false,
          solutionViewed: state.solutionViewed || action.source === 'reference',
          replay: independent
            ? { source: action.source, moves: action.moves, index: 0, targets: action.targets ?? action.moves.map(() => first) }
            : { source: action.source, moves: action.moves, index: 0 },
          transition: { seq: state.transition.seq + 1, kind: 'jump' },
        };
      case 'replayStep': {
        if (state.status !== 'replaying' || !state.replay) return state;
        const move = state.replay.moves[state.replay.index];
        const target = independent ? (state.replay.targets?.[state.replay.index] ?? state.active) : 0;
        // The next move is on another cube: show that cube first. The move itself is played on the next step.
        if (independent && target !== state.active) {
          return { ...state, active: target, cube: state.cubes[target], transition: { seq: state.transition.seq + 1, kind: 'jump' } };
        }
        const index = state.replay.index + 1;
        const cubes = state.cubes.map((cube, i) => (independent && i !== target ? cube : applyMove(cube, move)));
        return {
          ...state,
          cube: cubes[target],
          cubes,
          replay: { ...state.replay, index },
          status: index === state.replay.moves.length ? 'replayed' : 'replaying',
          transition: { seq: state.transition.seq + 1, kind: 'turn', move },
        };
      }
    }
  };
}
