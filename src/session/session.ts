/**
 * The state of one attempt at a problem, as a pure reducer: the cube, the move
 * history, the timer and whether the goal has been reached. No React or
 * rendering in here, so it can be tested directly.
 */
import { applyMove, invertMove, matchesGoal, type CubeState, type Move } from '../engine';
import type { ResolvedProblem } from '../problems';

export type SessionStatus =
  /** No move made yet; the timer has not started. */
  | 'ready'
  | 'playing'
  /** The goal was reached; input is locked until Reset. */
  | 'solved'
  /** The reference solution is being played back. */
  | 'replaying'
  | 'replayed';

/**
 * How the cube got to its current state, so the 3D view knows whether to
 * animate a turn or simply redraw. `seq` changes on every transition.
 */
export type Transition =
  | { readonly seq: number; readonly kind: 'jump' }
  | { readonly seq: number; readonly kind: 'turn'; readonly move: Move };

export interface SolveSummary {
  readonly moves: number;
  readonly timeMs: number;
}

export interface SessionState {
  readonly cube: CubeState;
  /** Moves made so far, after undos. Its length is the move count. */
  readonly history: readonly Move[];
  readonly status: SessionStatus;
  /** Timestamp of the first move, or null before it. */
  readonly startedAt: number | null;
  readonly result: SolveSummary | null;
  /** True right after a quarter turn, when pressing "2" can make it a half turn. */
  readonly canDouble: boolean;
  /** How many reference moves have been played back. */
  readonly replayIndex: number;
  readonly transition: Transition;
}

export type SessionAction =
  | { readonly type: 'move'; readonly move: Move; readonly now: number }
  /** Turn the last quarter turn into a half turn (R -> R2). Still one move. */
  | { readonly type: 'double'; readonly now: number }
  | { readonly type: 'undo' }
  | { readonly type: 'reset' }
  | { readonly type: 'replayStart' }
  | { readonly type: 'replayStep' };

export function initialSession(problem: ResolvedProblem, seq = 0): SessionState {
  return {
    cube: problem.start,
    history: [],
    status: 'ready',
    startedAt: null,
    result: null,
    canDouble: false,
    replayIndex: 0,
    transition: { seq, kind: 'jump' },
  };
}

export function canMove(state: SessionState): boolean {
  return state.status === 'ready' || state.status === 'playing';
}

export function createSessionReducer(problem: ResolvedProblem) {
  /** Apply a turn to the cube and work out whether that finished the problem. */
  function afterTurn(
    state: SessionState,
    turn: Move,
    history: readonly Move[],
    now: number,
    canDouble: boolean,
  ): SessionState {
    const cube = applyMove(state.cube, turn);
    const startedAt = state.startedAt ?? now;
    const solved = matchesGoal(cube, problem.goal, problem.mask);
    return {
      ...state,
      cube,
      history,
      startedAt,
      status: solved ? 'solved' : 'playing',
      result: solved ? { moves: history.length, timeMs: now - startedAt } : null,
      canDouble: canDouble && !solved,
      transition: { seq: state.transition.seq + 1, kind: 'turn', move: turn },
    };
  }

  return function reduce(state: SessionState, action: SessionAction): SessionState {
    switch (action.type) {
      case 'move': {
        if (!canMove(state)) return state;
        return afterTurn(state, action.move, [...state.history, action.move], action.now, action.move.turns !== 2);
      }
      case 'double': {
        const last = state.history[state.history.length - 1];
        if (!canMove(state) || !state.canDouble || !last || last.turns === 2) return state;
        // One more quarter turn the same way, recorded as a single half turn.
        const history = [...state.history.slice(0, -1), { face: last.face, turns: 2 as const }];
        return afterTurn(state, last, history, action.now, false);
      }
      case 'undo': {
        const last = state.history[state.history.length - 1];
        if (!canMove(state) || !last) return state;
        const back = invertMove(last);
        return {
          ...state,
          cube: applyMove(state.cube, back),
          history: state.history.slice(0, -1),
          canDouble: false,
          transition: { seq: state.transition.seq + 1, kind: 'turn', move: back },
        };
      }
      case 'reset':
        return initialSession(problem, state.transition.seq + 1);
      case 'replayStart':
        if (state.result === null) return state;
        return {
          ...state,
          cube: problem.start,
          history: [],
          status: problem.reference.length === 0 ? 'replayed' : 'replaying',
          canDouble: false,
          replayIndex: 0,
          transition: { seq: state.transition.seq + 1, kind: 'jump' },
        };
      case 'replayStep': {
        if (state.status !== 'replaying') return state;
        const move = problem.reference[state.replayIndex];
        const replayIndex = state.replayIndex + 1;
        return {
          ...state,
          cube: applyMove(state.cube, move),
          history: [...state.history, move],
          replayIndex,
          status: replayIndex === problem.reference.length ? 'replayed' : 'replaying',
          transition: { seq: state.transition.seq + 1, kind: 'turn', move },
        };
      }
    }
  };
}
