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
 *
 * The same worker makes the MIX puzzles of those other puzzles.
 */
import type { PuzzleMove } from '../core/frame';
import type { PuzzleState } from '../core/model';
import type { CubeState } from '../engine';
import type { MixLevel } from '../mix/generate';
import type { PuzzleMix } from '../mix/puzzleMixPlan';
import type { FromWorker, ToWorker } from './protocol';
import type { Solution } from './service';

let worker: Worker | undefined;
let requests = 0;
/** What has been asked of the worker and not answered yet, by request number. */
const waiting = new Map<number, { resolve(answer: Solution | PuzzleMix): void; reject(error: Error): void }>();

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
    } else if (message.type === 'mixed') {
      pending.resolve(message.mix);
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

/** Send a request to the worker, started on first use, and wait for its answer. */
function ask<Answer extends Solution | PuzzleMix>(request: (id: number) => ToWorker): Promise<Answer> {
  worker ??= start();
  const id = ++requests;
  return new Promise<Answer>((resolve, reject) => {
    waiting.set(id, { resolve: resolve as (answer: Solution | PuzzleMix) => void, reject });
    worker!.postMessage(request(id));
  });
}

/** Solve a state of a puzzle off the main thread. Rejects for a state that cannot be reached. */
export function solveInWorker(puzzleId: string, state: PuzzleState): Promise<Solution> {
  return ask<Solution>((id) => ({ type: 'solve', id, puzzleId, state: Array.from({ length: state.length }, (_, piece) => state[piece]) }));
}

/** Make a MIX puzzle for a puzzle of the core off the main thread. Rejects for a puzzle MIX has no plan for. */
export function mixInWorker(puzzleId: string, level: MixLevel): Promise<PuzzleMix> {
  return ask<PuzzleMix>((id) => ({ type: 'mix', id, puzzleId, level }));
}

export type { PuzzleMix, PuzzleMove, Solution };
