/**
 * MIX on a puzzle of the shared core (every puzzle but the 3x3, whose MIX is
 * pages/MixPage.tsx as it has always been). Like there, it is not ranked:
 * nothing here is a problem, and the only thing kept is a small set of
 * personal stats, per puzzle and difficulty.
 *
 * The page is laid out exactly as the 3x3's. What differs is underneath: the
 * puzzle comes from the registry, the puzzles are made in the solver worker
 * (mix/puzzleMix.ts), and turns are made by dragging, typing or the buttons.
 *
 * Loaded only when a puzzle other than the 3x3 is picked on the MIX page.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { KeyMap } from '../components/KeyMap';
import { PuzzleMoveInput, PuzzleResult, PuzzleStage, ReplayText, usePuzzleKeys } from '../components/PuzzlePlay';
import type { PuzzleMove } from '../core/frame';
import { countMoves } from '../core/metric';
import { solvedTest } from '../core/model';
import type { PuzzleKit } from '../puzzles/kits';
import type { PuzzleEntry } from '../puzzles/registry';
import { canTurn, puzzleMoveCount, type PuzzleSetup } from '../session/puzzleSession';
import { formatTime } from '../session/useCubeSession';
import { usePuzzleElapsed, usePuzzleSession } from '../session/usePuzzleSession';
import { EMPTY_MIX_STATS, type MixAttempt, type NewMixAttempt } from '../storage';
import { useMixStats } from '../storage/useMixStats';
import { MIX_LEVELS, type MixLevel } from './generate';
import { levelSays, mixPlan, type PuzzleMix } from './puzzleMixPlan';

type Phase =
  | { readonly kind: 'idle' }
  | { readonly kind: 'making'; readonly level: MixLevel }
  | { readonly kind: 'ready'; readonly mix: PuzzleMix; readonly id: number }
  | { readonly kind: 'failed'; readonly level: MixLevel; readonly message: string };

const plural = (count: number) => `${count} ${count === 1 ? 'move' : 'moves'}`;
/** Text this long is shown in a box of its own that scrolls. */
const isLong = (text: string) => text.length > 120;

interface Props {
  entry: PuzzleEntry;
  /** The puzzle picker, which the MIX page owns. */
  picker: ReactNode;
}

export default function PuzzleMixView({ entry, picker }: Props) {
  const plan = mixPlan(entry.id);
  const [kit, setKit] = useState<PuzzleKit | null>(null);
  const [level, setLevel] = useState<MixLevel>('Easy');
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const { stats, record } = useMixStats(entry.id);
  /** Counts the requests, so that a puzzle that arrives after a newer request is dropped. */
  const requests = useRef(0);

  // The puzzle itself (its pieces, its notation, how it is drawn) is fetched when the page opens.
  const [loadProblem, setLoadProblem] = useState('');
  useEffect(() => {
    let current = true;
    entry.load().then(
      (loaded) => current && setKit(loaded),
      (error: unknown) => current && setLoadProblem(error instanceof Error ? error.message : String(error)),
    );
    return () => {
      current = false;
    };
  }, [entry]);

  const make = useCallback(
    async (wanted: MixLevel) => {
      const mine = ++requests.current;
      setLevel(wanted);
      setPhase({ kind: 'making', level: wanted });
      try {
        // The worker that makes and solves these puzzles is fetched and started only now, the first time it is wanted.
        const { mixInWorker } = await import('../solvers/browser');
        const mix = await mixInWorker(entry.id, wanted);
        if (requests.current === mine) setPhase({ kind: 'ready', mix, id: mine });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (requests.current === mine) setPhase({ kind: 'failed', level: wanted, message });
      }
    },
    [entry.id],
  );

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
          {plan ? (
            <>
              <div className="mix-levels" role="radiogroup" aria-labelledby="mix-level">
                {MIX_LEVELS.map((option) => (
                  <button key={option} type="button" role="radio" aria-checked={level === option} className="mix-level" onClick={() => setLevel(option)}>
                    <span className={`difficulty ${option.toLowerCase()}`}>{option}</span>
                    <span className="muted">{levelSays(plan, option)}</span>
                  </button>
                ))}
              </div>
              <div className="button-row">
                <button type="button" className="button primary" onClick={() => void make(level)} disabled={phase.kind === 'making' || !kit}>
                  {phase.kind === 'idle' ? 'Mix' : 'New mix'}
                </button>
              </div>
            </>
          ) : (
            <p className="muted">There are no practice puzzles for the {entry.name} yet.</p>
          )}

          {phase.kind === 'ready' && kit && <PuzzleFacts mix={phase.mix} name={entry.name} />}
        </section>

        <div className="side-panels">
          <section className="panel" aria-labelledby="mix-stats-title">
            <h2 id="mix-stats-title">Your practice on the {entry.name}</h2>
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

        <section className="panel play" aria-label="Puzzle">
          {!kit && !loadProblem && <p className="muted">Loading the {entry.name}…</p>}
          {loadProblem && (
            <p className="notice" role="alert">
              The {entry.name} could not be loaded: {loadProblem} Reload the page to try again.
            </p>
          )}
          {kit && phase.kind === 'idle' && <p className="muted">Pick a difficulty and press Mix.</p>}
          {phase.kind === 'making' && (
            <p role="status">
              {phase.level === 'Hard'
                ? 'Making a puzzle. The first time, the part of the site that does this has to be fetched and started, which takes a moment.'
                : 'Making a puzzle and checking that nothing shorter solves it. On the big cubes this takes a moment.'}
            </p>
          )}
          {phase.kind === 'failed' && (
            <div className="limit" role="alert">
              <h2>No puzzle this time</h2>
              <p>
                Something went wrong while making a {phase.level} puzzle: {phase.message}
              </p>
              <div className="button-row">
                <button type="button" className="button primary" onClick={() => void make(phase.level)}>
                  Try again
                </button>
              </div>
            </div>
          )}
          {kit && phase.kind === 'ready' && (
            // Keyed so that every new puzzle starts a fresh attempt.
            <PuzzleMixGame key={phase.id} kit={kit} mix={phase.mix} onRecord={record} onNew={() => void make(phase.mix.level)} />
          )}
        </section>
      </div>
    </div>
  );
}

function describeAttempt(attempt: MixAttempt): string {
  const outcome = attempt.solved ? `Solved in ${plural(attempt.moves)}, ${formatTime(attempt.timeMs)}` : `Not solved (${plural(attempt.moves)} made)`;
  return attempt.optimum === null ? outcome : `${outcome}. Solvable in ${attempt.optimum}.`;
}

/** What the user is told about the puzzle in front of them. Nothing is said that has not been checked. */
function PuzzleFacts({ mix, name }: { mix: PuzzleMix; name: string }) {
  const scramble = mix.scramble && (
    <p className={isLong(mix.scramble) ? 'moves long' : 'moves'} aria-label="Scramble" tabIndex={isLong(mix.scramble) ? 0 : undefined}>
      {mix.scramble}
    </p>
  );
  return (
    <>
      <h2>This puzzle</h2>
      {mix.made === 'few moves' && (
        <p className="mix-fact" role="status">
          Solvable in {plural(mix.optimum!)}, and not in fewer.
        </p>
      )}
      {mix.made === 'random state' && mix.scramble !== null && (
        <p className="mix-fact" role="status">
          A {name} in a completely random position. This scramble makes it from a solved one, and no shorter sequence does (
          {plural(mix.optimum!)}):
        </p>
      )}
      {mix.made === 'random state' && mix.scramble === null && (
        <p className="mix-fact" role="status">
          A {name} in a completely random position: every position that turning can reach is equally likely. There is no
          scramble to show for it, because the shortest sequence we can find that makes this position is far too long to
          follow by hand.
        </p>
      )}
      {mix.made === 'random moves' && (
        <p className="mix-fact" role="status">
          A {name} scrambled with {mix.scramble!.split(' ').length} random moves, which is how the biggest cubes are scrambled in
          competitions. The scramble, from a solved cube:
        </p>
      )}
      {scramble}
    </>
  );
}

/** A solution that can be shown: the moves, and what kind of solution it is, said honestly. */
interface KnownSolution {
  readonly moves: readonly PuzzleMove[];
  readonly says: string;
}

interface GameProps {
  kit: PuzzleKit;
  mix: PuzzleMix;
  onRecord(attempt: NewMixAttempt): void | Promise<void>;
  onNew(): void;
}

/** One MIX puzzle, from its first turn to the moment it is solved or left. */
function PuzzleMixGame({ kit, mix, onRecord, onNew }: GameProps) {
  const { puzzle, notation } = kit;
  const setup = useMemo<PuzzleSetup>(() => ({ puzzle, start: Uint16Array.from(mix.start), isGoal: solvedTest(puzzle) }), [puzzle, mix]);
  const { state, move, dragged, moves: typedMoves, double, undo, reset, replay } = usePuzzleSession(setup, { replayAnytime: true });
  const elapsed = usePuzzleElapsed(state);
  usePuzzleKeys(kit, move, double, undo);

  // The solution that came with the puzzle, or, where none did, the solver's, asked for when it is first wanted.
  const [solution, setSolution] = useState<KnownSolution | null>(() => {
    if (mix.solution === null) return null;
    const known = notation.parse(mix.solution);
    const count = plural(countMoves(puzzle, known));
    return {
      moves: known,
      says:
        mix.solutionIs === 'shortest'
          ? `The shortest way, ${count}:`
          : `The scramble played backwards, ${count}. It solves the cube, but it is not a short way: nobody knows the shortest for a position like this.`,
    };
  });
  const [solving, setSolving] = useState(false);
  const [problem, setProblem] = useState('');

  // A puzzle is recorded once: as solved the first time it is solved without a solution having
  // been shown, and otherwise as not solved when it is left, if any turn was made on it.
  const recorded = useRef(false);
  const latest = useRef(state);
  latest.current = state;
  const recordOnce = useCallback(
    (solved: boolean, moveTotal: number, timeMs: number) => {
      if (recorded.current) return;
      recorded.current = true;
      void onRecord({ puzzle: mix.puzzleId, level: mix.level, solved, moves: moveTotal, timeMs, optimum: mix.optimum });
    },
    [onRecord, mix],
  );

  useEffect(() => {
    if (state.result) recordOnce(!state.result.solutionViewed, state.result.moves, state.result.timeMs);
  }, [state.result, recordOnce]);

  useEffect(
    () => () => {
      const last = latest.current;
      const lastTurn = last.moves[last.moves.length - 1];
      if (lastTurn) recordOnce(false, puzzleMoveCount(puzzle, last), lastTurn.t);
    },
    [recordOnce, puzzle],
  );

  const playable = canTurn(state);

  const showSolution = async () => {
    let known = solution;
    if (!known) {
      setSolving(true);
      setProblem('');
      try {
        const { solveInWorker } = await import('../solvers/browser');
        const solved = await solveInWorker(mix.puzzleId, setup.start);
        known = {
          moves: solved.moves,
          says: `A solution found by computer, ${plural(countMoves(puzzle, solved.moves))}. It is correct, but nowhere near the shortest. How it works: ${solved.method}`,
        };
        setSolution(known);
      } catch (error) {
        setProblem(error instanceof Error ? error.message : String(error));
      } finally {
        setSolving(false);
      }
    }
    if (known) replay('reference', known.moves);
  };
  const shownBeforeSolving = state.solutionViewed && !state.result;
  const solutionText = solution ? notation.format(solution.moves) : '';

  return (
    <>
      {state.result && (
        <PuzzleResult
          kit={kit}
          session={state}
          scoring={mix.optimum === null ? null : { bestKnownMoves: mix.optimum, provenOptimal: true }}
          solutionButton="Show a solution"
          onViewSolution={() => void showSolution()}
          onReplayOwn={(own) => replay('own', own)}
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
          A solution had been shown before this solve, so it is listed as not solved in your practice.
        </p>
      )}

      {solution && state.solutionViewed && (
        <div className={state.result ? 'algorithm' : 'limit'} role="status">
          <h2>A solution</h2>
          <p>{solution.says}</p>
          {state.replay?.source === 'reference' ? (
            <ReplayText kit={kit} replay={state.replay} label="The solution being played" />
          ) : (
            <p className={isLong(solutionText) ? 'moves long' : 'moves'}>{solutionText}</p>
          )}
          {shownBeforeSolving && (
            <div className="button-row">
              <button type="button" className="button" onClick={reset} disabled={state.status === 'replaying'}>
                Try it yourself
              </button>
              <button type="button" className="button primary" onClick={onNew}>
                New mix
              </button>
            </div>
          )}
        </div>
      )}
      {problem && (
        <p className="notice" role="alert">
          No solution this time: {problem}
        </p>
      )}

      <PuzzleStage kit={kit} session={state} onDragged={dragged} locked={!playable} />

      <dl className="stats">
        <div>
          <dt>Moves</dt>
          <dd>{puzzleMoveCount(puzzle, state)}</dd>
        </div>
        <div>
          <dt>Time</dt>
          <dd>{formatTime(elapsed)}</dd>
        </div>
      </dl>

      <PuzzleMoveInput kit={kit} disabled={!playable} onMove={move} onMoves={typedMoves} />

      <div className="button-row">
        <button type="button" className="button" onClick={undo} disabled={!playable || state.undoStack.length === 0}>
          Undo
        </button>
        <button type="button" className="button" onClick={reset} disabled={state.status === 'ready'}>
          Reset
        </button>
        {!state.result && (
          <button type="button" className="button" onClick={() => void showSolution()} disabled={state.status === 'replaying' || solving}>
            {solving ? 'Working out a solution…' : 'Give up and show a solution'}
          </button>
        )}
      </div>

      <KeyMap />
    </>
  );
}
