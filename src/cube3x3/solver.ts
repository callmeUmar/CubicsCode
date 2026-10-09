/**
 * The bridge to the cubejs solver (Kociemba's two-phase algorithm).
 *
 * This file is the part that does not depend on where the solver runs: what a
 * solver offers, and the wrapping that every solver gets. cubejs itself is
 * loaded by one of two small files, depending on the surroundings:
 *
 *  - solverNode.ts, for tests, scripts and validation: cubejs runs in the same
 *    thread.
 *  - solverBrowser.ts, for the app: cubejs runs in a Web Worker, because
 *    preparing it is about a second of solid computing and would freeze the
 *    page. The app must load that file with a dynamic import, at the moment a
 *    solver is first needed, so cubejs is never part of what the page loads at
 *    start.
 *
 * Either way the solver is prepared once and reused. A cube is handed over as
 * its 54-letter sticker string, which our engine and cubejs write in the same
 * order, so the one existing conversion (stateToString) is all that is needed.
 *
 * The solutions are correct but not the shortest possible, and for cubes that
 * are nearly solved they can be much longer than necessary.
 */
import { formatMoves, invert, isSolved, parseMoves, simplifyMoves, stateToString, type CubeState } from '../engine';
import { composeStates, invertState } from './algebra';
import { reachabilityProblems } from './invariants';

export interface Solver {
  /** Moves that take `state` to the solved cube. Rejects for a state no real cube can reach. */
  solve(state: CubeState): Promise<string>;
  /** Moves that take the state `from` to the state `to`. */
  solveBetween(from: CubeState, to: CubeState): Promise<string>;
  /** Where the solver runs. */
  readonly runsIn: 'worker' | 'this thread';
  /** How long preparing the solver's tables took, in milliseconds. */
  readonly initMs: number;
}

/** The raw solver: a 54-letter sticker string in, cubejs's solution out. */
export interface SolverBackend {
  readonly runsIn: Solver['runsIn'];
  readonly initMs: number;
  solveFacelets(facelets: string): Promise<string>;
}

function refuseIfImpossible(state: CubeState, what: string): void {
  const problems = reachabilityProblems(state);
  // The solver must never be given such a state: it may search forever.
  if (problems.length > 0) throw new Error(`The solver was not run: ${what} ${problems.join('; ')}.`);
}

/** Turn a raw backend into a Solver: checks before solving, tidy notation after. */
export function createSolver(backend: SolverBackend): Solver {
  const solve = async (state: CubeState): Promise<string> => {
    refuseIfImpossible(state, 'the state');
    // cubejs answers a solved cube with a long sequence that does nothing.
    if (isSolved(state)) return '';
    const raw = await backend.solveFacelets(stateToString(state));
    return formatMoves(simplifyMoves(parseMoves(raw)));
  };
  return {
    runsIn: backend.runsIn,
    initMs: backend.initMs,
    solve,
    solveBetween: async (from, to) => {
      refuseIfImpossible(from, 'the first state');
      refuseIfImpossible(to, 'the second state');
      // "Undo `from`, then do `to`" is what has to be done to `from`; a sequence
      // that does it is the reverse of one that solves it.
      return invert(await solve(composeStates(invertState(from), to)));
    },
  };
}

/**
 * Remember the first solver that is started and hand the same one out after
 * that. A failed start is forgotten, so the next request tries again.
 */
export function once(start: () => Promise<SolverBackend>): () => Promise<Solver> {
  let shared: Promise<Solver> | undefined;
  return () => {
    if (!shared) {
      const attempt = start().then(createSolver);
      shared = attempt;
      attempt.catch(() => {
        if (shared === attempt) shared = undefined;
      });
    }
    return shared;
  };
}
