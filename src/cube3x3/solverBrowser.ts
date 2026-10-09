/**
 * The solver for the browser. cubejs runs in a Web Worker, so preparing its
 * tables (about a second of computing) does not freeze the page.
 *
 * Load this file with a dynamic import, `await import('.../solverBrowser')`,
 * at the moment a solver is first needed. Nothing else should import it. The
 * two cubejs files are not bundled into the app at all: the build copies them
 * as they are, and only the worker fetches them.
 */
import cubeUrl from 'cubejs/lib/cube.js?url';
import solveUrl from 'cubejs/lib/solve.js?url';
import { once, type Solver, type SolverBackend } from './solver';

interface Request {
  id: number;
  /** A cube to solve, or null to just get the solver ready. */
  facelets: string | null;
}

type Reply = { id: number; ok: true; result: string; initMs: number } | { id: number; ok: false; error: string };

/** What cubejs puts on the worker's global scope once its two files are loaded. */
declare const Cube: {
  initSolver(): void;
  fromString(facelets: string): { solve(): string };
};

/**
 * The code the worker runs. It is turned into text and started in a worker, so
 * it must not use anything from outside its own body.
 */
function workerMain(): void {
  const scope = self as unknown as {
    onmessage: ((event: MessageEvent<Request>) => void) | null;
    postMessage(reply: Reply): void;
  };
  let initMs: number | null = null;
  scope.onmessage = ({ data }) => {
    try {
      // The first message, whatever it asks, makes the solver get ready.
      if (initMs === null) {
        const started = performance.now();
        Cube.initSolver();
        initMs = performance.now() - started;
      }
      const result = data.facelets === null ? '' : Cube.fromString(data.facelets).solve();
      scope.postMessage({ id: data.id, ok: true, result, initMs });
    } catch (error) {
      scope.postMessage({ id: data.id, ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  };
}

function startWorker(): Promise<SolverBackend> {
  // cubejs's own files are written to be loaded this way in a browser: each one
  // adds to a global `Cube`. The worker needs their full addresses.
  const scripts = [cubeUrl, solveUrl].map((url) => JSON.stringify(new URL(url, location.href).href));
  const source = `importScripts(${scripts.join(', ')});\n(${workerMain.toString()})();`;
  const worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));

  const waiting = new Map<number, { resolve(reply: Reply & { ok: true }): void; reject(error: Error): void }>();
  let nextId = 0;
  const failAll = (error: Error) => {
    for (const request of waiting.values()) request.reject(error);
    waiting.clear();
  };

  worker.onmessage = (event: MessageEvent<Reply>) => {
    const reply = event.data;
    const request = waiting.get(reply.id);
    waiting.delete(reply.id);
    if (reply.ok) request?.resolve(reply);
    else request?.reject(new Error(reply.error));
  };
  worker.onerror = (event) => failAll(new Error(event.message || 'The solver could not start.'));

  const ask = (facelets: string | null) =>
    new Promise<Reply & { ok: true }>((resolve, reject) => {
      const id = nextId++;
      waiting.set(id, { resolve, reject });
      worker.postMessage({ id, facelets } satisfies Request);
    });

  // Ask it to get ready, and report back once it is.
  return ask(null).then((ready) => ({
    runsIn: 'worker',
    initMs: ready.initMs,
    solveFacelets: async (facelets) => (await ask(facelets)).result,
  }));
}

/** The solver, started in a worker the first time this is called and reused after that. */
export const getSolver: () => Promise<Solver> = once(startWorker);
