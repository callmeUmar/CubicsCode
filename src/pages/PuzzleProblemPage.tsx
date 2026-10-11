/**
 * The page of a problem on a puzzle of the shared core (every puzzle but the
 * 3x3, whose pages are ProblemPage.tsx and AnswerProblemView.tsx as they have
 * always been). Three kinds of problem exist on these puzzles so far:
 *
 *   match     turn the puzzle from a start until it shows a goal picture
 *   possible  say whether a position can be reached by turning the puzzle
 *   cycle     say how many times a sequence must be done to come back
 *
 * The pages are laid out like the 3x3's. What differs is underneath: the
 * puzzle comes from the registry, turns are made by dragging, typing or the
 * buttons, and moves are counted in the puzzle's own metric.
 *
 * It brings in the core, so ProblemPage fetches it only when such a problem is opened.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CubeNet } from '../components/CubeNet';
import { Hints } from '../components/Hints';
import { KeyMap } from '../components/KeyMap';
import { PuzzleMoveInput, PuzzleResult, PuzzleStage, ReplayText, usePuzzleKeys } from '../components/PuzzlePlay';
import { countMoves } from '../core/metric';
import { applyMoves, picture, solvedState } from '../core/model';
import type { CycleProblem, MatchProblem, PossibleProblem, Problem } from '../problems/types';
import { allowedBlocks, resolvePuzzleCycle, resolvePuzzleMatch, resolvePuzzlePossible, type PuzzleContext } from '../problems/resolvePuzzle';
import { cubeKit } from '../puzzles/cubeKit';
import type { PuzzleKit } from '../puzzles/kits';
import { judgeCount, parseCount } from '../session/answers';
import { canTurn, puzzleMoveCount, type PuzzleSetup, type PuzzleTransition } from '../session/puzzleSession';
import { formatTime } from '../session/useCubeSession';
import { usePuzzleAttemptRecorder, usePuzzleElapsed, usePuzzleSession } from '../session/usePuzzleSession';
import { store } from '../storage';
import { useProgress } from '../storage/useProgress';
import { AnswerFrame, Outcome, progressLine, useAnswers } from './AnswerProblemView';
import type { ProblemNav } from './problemNav';

interface ViewProps<P extends Problem> {
  problem: P;
  nav: ProblemNav;
}

const plural = (count: number) => `${count} ${count === 1 ? 'move' : 'moves'}`;
/** What the 3D view needs to draw a puzzle that has been read for a problem. */
const kitOf = (context: PuzzleContext): PuzzleKit => cubeKit(context.size);
/** A puzzle that is only shown, never turned. */
const STILL: PuzzleTransition = { kind: 'jump', seq: 0 };
/** How the unfolded picture is read, said under it. */
const NET_KEY = 'U is the top face, F the front.';

export default function PuzzleProblemPage({ problem, nav }: ViewProps<Problem>) {
  switch (problem.kind) {
    case 'match':
      return <MatchView problem={problem} nav={nav} />;
    case 'possible':
      return <PossibleView problem={problem} nav={nav} />;
    case 'cycle':
      return <CycleView problem={problem} nav={nav} />;
    default:
      return (
        <div className="page narrow">
          <h1>
            {problem.number}. {problem.title}
          </h1>
          <p>This kind of problem cannot be played on this puzzle yet.</p>
          <p>
            <Link to={nav.back.to}>{nav.back.label}</Link>
          </p>
        </div>
      );
  }
}

// --- match -------------------------------------------------------------------

function MatchView({ problem, nav }: ViewProps<MatchProblem>) {
  const resolved = useMemo(() => resolvePuzzleMatch(problem), [problem]);
  const { context, goal, mask, held, goalIsSolved, reference } = resolved;
  const { puzzle, notation, entry } = context;
  const kit = useMemo(() => kitOf(context), [context]);
  const allowed = useMemo(() => allowedBlocks(context, resolved.constraints), [context, resolved]);
  const maxMoves = resolved.constraints?.maxMoves;
  const setup = useMemo<PuzzleSetup>(
    () => ({ puzzle, start: resolved.start, isGoal: resolved.isGoal, allowed, maxMoves }),
    [puzzle, resolved, allowed, maxMoves],
  );
  const { state, move, dragged, moves: typedMoves, double, undo, reset, replay, noteSolutionViewed } = usePuzzleSession(setup);
  const elapsed = usePuzzleElapsed(state);
  const { progress, recordSolve } = useProgress();
  const saveIfAbandoned = usePuzzleAttemptRecorder(problem, setup, notation, state);
  const limitRef = useRef<HTMLElement>(null);
  usePuzzleKeys(kit, move, double, undo);

  const playable = canTurn(state);
  const masked = mask.some((counts) => !counts);

  // Save the solve once, when the result first appears.
  useEffect(() => {
    if (state.result) void recordSolve(problem.id, state.result);
  }, [state.result, problem.id, recordSolve]);

  // On a small screen the turn buttons are below the puzzle, so bring the notice into view.
  useEffect(() => {
    if (state.status === 'limit') limitRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [state.status]);

  // The reference solution may have been shown on an earlier visit.
  useEffect(() => {
    let cancelled = false;
    void store.wasSolutionViewed(problem.id).then((viewed) => {
      if (viewed && !cancelled) noteSolutionViewed();
    });
    return () => {
      cancelled = true;
    };
  }, [problem.id, noteSolutionViewed]);

  /** The reference solution is being shown: remember it, now and for later visits. */
  const solutionShown = useCallback(() => {
    noteSolutionViewed();
    void store.markSolutionViewed(problem.id);
  }, [problem.id, noteSolutionViewed]);

  const viewSolution = () => {
    solutionShown();
    replay('reference', reference);
  };

  /** Reset ends the current attempt (stored as abandoned if unfinished) and starts a new one. */
  const startOver = () => {
    saveIfAbandoned();
    reset();
  };

  return (
    <div className="page problem-page">
      <nav className="problem-nav" aria-label="Problems">
        <Link to={nav.back.to}>{nav.back.label}</Link>
        <span className="problem-nav-steps">
          {nav.previous && <Link to={nav.previous}>Previous</Link>}
          {nav.next && <Link to={nav.next}>Next</Link>}
        </span>
      </nav>

      <div className="problem-layout">
        <section className="panel info" aria-labelledby="problem-title">
          <h1 id="problem-title">
            {problem.number}. {problem.title}
          </h1>
          <p className="meta">
            <span className="puzzle-tag">{problem.puzzle}</span>
            <span className={`difficulty ${problem.difficulty.toLowerCase()}`}>{problem.difficulty}</span>
            <span className="tags">
              {problem.tags.map((tag) => (
                <span key={tag} className="tag">
                  {tag}
                </span>
              ))}
            </span>
            {progress[problem.id]?.solved && <span className="solved-badge">✓ Solved</span>}
          </p>
          <p className="description">{problem.description}</p>
          <ul className="rules" aria-label="Rules for this problem">
            {allowed && <li>Only these may be turned: {resolved.constraints!.allowedMoves!.join(', ')}.</li>}
            {maxMoves !== undefined && <li>At most {plural(maxMoves)}. One more ends the attempt.</li>}
            <li>{entry.metric.says}</li>
          </ul>

          <h2>Goal</h2>
          <CubeNet
            size={context.size}
            colours={goal}
            mask={mask}
            label={`Goal for ${problem.title}, shown as an unfolded cube${masked ? '. Grey stickers can be any colour' : ''}.`}
          />
          <p className="muted caption">
            The cube unfolded: {NET_KEY}
            {masked && ' Grey stickers can be any colour.'}{' '}
            {goalIsSolved
              ? 'It does not matter which way round the cube ends up.'
              : held === 'asShown'
                ? 'The cube must end up held as in the picture: the same picture turned over does not count.'
                : 'The cube may end up held any way round: the same picture turned over as a whole also counts.'}
          </p>
        </section>

        <div className="side-panels">
          <div className="panel">
            <Hints problem={problem} onSolutionRevealed={solutionShown} />
          </div>
        </div>

        <section className="panel play" aria-label="Puzzle">
          {state.result && (
            <PuzzleResult
              kit={kit}
              session={state}
              scoring={{ bestKnownMoves: problem.bestKnownMoves, provenOptimal: problem.provenOptimal === true }}
              best={progress[problem.id]}
              nav={nav}
              solutionButton="View solution (reference)"
              onViewSolution={viewSolution}
              onReplayOwn={(own) => replay('own', own)}
              onRetry={startOver}
            />
          )}
          {state.replay?.source === 'reference' && (
            <div className="algorithm" role="region" aria-labelledby="reference-heading">
              <h3 id="reference-heading">Reference solution</h3>
              <p className="muted">
                {problem.provenOptimal ? 'The shortest possible solution' : 'The best solution we know'}: {plural(countMoves(puzzle, reference))}. These
                are not your moves.
              </p>
              <ReplayText kit={kit} replay={state.replay} label="Reference solution" />
            </div>
          )}

          {state.status === 'limit' && (
            <section className="limit" ref={limitRef} role="status" aria-labelledby="limit-heading">
              <h2 id="limit-heading">Move limit reached</h2>
              <p>
                This problem allows at most {plural(maxMoves ?? 0)}, and that was move {puzzleMoveCount(puzzle, state)}. Reset to try again.
              </p>
              <div className="button-row">
                <button type="button" className="button primary" onClick={startOver}>
                  Reset
                </button>
              </div>
            </section>
          )}

          <PuzzleStage kit={kit} session={state} onDragged={dragged} locked={!playable} />

          <dl className="stats">
            <div>
              <dt>Moves</dt>
              <dd>
                {puzzleMoveCount(puzzle, state)}
                {maxMoves !== undefined && <span className="stat-limit"> / {maxMoves}</span>}
              </dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd>{formatTime(elapsed)}</dd>
            </div>
          </dl>

          <PuzzleMoveInput kit={kit} disabled={!playable} allowed={allowed} rejected={state.rejected} onMove={move} onMoves={typedMoves} />

          <div className="button-row">
            <button type="button" className="button" onClick={undo} disabled={!playable || state.undoStack.length === 0}>
              Undo
            </button>
            <button type="button" className="button" onClick={startOver} disabled={state.status === 'ready'}>
              Reset
            </button>
          </div>

          <KeyMap />
        </section>
      </div>
    </div>
  );
}

// --- possible ------------------------------------------------------------------

type Verdict = 'possible' | 'impossible';

function PossibleView({ problem, nav }: ViewProps<PossibleProblem>) {
  const resolved = useMemo(() => resolvePuzzlePossible(problem), [problem]);
  const { context, position } = resolved;
  const kit = useMemo(() => kitOf(context), [context]);
  const { progress, record } = useAnswers(problem);
  const [given, setGiven] = useState<Verdict | null>(null);
  // The checker decides. Validation makes sure the answer stored with the problem says the same.
  const truth: Verdict = resolved.reachable ? 'possible' : 'impossible';
  const shown = useMemo(() => (resolved.state ? { state: resolved.state, transition: STILL } : null), [resolved]);
  const { name } = context.puzzle;

  const answer = (choice: Verdict) => {
    setGiven(choice);
    record(choice, choice === truth);
  };

  return (
    <AnswerFrame
      problem={problem}
      nav={nav}
      progress={progress}
      given={
        <>
          <h2>The position</h2>
          <CubeNet size={context.size} colours={position} label={`The position of ${problem.title}, unfolded`} />
          <p className="muted caption">
            The same {name} unfolded, so that every sticker can be seen: {NET_KEY}
          </p>
        </>
      }
    >
      {shown && <PuzzleStage kit={kit} session={shown} tip={`Drag to look around. This ${name} cannot be turned.`} />}

      <h2 id="possible-question">Can a solved {name} get here by turning its layers?</h2>
      <div className="button-row" role="group" aria-labelledby="possible-question">
        {(['possible', 'impossible'] as const).map((choice) => (
          <button key={choice} type="button" className="button primary answer-button" aria-pressed={given === choice} disabled={given !== null} onClick={() => answer(choice)}>
            {choice === 'possible' ? 'Possible' : 'Impossible'}
          </button>
        ))}
      </div>

      {given !== null && (
        <Outcome right={given === truth} title={given === truth ? 'Correct' : 'Not this time'} progress={progress} nav={nav} onRetry={() => setGiven(null)}>
          <p>
            You answered “{given}”. This position is {truth}.
          </p>
          <p>{problem.explanation}</p>
          {truth === 'possible' && problem.referenceSolution && (
            <>
              <p>One sequence of turns that solves it, found by computer:</p>
              <p className="moves">{problem.referenceSolution}</p>
            </>
          )}
        </Outcome>
      )}
    </AnswerFrame>
  );
}

// --- cycle -----------------------------------------------------------------------

const times = (count: number) => (count === 1 ? 'once' : `${count} times`);

function CycleView({ problem, nav }: ViewProps<CycleProblem>) {
  // The answer is worked out here from the sequence. It is not stored anywhere.
  const resolved = useMemo(() => resolvePuzzleCycle(problem), [problem]);
  const { context, order, looksTheSameAfter } = resolved;
  const { puzzle, notation } = context;
  const { progress, record } = useAnswers(problem);
  const [text, setText] = useState('');
  /** The last count that was checked and found wrong. */
  const [wrong, setWrong] = useState<number | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  const [solved, setSolved] = useState(false);
  const sequence = notation.format(resolved.sequence);
  const solvedPicture = useMemo(() => picture(puzzle, solvedState(puzzle)), [puzzle]);
  const after = useMemo(() => picture(puzzle, applyMoves(puzzle, solvedState(puzzle), resolved.sequence)), [puzzle, resolved]);
  /** True if the puzzle looks solved before every piece is really back: pieces that look alike have changed places. */
  const looksSolvedSooner = looksTheSameAfter !== order;
  const { name } = puzzle;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const count = parseCount(text);
    setUnreadable(count === null);
    if (count === null) return;
    const right = judgeCount(count, order) === 'right';
    record(String(count), right);
    setSolved(right);
    setWrong(right ? null : count);
  };
  const retry = () => {
    setText('');
    setWrong(null);
    setUnreadable(false);
    setSolved(false);
  };

  /** What is wrong with a count that is not the answer. */
  const whyWrong = (count: number) => {
    if (judgeCount(count, order) === 'multiple') return `After doing the sequence ${times(count)} every piece is back, but not for the first time: it already was earlier.`;
    if (looksSolvedSooner && count % looksTheSameAfter === 0) {
      return `After doing the sequence ${times(count)} the ${name} looks solved, but it is not the same as at the start: some pieces that look alike have changed places.`;
    }
    return `After doing the sequence ${times(count)} the ${name} is not back as it was.`;
  };

  return (
    <AnswerFrame
      problem={problem}
      nav={nav}
      progress={progress}
      given={
        <>
          <h2>Sequence</h2>
          <p className="moves sequence">{sequence}</p>
          <h2>Start</h2>
          <CubeNet size={context.size} colours={solvedPicture} label={`A solved ${name}, unfolded`} />
          <p className="muted caption">
            A solved {name}, unfolded: {NET_KEY}
          </p>
          <h2>After doing the sequence once</h2>
          <CubeNet size={context.size} colours={after} label={`The ${name} after ${sequence} has been done once`} />
        </>
      }
    >
      <h2 id="cycle-question">How many times?</h2>
      <p>
        Starting from a solved {name}, how many times must the whole sequence be done before every piece is back in its own place, turned the way it
        started, for the first time?
      </p>
      {looksSolvedSooner && (
        <p className="muted">
          Careful: on this puzzle some pieces look exactly alike. It can look solved while two of them have changed places. That does not count: each
          piece must be back in its own place.
        </p>
      )}
      <form className="count-form" onSubmit={submit}>
        <label htmlFor="cycle-count">Number of times</label>
        <input
          id="cycle-count"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={text}
          disabled={solved}
          aria-labelledby="cycle-question"
          onChange={(event) => setText(event.target.value)}
        />
        <button type="submit" className="button primary" disabled={solved || text.trim() === ''}>
          Check answer
        </button>
      </form>

      {unreadable && (
        <p className="notice" role="status">
          Type a whole number, 1 or more, in digits.
        </p>
      )}

      {wrong !== null && !unreadable && (
        <section className="limit" role="status" aria-labelledby="wrong-heading">
          <h2 id="wrong-heading">Not {wrong}</h2>
          <p>{whyWrong(wrong)} Try another number.</p>
          {progress && <p className="muted">{progressLine(progress)}</p>}
        </section>
      )}

      {solved && (
        <Outcome right title="Correct" progress={progress} nav={nav} onRetry={retry}>
          <p>
            Every piece is first back where it started, turned as it was, after doing the sequence {times(order)}.
            {looksSolvedSooner && ` (The ${name} already looks solved after ${times(looksTheSameAfter)}, with look-alike pieces in each other's places.)`}
          </p>
        </Outcome>
      )}
    </AnswerFrame>
  );
}
