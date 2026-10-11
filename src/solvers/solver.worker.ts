/**
 * The solver worker: solving happens here, off the main thread, so that the
 * page never freezes while tables are built or a big cube is solved. MIX
 * puzzles for these puzzles are made here too, since making one means proving
 * how many moves it needs.
 *
 * It has no 3x3 solver of its own. When a solver needs one (the first stage of
 * an odd cube), it asks the page, which runs cubejs in the worker it already
 * has for the 3x3 track.
 */
import { generatePuzzleMix } from '../mix/puzzleMix';
import type { FromWorker, ToWorker } from './protocol';
import { solvePuzzle } from './service';

interface WorkerScope {
  onmessage: ((event: MessageEvent<ToWorker>) => void) | null;
  postMessage(message: FromWorker): void;
}
const scope = self as unknown as WorkerScope;

let calls = 0;
const waiting = new Map<number, { resolve(moves: string): void; reject(error: Error): void }>();

/** Ask the page to solve a 3x3. */
const solve3x3 = (stickers: readonly string[]) =>
  new Promise<string>((resolve, reject) => {
    const call = ++calls;
    waiting.set(call, { resolve, reject });
    scope.postMessage({ type: 'need3x3', call, stickers });
  });

scope.onmessage = (event) => {
  const message = event.data;
  if (message.type === 'solve') {
    solvePuzzle(message.puzzleId, Uint16Array.from(message.state), solve3x3).then(
      (solution) => scope.postMessage({ type: 'solved', id: message.id, ...solution }),
      (error: unknown) => scope.postMessage({ type: 'failed', id: message.id, message: error instanceof Error ? error.message : String(error) }),
    );
    return;
  }
  if (message.type === 'mix') {
    generatePuzzleMix(message.puzzleId, message.level, Math.random, solve3x3).then(
      (mix) => scope.postMessage({ type: 'mixed', id: message.id, mix }),
      (error: unknown) => scope.postMessage({ type: 'failed', id: message.id, message: error instanceof Error ? error.message : String(error) }),
    );
    return;
  }
  const pending = waiting.get(message.call);
  if (!pending) return;
  waiting.delete(message.call);
  if (message.type === 'have3x3') pending.resolve(message.moves);
  else pending.reject(new Error(message.message));
};
