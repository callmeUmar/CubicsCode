/**
 * The state of one attempt at a problem, as a pure reducer: the cube, every
 * move made, the timer and whether the goal has been reached. No React or
 * rendering in here, so it can be tested directly.
 *
 * An attempt begins with its first move and ends when the goal is reached or
 * the user resets. Every turn is recorded with its time, including the turns
 * that Undo makes. Nothing is ever removed from the record.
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
import type { ResolvedProblem } from '../problems';

/**
 * What a session needs to know about the cube it runs: where it starts, what
 * counts as done, and the rules on moves. A resolved match problem has all of
 * it; anything else that only wants a cube to play a sequence on can supply it too.
 */
export type SessionProblem = Pick<ResolvedProblem, 'start' | 'goal' | 'mask' | 'constraints'>;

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
}

export interface SessionState {
  readonly cube: CubeState;
  /** Every turn of this attempt in the order it was made, undo turns included. */
  readonly moves: readonly TimedMove[];
  /** The turns Undo can still take back, most recent last. */
  readonly undoStack: readonly Move[];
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
  | { readonly type: 'replayStart'; readonly source: ReplaySource; readonly moves: readonly Move[] }
  | { readonly type: 'replayStep' };

export function initialSession(problem: SessionProblem, seq = 0, solutionViewed = false): SessionState {
  return {
    cube: problem.start,
    moves: [],
    undoStack: [],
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

/** What the move counter shows for this attempt. */
export function moveCount(state: SessionState): number {
  return state.result ? state.result.moves : countMoves(state.moves.map((m) => m.move));
}

export function createSessionReducer(problem: SessionProblem, options: SessionOptions = {}) {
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
  ): SessionState {
    const judgement = judgeMove(
      state.moves.map((m) => m.move),
      turn,
      problem.constraints,
    );
    if (!judgement.accepted) {
      return { ...state, rejected: { face: judgement.face, seq: (state.rejected?.seq ?? 0) + 1 } };
    }

    const cube = applyMove(state.cube, turn);
    const startedAt = state.startedAt ?? now;
    const moves = [...state.moves, { move: turn, t: now - startedAt }];
    // Reaching the goal with too many moves does not count as solving it.
    const solved = !judgement.overLimit && matchesGoal(cube, problem.goal, problem.mask);
    return {
      ...state,
      cube,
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

  return function reduce(state: SessionState, action: SessionAction): SessionState {
    switch (action.type) {
      case 'move': {
        if (!canMove(state)) return state;
        return afterTurn(state, action.move, [...state.undoStack, action.move], action.now, action.move.turns !== 2);
      }
      case 'double': {
        const last = state.moves[state.moves.length - 1]?.move;
        if (!canMove(state) || !state.canDouble || !last) return state;
        return afterTurn(state, last, [...state.undoStack, last], action.now, false);
      }
      case 'undo': {
        const last = state.undoStack[state.undoStack.length - 1];
        if (!canMove(state) || !last) return state;
        return afterTurn(state, invertMove(last), state.undoStack.slice(0, -1), action.now, false);
      }
      case 'reset':
        return initialSession(problem, state.transition.seq + 1, state.solutionViewed);
      case 'solutionViewed':
        return state.solutionViewed ? state : { ...state, solutionViewed: true };
      case 'replayStart':
        if (state.result === null && !options.replayAnytime) return state;
        return {
          ...state,
          cube: problem.start,
          status: action.moves.length === 0 ? 'replayed' : 'replaying',
          canDouble: false,
          solutionViewed: state.solutionViewed || action.source === 'reference',
          replay: { source: action.source, moves: action.moves, index: 0 },
          transition: { seq: state.transition.seq + 1, kind: 'jump' },
        };
      case 'replayStep': {
        if (state.status !== 'replaying' || !state.replay) return state;
        const move = state.replay.moves[state.replay.index];
        const index = state.replay.index + 1;
        return {
          ...state,
          cube: applyMove(state.cube, move),
          replay: { ...state.replay, index },
          status: index === state.replay.moves.length ? 'replayed' : 'replaying',
          transition: { seq: state.transition.seq + 1, kind: 'turn', move },
        };
      }
    }
  };
}
