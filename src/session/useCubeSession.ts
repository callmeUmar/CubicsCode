import { useEffect, useMemo, useReducer, useState } from 'react';
import type { Move } from '../engine';
import type { ResolvedProblem } from '../problems';
import { createSessionReducer, initialSession, type SessionState } from './session';

/** Pause before the first replayed move, then the gap between moves. */
const REPLAY_LEAD_MS = 700;
const REPLAY_STEP_MS = 520;

/** One attempt at a problem: the session state plus the actions the UI can take. */
export function useCubeSession(problem: ResolvedProblem) {
  const reducer = useMemo(() => createSessionReducer(problem), [problem]);
  const [state, dispatch] = useReducer(reducer, problem, (p) => initialSession(p));

  const actions = useMemo(
    () => ({
      move: (move: Move) => dispatch({ type: 'move', move, now: Date.now() }),
      double: () => dispatch({ type: 'double', now: Date.now() }),
      undo: () => dispatch({ type: 'undo' }),
      reset: () => dispatch({ type: 'reset' }),
      viewSolution: () => dispatch({ type: 'replayStart' }),
    }),
    [],
  );

  // Step through the reference solution while a replay is running.
  useEffect(() => {
    if (state.status !== 'replaying') return;
    const delay = state.replayIndex === 0 ? REPLAY_LEAD_MS : REPLAY_STEP_MS;
    const timer = setTimeout(() => dispatch({ type: 'replayStep' }), delay);
    return () => clearTimeout(timer);
  }, [state.status, state.replayIndex]);

  return { state, ...actions };
}

/** Milliseconds on the clock: zero before the first move, frozen once solved. */
export function useElapsed(state: SessionState): number {
  const { startedAt, result } = state;
  const [now, setNow] = useState(() => Date.now());
  const running = startedAt !== null && result === null;

  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, [running]);

  if (result) return result.timeMs;
  if (startedAt === null) return 0;
  return Math.max(0, now - startedAt);
}

/** 83400 -> "1:23.4" */
export function formatTime(ms: number): string {
  const tenths = Math.floor(ms / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor((tenths % 600) / 10);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths % 10}`;
}
