/**
 * A development-only check that the cubejs solver loads and works in this
 * browser, and a measurement of how long it takes and whether the page stays
 * responsive meanwhile. Part of review mode; not in production builds.
 */
import { useState } from 'react';
import { randomState } from '../cube3x3';
import { applyMoves, countMoves, isSolved } from '../engine';
import './review.css';

interface Measurement {
  where: string;
  untilReadyMs: number;
  initMs: number;
  solveMs: number;
  moves: number;
  solved: boolean;
  longestFreezeMs: number;
}

/**
 * Watches for the page freezing: a timer that should fire every 10 ms records
 * the longest gap between two firings. Call the returned function to stop and
 * read that gap.
 */
function watchForFreezes(): () => number {
  let last = performance.now();
  let longest = 0;
  const timer = setInterval(() => {
    const now = performance.now();
    longest = Math.max(longest, now - last);
    last = now;
  }, 10);
  return () => {
    clearInterval(timer);
    return Math.max(longest, performance.now() - last);
  };
}

async function measure(seed: number): Promise<Measurement> {
  const stopWatching = watchForFreezes();
  const began = performance.now();
  // The same dynamic import the app uses: cubejs is fetched only now.
  const { getSolver } = await import('../cube3x3/solverBrowser');
  const solver = await getSolver();
  const ready = performance.now();
  const state = randomState(seed);
  const solution = await solver.solve(state);
  const done = performance.now();
  return {
    where: solver.runsIn,
    untilReadyMs: ready - began,
    initMs: solver.initMs,
    solveMs: done - ready,
    moves: countMoves(solution),
    solved: isSolved(applyMoves(state, solution)),
    longestFreezeMs: stopWatching(),
  };
}

export default function SolverCheck() {
  const [results, setResults] = useState<Measurement[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await measure(results.length + 1);
      setResults((all) => [...all, result]);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
    }
    setBusy(false);
  };

  return (
    <section className="solver-check" aria-labelledby="solver-check-heading">
      <h2 id="solver-check-heading">Solver check (review mode)</h2>
      <p className="muted">
        Loads the cubejs solver the way the app does, in a worker, and solves a random cube. The first run includes
        loading and preparing it; later runs reuse it. &quot;Preparing tables&quot; is how long the page would have
        frozen without the worker; &quot;longest page freeze&quot; is what actually happened.
      </p>
      <div className="button-row">
        <button type="button" className="button small" disabled={busy} onClick={run}>
          {busy ? 'Running…' : 'Load the solver and solve a cube'}
        </button>
      </div>
      {error && <p className="check-fail">Failed: {error}</p>}
      {results.length > 0 && (
        <table className="solver-results">
          <thead>
            <tr>
              <th scope="col">Ran in</th>
              <th scope="col">Until ready</th>
              <th scope="col">Preparing tables</th>
              <th scope="col">One solve</th>
              <th scope="col">Solution</th>
              <th scope="col">Longest page freeze</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r, i) => (
              <tr key={i}>
                <td>{r.where}</td>
                <td>{Math.round(r.untilReadyMs)} ms</td>
                <td>{Math.round(r.initMs)} ms</td>
                <td>{Math.round(r.solveMs)} ms</td>
                <td className={r.solved ? 'check-pass' : 'check-fail'}>
                  {r.moves} moves, {r.solved ? 'solves the cube' : 'DOES NOT SOLVE'}
                </td>
                <td>{Math.round(r.longestFreezeMs)} ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
