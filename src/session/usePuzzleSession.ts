import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { PuzzleMove } from '../core/frame';
import type { Notation } from '../core/notation/cube';
import { store } from '../storage';
import {
  buildPuzzleAttempt,
  createPuzzleSessionReducer,
  initialPuzzleSession,
  type PuzzleSessionOptions,
  type PuzzleSessionState,
  type PuzzleSetup,
} from './puzzleSession';
import type { ReplaySource } from './session';

/** Pause before the first replayed move. */
const REPLAY_LEAD_MS = 700;
/** The gap between replayed moves of a short sequence, as on the 3x3. */
const REPLAY_STEP_MS = 520;
/** A long sequence is played faster, so that it takes about this long in all. */
const REPLAY_WHOLE_MS = 20_000;
/** But never faster than this: the 3D view cannot turn a layer quicker (see MIN_TURN_MS in PuzzleScene). */
const REPLAY_FASTEST_MS = 80;

/** The gap between the moves of a replay of `length` moves. */
export function replayStepMs(length: number): number {
  return Math.max(REPLAY_FASTEST_MS, Math.min(REPLAY_STEP_MS, Math.round(REPLAY_WHOLE_MS / Math.max(1, length))));
}

/** One attempt on a puzzle of the shared core: the session state plus the actions the UI can take. */
export function usePuzzleSession(setup: PuzzleSetup, options?: PuzzleSessionOptions) {
  const replayAnytime = options?.replayAnytime;
  const reducer = useMemo(() => createPuzzleSessionReducer(setup, { replayAnytime }), [setup, replayAnytime]);
  const [state, dispatch] = useReducer(reducer, setup, (first) => initialPuzzleSession(first));

  const actions = useMemo(
    () => ({
      /** A turn by a button or a key: the view animates it. */
      move: (move: PuzzleMove) => dispatch({ type: 'move', move, now: Date.now() }),
      /** A turn made by dragging in the view, which shows it already. */
      dragged: (move: PuzzleMove) => dispatch({ type: 'move', move, now: Date.now(), dragged: true }),
      /** Several turns at once, in order: a sequence typed in notation. */
      moves: (moves: readonly PuzzleMove[]) => dispatch({ type: 'moves', moves, now: Date.now() }),
      double: () => dispatch({ type: 'double', now: Date.now() }),
      undo: () => dispatch({ type: 'undo', now: Date.now() }),
      reset: () => dispatch({ type: 'reset' }),
      /** Play a sequence on the puzzle from the start. */
      replay: (source: ReplaySource, moves: readonly PuzzleMove[]) => dispatch({ type: 'replayStart', source, moves }),
      noteSolutionViewed: () => dispatch({ type: 'solutionViewed' }),
    }),
    [],
  );

  // Step through the sequence while a replay is running.
  const replayIndex = state.replay?.index ?? 0;
  const replayLength = state.replay?.moves.length ?? 0;
  useEffect(() => {
    if (state.status !== 'replaying') return;
    const delay = replayIndex === 0 ? REPLAY_LEAD_MS : replayStepMs(replayLength);
    const timer = setTimeout(() => dispatch({ type: 'replayStep' }), delay);
    return () => clearTimeout(timer);
  }, [state.status, replayIndex, replayLength, state.replay?.source]);

  return { state, ...actions };
}

/**
 * Stores each attempt at a problem when it ends, as useAttemptRecorder does
 * for the 3x3 track. A solved attempt is stored the moment the goal is
 * reached. The returned function stores an unfinished attempt as abandoned;
 * call it before Reset. It also runs by itself when the page is left.
 */
export function usePuzzleAttemptRecorder(
  problem: { readonly id: string; readonly puzzle: string },
  setup: PuzzleSetup,
  notation: Notation,
  state: PuzzleSessionState,
): () => void {
  const latest = useRef(state);
  latest.current = state;

  useEffect(() => {
    if (!state.result) return;
    const attempt = buildPuzzleAttempt(problem, setup, notation, latest.current);
    if (attempt) void store.saveAttempt(attempt);
  }, [problem, setup, notation, state.result]);

  const saveIfAbandoned = useCallback(() => {
    const attempt = buildPuzzleAttempt(problem, setup, notation, latest.current);
    if (attempt && !attempt.solved) void store.saveAttempt(attempt);
  }, [problem, setup, notation]);

  useEffect(() => saveIfAbandoned, [saveIfAbandoned]);

  return saveIfAbandoned;
}

/** Milliseconds on the clock: zero before the first turn, frozen once the attempt has ended. */
export function usePuzzleElapsed(state: PuzzleSessionState): number {
  const { startedAt, result } = state;
  const [now, setNow] = useState(() => Date.now());
  const ended = result !== null || state.status === 'limit';
  const running = startedAt !== null && !ended;

  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, [running]);

  if (result) return result.timeMs;
  if (startedAt === null) return 0;
  // Ended by the move limit: the clock stopped at the last turn.
  if (ended) return state.moves[state.moves.length - 1]?.t ?? 0;
  return Math.max(0, now - startedAt);
}
