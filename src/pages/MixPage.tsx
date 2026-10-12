/**
 * MIX: practice puzzles made on the spot, at three difficulties. It is not
 * ranked: nothing here is a problem, and nothing here changes problem progress.
 * The only thing kept is a small set of personal stats per puzzle and difficulty.
 *
 * The page has a puzzle picker. The 3x3 is played here, as it always was
 * (CubeMix below). Every other puzzle is played by mix/PuzzleMixView.tsx,
 * which is fetched when one is first picked.
 */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Cube3D, type Cube3DHandle } from '../components/Cube3D';
import { KeyMap } from '../components/KeyMap';
import { MoveButtons } from '../components/MoveButtons';
import { ResultPanel } from '../components/ResultPanel';
import { countMoves, fullMask, parseMoves, solvedState, type Move } from '../engine';
import {
  MIX_LEVELS,
  generateFullMix,
  generateShortMix,
  mixBestKnown,
  type MixLevel,
  type MixPuzzle,
} from '../mix/generate';
import { PUZZLE_REGISTRY, puzzleEntry } from '../puzzles/registry';
import { canMove, moveCount } from '../session/session';
import { formatTime, useCubeSession, useElapsed } from '../session/useCubeSession';
import { useMoveKeys } from '../session/useMoveKeys';
import { EMPTY_MIX_STATS, FIRST_MIX_PUZZLE, type MixAttempt, type NewMixAttempt } from '../storage';
import { useMixStats } from '../storage/useMixStats';

const LEVEL_SAYS: Record<MixLevel, string> = {
  Easy: '2 or 3 moves from solved',
  Medium: '4 or 5 moves from solved',
  Hard: 'a completely random cube',
};

type Phase =
  | { readonly kind: 'idle' }
  | { readonly kind: 'making'; readonly level: MixLevel }
  | { readonly kind: 'ready'; readonly puzzle: MixPuzzle; readonly id: number }
  | { readonly kind: 'failed'; readonly level: MixLevel; readonly message: string };

const moves = (count: number) => `${count} ${count === 1 ? 'move' : 'moves'}`;

/** MIX on the puzzles of the shared core. It brings in the core, so it is loaded only when one of them is picked. */
const PuzzleMixView = lazy(() => import('../mix/PuzzleMixView'));

/** Where the picked puzzle is kept in the address, so that a puzzle's MIX can be linked to. The 3x3 is the page without it. */
const PUZZLE_KEY = 'puzzle';

export function MixPage() {
  const [params, setParams] = useSearchParams();
  const entry = puzzleEntry(params.get(PUZZLE_KEY)) ?? puzzleEntry(FIRST_MIX_PUZZLE)!;
  const pick = (id: string) => {
    const next = new URLSearchParams(params);
    if (id === FIRST_MIX_PUZZLE) next.delete(PUZZLE_KEY);
    else next.set(PUZZLE_KEY, id);
    setParams(next, { replace: true });
  };

  const picker = (
    <>
      <h2 id="mix-puzzle">Puzzle</h2>
      <div className="chips mix-puzzles" role="radiogroup" aria-labelledby="mix-puzzle">
        {PUZZLE_REGISTRY.map((option) => (
          <button key={option.id} type="button" role="radio" aria-checked={option.id === entry.id} aria-label={option.name} className="chip" onClick={() => pick(option.id)}>
            {option.id}
          </button>
        ))}
      </div>
    </>
  );

  if (entry.id === FIRST_MIX_PUZZLE) return <CubeMix picker={picker} />;
  return (
    <Suspense fallback={<p className="page muted">Loading the {entry.name}…</p>}>
      {/* Keyed so that another puzzle starts from scratch. */}
      <PuzzleMixView key={entry.id} entry={entry} picker={picker} />
    </Suspense>
  );
}

/** MIX on the 3x3: exactly the page it was before there was a picker. */
function CubeMix({ picker }: { picker: ReactNode }) {
  const [level, setLevel] = useState<MixLevel>('Easy');
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const { stats, record } = useMixStats();
  /** Counts the requests, so that a puzzle that arrives after a newer request is dropped. */
  const requests = useRef(0);

  const make = useCallback(async (wanted: MixLevel) => {
    const mine = ++requests.current;
    setLevel(wanted);
    setPhase({ kind: 'making', level: wanted });
    try {
      let puzzle: MixPuzzle;
      if (wanted === 'Hard') {
        // The solver is fetched and started only now, the first time a Hard puzzle is asked for.
        const { getSolver } = await import('../cube3x3/solverBrowser');
        puzzle = await generateFullMix(Math.random, await getSolver());
      } else {
        puzzle = generateShortMix(wanted, Math.random);
      }
      if (requests.current === mine) setPhase({ kind: 'ready', puzzle, id: mine });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (requests.current === mine) setPhase({ kind: 'failed', level: wanted, message });
    }
  }, []);

  const shown = stats[level] ?? EMPTY_MIX_STATS;

  return (
    <div className="page problem-page">
      <div className="problem-layout">
        <section className="panel info" aria-labelledby="mix-title">
          <h1 id="mix-title">Mix</h1>
          <p className="description">
            Practice puzzles, made fresh each time. Mix is not ranked: nothing you do here changes your progress on the
            problems.
          </p>
          {picker}

          <h2 id="mix-level">Difficulty</h2>
          <div className="mix-levels" role="radiogroup" aria-labelledby="mix-level">
            {MIX_LEVELS.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={level === option}
                className="mix-level"
                onClick={() => setLevel(option)}
              >
                <span className={`difficulty ${option.toLowerCase()}`}>{option}</span>
                <span className="muted">{LEVEL_SAYS[option]}</span>
              </button>
            ))}
          </div>
          <div className="button-row">
            <button type="button" className="button primary" onClick={() => void make(level)} disabled={phase.kind === 'making'}>
              {phase.kind === 'idle' ? 'Mix' : 'New mix'}
            </button>
          </div>

          {phase.kind === 'ready' && <PuzzleFacts puzzle={phase.puzzle} />}
        </section>

        <div className="side-panels">
          <section className="panel" aria-labelledby="mix-stats-title">
            <h2 id="mix-stats-title">Your practice</h2>
            <table className="mix-stats">
              <thead>
                <tr>
                  <th scope="col">Difficulty</th>
                  <th scope="col">Solved</th>
                  <th scope="col">Fewest moves</th>
                  <th scope="col">Best time</th>
                </tr>
              </thead>
              <tbody>
                {MIX_LEVELS.map((option) => {
                  const row = stats[option] ?? EMPTY_MIX_STATS;
                  return (
                    <tr key={option}>
                      <th scope="row">{option}</th>
                      <td>{row.solves}</td>
                      <td>{row.bestMoves ?? '–'}</td>
                      <td>{row.bestTimeMs === null ? '–' : formatTime(row.bestTimeMs)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <h2 id="mix-recent-title">Recent {level} puzzles</h2>
            {shown.recent.length === 0 ? (
              <p className="muted">None yet.</p>
            ) : (
              <ol className="mix-recent" aria-labelledby="mix-recent-title">
                {[...shown.recent].reverse().map((attempt, i) => (
                  <li key={`${attempt.at}-${i}`}>{describeAttempt(attempt)}</li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <section className="panel play" aria-label="Cube">
          {phase.kind === 'idle' && <p className="muted">Pick a difficulty and press Mix.</p>}
          {phase.kind === 'making' && (
            <p role="status">
              {phase.level === 'Hard'
                ? 'Making a random cube and solving it to get its scramble. The first time, the solver has to be fetched and started, which takes a moment.'
                : 'Making a puzzle…'}
            </p>
          )}
          {phase.kind === 'failed' && (
            <div className="limit" role="alert">
              <h2>No puzzle this time</h2>
              <p>Something went wrong while making a {phase.level} puzzle: {phase.message}</p>
              <div className="button-row">
                <button type="button" className="button primary" onClick={() => void make(phase.level)}>
                  Try again
                </button>
              </div>
            </div>
          )}
          {phase.kind === 'ready' && (
            // Keyed so that every new puzzle starts a fresh attempt.
            <MixGame key={phase.id} puzzle={phase.puzzle} onRecord={record} onNew={() => void make(phase.puzzle.level)} />
          )}
        </section>
      </div>
    </div>
  );
}

function describeAttempt(attempt: MixAttempt): string {
  const outcome = attempt.solved
    ? `Solved in ${moves(attempt.moves)}, ${formatTime(attempt.timeMs)}`
    : `Not solved (${moves(attempt.moves)} made)`;
  return attempt.optimum === null ? outcome : `${outcome}. Solvable in ${attempt.optimum}.`;
}

/** What the user is told about the puzzle in front of them. */
function PuzzleFacts({ puzzle }: { puzzle: MixPuzzle }) {
  if (puzzle.optimum !== null) {
    return (
      <>
        <h2>This puzzle</h2>
        <p className="mix-fact" role="status">
          Solvable in {moves(puzzle.optimum)}, and not in fewer.
        </p>
      </>
    );
  }
  return (
    <>
      <h2>This puzzle</h2>
      <p className="mix-fact" role="status">
        A cube in a completely random position. This scramble makes it from a solved cube ({moves(countMoves(puzzle.scramble))}):
      </p>
      <p className="moves" aria-label="Scramble">
        {puzzle.scramble}
      </p>
    </>
  );
}

interface GameProps {
  puzzle: MixPuzzle;
  onRecord(attempt: NewMixAttempt): void | Promise<void>;
  onNew(): void;
}

/** One MIX puzzle on a cube, from its first turn to the moment it is solved or left. */
function MixGame({ puzzle, onRecord, onNew }: GameProps) {
  const setup = useMemo(
    () => ({ start: puzzle.start, goal: solvedState(), mask: fullMask(), constraints: undefined }),
    [puzzle],
  );
  const solution = useMemo(() => parseMoves(puzzle.solution), [puzzle]);
  const { state, move, double, undo, reset, replay } = useCubeSession(setup, { replayAnytime: true });
  const elapsed = useElapsed(state);
  const cubeRef = useRef<Cube3DHandle>(null);
  useMoveKeys(move, double, undo);

  // A puzzle is recorded once: as solved the first time it is solved without the solution having
  // been shown, and otherwise as not solved when it is left, if any turn was made on it.
  const recorded = useRef(false);
  const latest = useRef(state);
  latest.current = state;
  const recordOnce = useCallback(
    (solved: boolean, moveTotal: number, timeMs: number) => {
      if (recorded.current) return;
      recorded.current = true;
      void onRecord({ level: puzzle.level, solved, moves: moveTotal, timeMs, optimum: puzzle.optimum });
    },
    [onRecord, puzzle],
  );

  useEffect(() => {
    if (state.result) recordOnce(!state.result.solutionViewed, state.result.moves, state.result.timeMs);
  }, [state.result, recordOnce]);

  useEffect(
    () => () => {
      const last = latest.current;
      const lastTurn = last.moves[last.moves.length - 1];
      if (lastTurn) recordOnce(false, moveCount(last), lastTurn.t);
    },
    [recordOnce],
  );

  const playable = canMove(state);
  const showSolution = () => replay('reference', solution);
  const replayOwn = (own: readonly Move[]) => replay('own', own);
  const shownBeforeSolving = state.solutionViewed && !state.result;

  return (
    <>
      {state.result && (
        <ResultPanel
          scoring={{ bestKnownMoves: mixBestKnown(puzzle), provenOptimal: puzzle.optimum !== null }}
          reference={solution}
          session={state}
          best={undefined}
          algorithmSaved={false}
          onViewSolution={showSolution}
          onReplayOwn={replayOwn}
          onRetry={reset}
          actions={
            <button type="button" className="button primary" onClick={onNew}>
              New mix
            </button>
          }
        />
      )}
      {state.result?.solutionViewed && (
        <p className="notice" role="status">
          The solution had been shown before this solve, so it is listed as not solved in your practice.
        </p>
      )}

      {shownBeforeSolving && (
        <div className="limit" role="status">
          <h2>A solution</h2>
          <p>
            {puzzle.optimum !== null ? `The shortest way, ${moves(puzzle.optimum)}:` : `The computer's way, ${moves(solution.length)}:`}
          </p>
          <p className="moves">{puzzle.solution}</p>
          <div className="button-row">
            <button type="button" className="button" onClick={reset} disabled={state.status === 'replaying'}>
              Try it yourself
            </button>
            <button type="button" className="button primary" onClick={onNew}>
              New mix
            </button>
          </div>
        </div>
      )}

      <div className="stage">
        <Cube3D ref={cubeRef} state={state.cube} transition={state.transition} />
        <button type="button" className="button small reset-view" onClick={() => cubeRef.current?.resetView()}>
          Reset view
        </button>
        <p className="stage-tip muted">Drag to look around</p>
      </div>

      <dl className="stats">
        <div>
          <dt>Moves</dt>
          <dd>{moveCount(state)}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{formatTime(elapsed)}</dd>
        </div>
      </dl>

      <MoveButtons onMove={move} disabled={!playable} />

      <div className="button-row">
        <button type="button" className="button" onClick={undo} disabled={!playable || state.undoStack.length === 0}>
          Undo
        </button>
        <button type="button" className="button" onClick={reset} disabled={state.status === 'ready'}>
          Reset
        </button>
        {!state.result && (
          <button type="button" className="button" onClick={showSolution} disabled={state.status === 'replaying'}>
            Give up and show a solution
          </button>
        )}
      </div>

      <KeyMap />
    </>
  );
}
