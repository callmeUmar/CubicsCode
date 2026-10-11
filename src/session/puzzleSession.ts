/**
 * The state of one attempt on a puzzle of the shared core, as a pure reducer:
 * the puzzle, every turn made, the timer and whether the goal has been
 * reached. It is the counterpart of session.ts, which does this for the 3x3
 * track, and keeps the same rules:
 *
 *   - An attempt begins with its first turn and ends when the goal is reached,
 *     the move limit is passed, or the user resets.
 *   - Every turn is recorded with its time, including the turns Undo makes.
 *     Nothing is ever removed from the record.
 *   - Moves are counted in the puzzle's metric (core/metric.ts): one block of
 *     layers by any amount is one move, a run of turns of the same block is
 *     one move, and a turn of the whole puzzle is none.
 *
 * What is different: a turn is any block of layers, a turn may arrive already
 * shown (it was made by dragging in the 3D view), and several turns may arrive
 * at once (a sequence typed in notation).
 *
 * No React or rendering in here, so it can be tested directly.
 */
import { isWholeTurn, type PuzzleMove } from '../core/frame';
import { countMoves } from '../core/metric';
import { applyMove, invertMove, type Puzzle, type PuzzleState } from '../core/model';
import type { Notation } from '../core/notation/cube';
import type { NewAttempt } from '../storage';
import type { ReplaySource, SessionStatus, SolveSummary } from './session';

/** What an attempt is made on. */
export interface PuzzleSetup {
  readonly puzzle: Puzzle;
  readonly start: PuzzleState;
  /** True for a state that meets the goal. */
  readonly isGoal: (state: PuzzleState) => boolean;
  /** The blocks of layers that may be turned, each as a move by one step. Leave it out when every block may be. */
  readonly allowed?: readonly PuzzleMove[] | null;
  /** The most moves an attempt may use. One more ends it. */
  readonly maxMoves?: number;
}

/**
 * How the state on show was reached, so the 3D view knows whether to animate,
 * redraw or do nothing. `seq` goes up by one each time.
 */
export type PuzzleTransition =
  /** Redraw at once (a reset, a new puzzle, the start of a replay). */
  | { readonly kind: 'jump'; readonly seq: number }
  /** Animate these moves one after another, starting from `from` (a button, a key, typed notation, a replay). */
  | { readonly kind: 'moves'; readonly seq: number; readonly from: PuzzleState; readonly moves: readonly PuzzleMove[] }
  /** A drag in the view made this move; the view shows it already. */
  | { readonly kind: 'dragged'; readonly seq: number };

/** One recorded turn of the attempt. */
export interface PuzzleTimedMove {
  readonly move: PuzzleMove;
  /** Milliseconds since the attempt's first turn (which is at 0). */
  readonly t: number;
}

export interface PuzzleReplay {
  readonly source: ReplaySource;
  readonly moves: readonly PuzzleMove[];
  /** How many of the moves have been played so far. */
  readonly index: number;
}

export interface PuzzleSessionState {
  readonly state: PuzzleState;
  /** Every turn of this attempt in the order it was made, undo turns and whole-puzzle turns included. */
  readonly moves: readonly PuzzleTimedMove[];
  /** The turns Undo can still take back, most recent last. */
  readonly undoStack: readonly PuzzleMove[];
  readonly status: SessionStatus;
  /** Timestamp of the first turn, or null before it. */
  readonly startedAt: number | null;
  readonly result: SolveSummary | null;
  /** True right after a turn by one step, when pressing "2" repeats it to make a double turn. */
  readonly canDouble: boolean;
  /** True once a solution has been shown. It survives Reset, so later attempts know they were assisted. */
  readonly solutionViewed: boolean;
  readonly replay: PuzzleReplay | null;
  /**
   * The last turn that was refused because the problem does not allow that
   * block, or null once a turn has been made since. `seq` changes on every refusal.
   */
  readonly rejected: { readonly move: PuzzleMove; readonly seq: number } | null;
  readonly transition: PuzzleTransition;
}

export interface PuzzleSessionOptions {
  /** Allow replays before the goal has been reached (MIX lets a solution be shown at any time). */
  readonly replayAnytime?: boolean;
}

export type PuzzleSessionAction =
  /** One turn. `dragged` says the 3D view made it and shows it already. */
  | { readonly type: 'move'; readonly move: PuzzleMove; readonly now: number; readonly dragged?: boolean }
  /** Several turns at once, in order: a sequence typed in notation. They stop at the first that is refused or ends the attempt. */
  | { readonly type: 'moves'; readonly moves: readonly PuzzleMove[]; readonly now: number }
  /** Repeat the single-step turn just made (R becomes R R). */
  | { readonly type: 'double'; readonly now: number }
  /** Take back the last turn by making its inverse, which is recorded like any turn. */
  | { readonly type: 'undo'; readonly now: number }
  /** Abandon this attempt and start a new one from the start. */
  | { readonly type: 'reset' }
  /** A solution has been shown to the user. */
  | { readonly type: 'solutionViewed' }
  | { readonly type: 'replayStart'; readonly source: ReplaySource; readonly moves: readonly PuzzleMove[] }
  | { readonly type: 'replayStep' };

export function initialPuzzleSession(setup: PuzzleSetup, seq = 0, solutionViewed = false): PuzzleSessionState {
  return {
    state: setup.start,
    moves: [],
    undoStack: [],
    status: 'ready',
    startedAt: null,
    result: null,
    canDouble: false,
    solutionViewed,
    replay: null,
    rejected: null,
    transition: { kind: 'jump', seq },
  };
}

export function canTurn(state: PuzzleSessionState): boolean {
  return state.status === 'ready' || state.status === 'playing';
}

/** What the move counter shows for this attempt. */
export function puzzleMoveCount(puzzle: Puzzle, state: PuzzleSessionState): number {
  return state.result ? state.result.moves : countMoves(puzzle, state.moves.map((timed) => timed.move));
}

/** True if a problem that allows only `allowed` lets this turn be made. A turn of the whole puzzle is always let through: it is not a move. */
export function isTurnAllowed(puzzle: Puzzle, move: PuzzleMove, allowed: readonly PuzzleMove[] | null | undefined): boolean {
  if (!allowed || isWholeTurn(puzzle, move)) return true;
  return allowed.some((block) => block.axis === move.axis && block.from === move.from && block.to === move.to);
}

export function createPuzzleSessionReducer(setup: PuzzleSetup, options: PuzzleSessionOptions = {}) {
  const { puzzle } = setup;

  /**
   * Make one turn. Null means it was refused, and nothing but the notice
   * changes. Otherwise the turn is made and recorded, and then either reaches
   * the goal, passes the move limit (which ends the attempt), or leaves play going.
   */
  function turn(state: PuzzleSessionState, move: PuzzleMove, undoStack: readonly PuzzleMove[], now: number, canDouble: boolean): PuzzleSessionState | null {
    if (!isTurnAllowed(puzzle, move, setup.allowed)) return null;
    const next = applyMove(puzzle, state.state, move);
    const startedAt = state.startedAt ?? now;
    const moves = [...state.moves, { move, t: now - startedAt }];
    const count = countMoves(puzzle, moves.map((timed) => timed.move));
    const overLimit = setup.maxMoves !== undefined && count > setup.maxMoves;
    // Reaching the goal with too many moves does not count.
    const solved = !overLimit && setup.isGoal(next);
    return {
      ...state,
      state: next,
      moves,
      undoStack,
      startedAt,
      status: overLimit ? 'limit' : solved ? 'solved' : 'playing',
      result: solved ? { moves: count, timeMs: now - startedAt, solutionViewed: state.solutionViewed } : null,
      canDouble: canDouble && !solved && !overLimit,
      rejected: null,
      // The caller sets the transition: it knows how the turn was made.
    };
  }

  const refused = (state: PuzzleSessionState, move: PuzzleMove): PuzzleSessionState => ({
    ...state,
    rejected: { move, seq: (state.rejected?.seq ?? 0) + 1 },
  });

  const seq = (state: PuzzleSessionState) => state.transition.seq + 1;

  /** One step is the smallest turn of a block; only such a turn can be doubled. */
  const isSingleStep = (move: PuzzleMove) => {
    const order = puzzle.axes[move.axis].order;
    return move.turns === 1 || move.turns === order - 1;
  };

  return function reduce(state: PuzzleSessionState, action: PuzzleSessionAction): PuzzleSessionState {
    switch (action.type) {
      case 'move': {
        // A drag that arrives while no turn can be taken has been shown by the view all the same: redraw, to put it back.
        if (!canTurn(state)) return action.dragged ? { ...state, transition: { kind: 'jump', seq: seq(state) } } : state;
        const after = turn(state, action.move, [...state.undoStack, action.move], action.now, isSingleStep(action.move));
        if (!after) {
          // A refused drag has been shown by the view already: redraw, so that the view goes back to the state.
          return action.dragged ? { ...refused(state, action.move), transition: { kind: 'jump', seq: seq(state) } } : refused(state, action.move);
        }
        return {
          ...after,
          transition: action.dragged ? { kind: 'dragged', seq: seq(state) } : { kind: 'moves', seq: seq(state), from: state.state, moves: [action.move] },
        };
      }
      case 'moves': {
        if (!canTurn(state) || action.moves.length === 0) return state;
        let current = state;
        const made: PuzzleMove[] = [];
        for (const move of action.moves) {
          if (!canTurn(current)) break;
          const after = turn(current, move, [...current.undoStack, move], action.now, false);
          if (!after) {
            current = refused(current, move);
            break;
          }
          current = after;
          made.push(move);
        }
        if (made.length === 0) return current;
        return { ...current, transition: { kind: 'moves', seq: seq(state), from: state.state, moves: made } };
      }
      case 'double': {
        const last = state.moves[state.moves.length - 1]?.move;
        if (!canTurn(state) || !state.canDouble || !last) return state;
        const after = turn(state, last, [...state.undoStack, last], action.now, false);
        return after ? { ...after, transition: { kind: 'moves', seq: seq(state), from: state.state, moves: [last] } } : state;
      }
      case 'undo': {
        const last = state.undoStack[state.undoStack.length - 1];
        if (!canTurn(state) || !last) return state;
        const back = invertMove(puzzle, last);
        const after = turn(state, back, state.undoStack.slice(0, -1), action.now, false);
        return after ? { ...after, transition: { kind: 'moves', seq: seq(state), from: state.state, moves: [back] } } : state;
      }
      case 'reset':
        return initialPuzzleSession(setup, seq(state), state.solutionViewed);
      case 'solutionViewed':
        return state.solutionViewed ? state : { ...state, solutionViewed: true };
      case 'replayStart':
        if (state.result === null && !options.replayAnytime) return state;
        return {
          ...state,
          state: setup.start,
          status: action.moves.length === 0 ? 'replayed' : 'replaying',
          canDouble: false,
          solutionViewed: state.solutionViewed || action.source === 'reference',
          replay: { source: action.source, moves: action.moves, index: 0 },
          transition: { kind: 'jump', seq: seq(state) },
        };
      case 'replayStep': {
        if (state.status !== 'replaying' || !state.replay) return state;
        const move = state.replay.moves[state.replay.index];
        const index = state.replay.index + 1;
        return {
          ...state,
          state: applyMove(puzzle, state.state, move),
          replay: { ...state.replay, index },
          status: index === state.replay.moves.length ? 'replayed' : 'replaying',
          transition: { kind: 'moves', seq: seq(state), from: state.state, moves: [move] },
        };
      }
    }
  };
}

/**
 * The attempt the session represents, in the shape that is stored, or null if
 * no turn has been made (an attempt begins with its first turn).
 */
export function buildPuzzleAttempt(
  problem: { readonly id: string; readonly puzzle: string },
  setup: Pick<PuzzleSetup, 'puzzle'>,
  notation: Notation,
  state: PuzzleSessionState,
): NewAttempt | null {
  const last = state.moves[state.moves.length - 1];
  if (state.startedAt === null || !last) return null;
  return {
    problemId: problem.id,
    puzzle: problem.puzzle,
    startedAt: new Date(state.startedAt).toISOString(),
    moves: state.moves.map(({ move, t }) => ({ move: notation.formatMove(move), t })),
    solved: state.result !== null,
    moveCount: puzzleMoveCount(setup.puzzle, state),
    timeMs: state.result ? state.result.timeMs : last.t,
    solutionViewed: state.result ? state.result.solutionViewed : state.solutionViewed,
  };
}
