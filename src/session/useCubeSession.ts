import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { Move } from '../engine';
import type { Problem } from '../problems/types';
import { store } from '../storage';
import { buildAttempt } from './attempt';
import {
  createSessionReducer,
  initialSession,
  type ReplaySource,
  type SessionOptions,
  type SessionProblem,
  type SessionState,
} from './session';

/** Pause before the first replayed move, then the gap between moves. */
const REPLAY_LEAD_MS = 700;
const REPLAY_STEP_MS = 520;

/** One attempt at a problem: the session state plus the actions the UI can take. */
export function useCubeSession(problem: SessionProblem, options?: SessionOptions) {
  const replayAnytime = options?.replayAnytime;
  const reducer = useMemo(() => createSessionReducer(problem, { replayAnytime }), [problem, replayAnytime]);
  const [state, dispatch] = useReducer(reducer, problem, (p) => initialSession(p));

  const actions = useMemo(
    () => ({
      move: (move: Move) => dispatch({ type: 'move', move, now: Date.now() }),
      double: () => dispatch({ type: 'double', now: Date.now() }),
      undo: () => dispatch({ type: 'undo', now: Date.now() }),
      reset: () => dispatch({ type: 'reset' }),
      /** Play a sequence on the cube from the problem's start. With independent moves, `targets` says which cube each move is for. */
      replay: (source: ReplaySource, moves: readonly Move[], targets?: readonly number[]) =>
        dispatch({ type: 'replayStart', source, moves, targets }),
      /** With independent moves: select the cube that takes the next turn. */
      select: (cube: number) => dispatch({ type: 'select', cube }),
      noteSolutionViewed: () => dispatch({ type: 'solutionViewed' }),
    }),
    [],
  );

  // Step through the sequence while a replay is running.
  const replayIndex = state.replay?.index ?? 0;
  useEffect(() => {
    if (state.status !== 'replaying') return;
    const delay = replayIndex === 0 ? REPLAY_LEAD_MS : REPLAY_STEP_MS;
    const timer = setTimeout(() => dispatch({ type: 'replayStep' }), delay);
    return () => clearTimeout(timer);
    // A replay step that only switches to another cube leaves the index as it was, so watch the cube too.
  }, [state.status, replayIndex, state.replay?.source, state.active]);

  return { state, ...actions };
}

/**
 * Stores each attempt when it ends. A solved attempt is stored the moment the
 * goal is reached. The returned function stores an unfinished attempt as
 * abandoned; call it before Reset. It also runs by itself when the page is left.
 */
export function useAttemptRecorder(problem: Pick<Problem, 'id' | 'puzzle'>, state: SessionState): () => void {
  const latest = useRef(state);
  latest.current = state;

  useEffect(() => {
    if (!state.result) return;
    const attempt = buildAttempt(problem, latest.current);
    if (attempt) void store.saveAttempt(attempt);
  }, [problem, state.result]);

  const saveIfAbandoned = useCallback(() => {
    const attempt = buildAttempt(problem, latest.current);
    if (attempt && !attempt.solved) void store.saveAttempt(attempt);
  }, [problem]);

  useEffect(() => saveIfAbandoned, [saveIfAbandoned]);

  return saveIfAbandoned;
}

/** Milliseconds on the clock: zero before the first move, frozen once the attempt has ended. */
export function useElapsed(state: SessionState): number {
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

/** 83400 -> "1:23.4" */
export function formatTime(ms: number): string {
  const tenths = Math.floor(ms / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor((tenths % 600) / 10);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths % 10}`;
}
