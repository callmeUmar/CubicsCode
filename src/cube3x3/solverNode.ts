/**
 * The solver for Node: tests, scripts and validation. cubejs is loaded on the
 * first request and runs in the same thread.
 */
import { once, type Solver } from './solver';

/** The solver, loaded and prepared the first time this is called and reused after that. */
export const getSolver: () => Promise<Solver> = once(async () => {
  const { default: Cube } = await import('cubejs');
  const started = performance.now();
  Cube.initSolver();
  const initMs = performance.now() - started;
  return {
    runsIn: 'this thread',
    initMs,
    solveFacelets: async (facelets) => Cube.fromString(facelets).solve(),
  };
});
