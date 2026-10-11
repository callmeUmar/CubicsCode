/**
 * Solvers for the app. Import this file with a dynamic import, at the moment a
 * solver is first wanted, so that no solver code is part of what the page
 * loads at start.
 *
 * Every puzzle is solved off the main thread:
 *
 *   - the 3x3 by cubejs, in the worker it has always had (cube3x3/solverBrowser);
 *   - every other puzzle in the solver worker (solver.worker.ts), which asks
 *     this file for a 3x3 solution when a solver needs one.
 */
import type { PuzzleMove } from '../core/frame';
import type { PuzzleState } from '../core/model';
import type { CubeState } from '../engine';
import type { FromWorker, ToWorker } from './protocol';
import type { Solution } from './service';

let worker: Worker | undefined;
let requests = 0;
const waiting = new Map<number, { resolve(solution: Solution): void; reject(error: Error): void }>();

/** The 3x3 solver the site has always used, started on first use. */
async function solve3x3(stickers: readonly string[]): Promise<string> {
  const { getSolver } = await import('../cube3x3/solverBrowser');
  return (await getSolver()).solve(stickers as unknown as CubeState);
}

function start(): Worker {
  const started = new Worker(new URL('./solver.worker.ts', import.meta.url), { type: 'module' });
  const send = (message: ToWorker) => started.postMessage(message);
  started.onmessage = (event: MessageEvent<FromWorker>) => {
    const message = event.data;
    if (message.type === 'need3x3') {
      solve3x3(message.stickers).then(
        (moves) => send({ type: 'have3x3', call: message.call, moves }),
        (error: unknown) => send({ type: 'failed3x3', call: message.call, message: error instanceof Error ? error.message : String(error) }),
      );
      return;
    }
    const pending = waiting.get(message.id);
    if (!pending) return;
    waiting.delete(message.id);
    if (message.type === 'solved') {
      const { puzzleId, moves, label, method, ms } = message;
      pending.resolve({ puzzleId, moves, label, method, ms });
    } else {
      pending.reject(new Error(message.message));
    }
  };
  started.onerror = (event) => {
    // The worker itself broke: nothing that was asked of it will be answered.
    for (const pending of waiting.values()) pending.reject(new Error(event.message || 'The solver worker stopped.'));
    waiting.clear();
    worker = undefined;
  };
  return started;
}

/** Solve a state of a puzzle off the main thread. Rejects for a state that cannot be reached. */
export function solveInWorker(puzzleId: string, state: PuzzleState): Promise<Solution> {
  worker ??= start();
  const id = ++requests;
  const request: ToWorker = { type: 'solve', id, puzzleId, state: Array.from({ length: state.length }, (_, piece) => state[piece]) };
  return new Promise<Solution>((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    worker!.postMessage(request);
  });
}

export type { PuzzleMove, Solution };
