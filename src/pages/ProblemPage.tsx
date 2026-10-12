import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Cube3D, type Cube3DHandle } from '../components/Cube3D';
import { FaceMosaic } from '../components/FaceMosaic';
import { GoalNet } from '../components/GoalNet';
import { Hints } from '../components/Hints';
import { KeyMap } from '../components/KeyMap';
import { MoveButtons } from '../components/MoveButtons';
import { ReloadNotice } from '../components/ReloadNotice';
import { ResultPanel } from '../components/ResultPanel';
import { SavedAlgorithms } from '../components/SavedAlgorithms';
import type { Move } from '../engine';
import { summaryOf, type ProblemSummary } from '../problems/catalog';
import { toPlayable, type Playable } from '../problems/resolve';
import { isAnswerProblem, type Problem } from '../problems/types';
import { canMove, moveCount } from '../session/session';
import { formatTime, useAttemptRecorder, useCubeSession, useElapsed } from '../session/useCubeSession';
import { useMoveKeys } from '../session/useMoveKeys';
import { store } from '../storage';
import { useProgress } from '../storage/useProgress';
import { useSavedAlgorithms } from '../storage/useSavedAlgorithms';
import { AnswerProblemView } from './AnswerProblemView';
import { navFor, type ProblemNav } from './problemNav';
import { useProblem } from './useProblems';

/**
 * The page of a problem on a puzzle of the shared core (every puzzle but the
 * 3x3). It brings in the core, so it is fetched only when such a problem is opened.
 */
const PuzzleProblemPage = lazy(() => import('./PuzzleProblemPage'));

export function ProblemPage() {
  const { id } = useParams();
  // The index knows every problem, so a wrong address is known to be wrong at once, without fetching anything.
  const summary = id ? summaryOf(id) : undefined;
  if (!summary) return <ProblemNotFound />;
  // Keyed so that moving to another problem starts a fresh attempt or a clean answer.
  return <FetchedProblemPage key={summary.id} summary={summary} />;
}

function ProblemNotFound() {
  return (
    <div className="page narrow">
      <h1>Problem not found</h1>
      <p>
        <Link to="/">Back to the problem list</Link>
      </p>
    </div>
  );
}

/**
 * A problem's page once its full data is here. The data (start, goal, hints,
 * reference) is not part of the first load: it is fetched when a problem of
 * its track is first opened, and until then the page says so under the title,
 * which the index already has.
 */
function FetchedProblemPage({ summary }: { summary: ProblemSummary }) {
  const fetched = useProblem(summary.id);
  if (fetched.status !== 'ready') {
    return (
      <div className="page narrow">
        <h1>
          {summary.number}. {summary.title}
        </h1>
        {fetched.status === 'loading' ? (
          <p className="muted" role="status">
            Loading the problem…
          </p>
        ) : (
          <ReloadNotice title="The problem could not be loaded" message={fetched.message} />
        )}
        <p>
          <Link to="/">Back to the problem list</Link>
        </p>
      </div>
    );
  }
  const problem = fetched.value;
  if (!problem) return <ProblemNotFound />;
  if (problem.puzzle !== '3x3') {
    return (
      <Suspense fallback={<p className="page muted">Loading the {problem.puzzle}…</p>}>
        <PuzzleProblemPage problem={problem} nav={navFor(problem)} />
      </Suspense>
    );
  }
  if (isAnswerProblem(problem)) return <AnswerProblemView problem={problem} nav={navFor(problem)} />;
  return <PlayablePage problem={problem} nav={navFor(problem)} />;
}

/** The page of a problem that is played by turning cubes, or a note that its kind has no page yet. */
export function PlayablePage({ problem, nav }: { problem: Problem; nav: ProblemNav }) {
  const play = useMemo(() => toPlayable(problem), [problem]);
  if (!play) {
    return (
      <div className="page narrow">
        <h1>
          {problem.number}. {problem.title}
        </h1>
        <p>This kind of problem cannot be played yet.</p>
        <p>
          <Link to={nav.back.to}>{nav.back.label}</Link>
        </p>
      </div>
    );
  }
  return <PlayView play={play} nav={nav} />;
}

/**
 * One or more cubes taken through one or more stages. The usual problem is one
 * cube and one stage. A multi problem with shared moves shows its cubes side by
 * side and turns them together; one with independent moves shows a picture of
 * all the cubes, in which one is selected, and a single 3D cube for that one.
 * A chain shows which stage is being worked on.
 */
function PlayView({ play, nav }: { play: Playable; nav: ProblemNav }) {
  const { problem, setup } = play;
  const { state, move, double, undo, reset, replay, select, noteSolutionViewed } = useCubeSession(setup);
  const elapsed = useElapsed(state);
  const { progress, recordSolve } = useProgress();
  const { algorithms, save: saveAlgorithm, remove: deleteAlgorithm } = useSavedAlgorithms(problem.id);
  const saveIfAbandoned = useAttemptRecorder(problem, state);
  const cubeRefs = useRef<(Cube3DHandle | null)[]>([]);
  const limitRef = useRef<HTMLElement>(null);
  /** The solve (by its result) whose algorithm has been saved, so it cannot be saved twice. */
  const [savedResult, setSavedResult] = useState<object | null>(null);

  const playable = canMove(state);
  const stageCount = setup.stages.length;
  const staged = stageCount > 1;
  const several = setup.starts.length > 1;
  /** Each cube has its own moves: one is selected, and only that one is shown in 3D and turned. */
  const independent = setup.mode === 'independent';
  /** How many cubes sit side by side when they are drawn as one flat picture. */
  const columns = Math.ceil(Math.sqrt(setup.starts.length));
  /** The stage whose goal is on show: the one being worked on, or the last once all are done. */
  const shownStage = Math.min(state.stage, stageCount - 1);
  const goals = setup.stages[shownStage].goals;
  const masked = goals.some(({ mask }) => mask.some((counts) => !counts));
  const allowedFaces = problem.constraints?.allowedMoves;
  const maxMoves = problem.constraints?.maxMoves;

  // Save the solve once, when the result first appears.
  useEffect(() => {
    if (state.result) void recordSolve(problem.id, state.result);
  }, [state.result, problem.id, recordSolve]);

  // On a small screen the turn buttons are below the cube, so bring the notice into view.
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
    replay('reference', play.reference, play.referenceTargets);
  };
  const replayOwn = (moves: readonly Move[], targets?: readonly number[]) => replay('own', moves, targets);

  /** Reset ends the current attempt (stored as abandoned if unfinished) and starts a new one. */
  const startOver = () => {
    saveIfAbandoned();
    reset();
  };

  const saveCurrentAlgorithm = (rawMoves: string, simplifiedMoves: string) => {
    if (!state.result) return;
    setSavedResult(state.result);
    void saveAlgorithm({
      problemId: problem.id,
      rawMoves,
      simplifiedMoves,
      moveCount: state.result.moves,
      timeMs: state.result.timeMs,
    });
  };

  useMoveKeys(move, double, undo);

  // With independent moves there is one 3D cube, for the selected cube; otherwise one for each cube.
  const live = independent ? [state.active] : state.cubes.map((_, i) => i);
  const cubes = live.map((i, slot) => (
    <div className="stage" key={slot}>
      <Cube3D
        ref={(handle) => {
          cubeRefs.current[slot] = handle;
        }}
        state={state.cubes[i]}
        transition={state.transition}
      />
      {several && <p className="stage-label">{play.cubeLabels[i]}</p>}
      <button type="button" className="button small reset-view" onClick={() => cubeRefs.current[slot]?.resetView()}>
        Reset view
      </button>
      <p className="stage-tip muted">Drag to look around</p>
    </div>
  ));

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
          {(problem.constraints || several) && (
            <ul className="rules" aria-label="Rules for this problem">
              {several && !independent && <li>Every turn is made on all {setup.starts.length} cubes at once.</li>}
              {independent && <li>Each cube is turned by itself. Pick the cube to turn, then turn it.</li>}
              {allowedFaces && <li>Only these faces may be turned: {allowedFaces.join(', ')}.</li>}
              {maxMoves !== undefined && (
                <li>
                  At most {maxMoves} {maxMoves === 1 ? 'move' : 'moves'}. One more ends the attempt.
                </li>
              )}
            </ul>
          )}

          {staged && (
            <>
              <h2>Stages</h2>
              <ol className="stage-list">
                {play.stageTitles.map((title, i) => (
                  <li
                    key={i}
                    className={i < state.stage ? 'done' : i === state.stage ? 'current' : undefined}
                    aria-current={i === state.stage ? 'step' : undefined}
                  >
                    <span className="stage-mark" aria-hidden="true">
                      {i < state.stage ? '✓' : i + 1}
                    </span>
                    {title}
                    {i < state.stage && <span className="visually-hidden"> (done)</span>}
                  </li>
                ))}
              </ol>
            </>
          )}

          <h2>
            {staged
              ? `Goal of stage ${shownStage + 1}: ${play.stageTitles[shownStage]}`
              : several && !play.faceGoals
                ? 'Goals'
                : 'Goal'}
          </h2>
          {play.faceGoals && (
            <>
              <FaceMosaic
                tiles={goals.map(({ goal }, i) => ({ state: goal, face: play.faceGoals![i], label: play.cubeLabels[i] }))}
                columns={columns}
                label={`Goal for ${problem.title}: the faces that count, side by side as one picture`}
              />
              <p className="muted caption">
                One face of each cube, side by side. Only these faces count; the rest of each cube can be anything.
              </p>
            </>
          )}
          {!play.faceGoals && goals.map(({ goal, mask }, i) => {
            const whose = several ? `${play.cubeLabels[i]} of ${problem.title}` : problem.title;
            const net = (
              <GoalNet
                state={goal}
                mask={mask}
                label={`Goal for ${whose}, shown as an unfolded cube${mask.some((counts) => !counts) ? '. Grey stickers can be any colour' : ''}.`}
              />
            );
            return several ? (
              <figure className="goal-figure" key={i}>
                <figcaption>{play.cubeLabels[i]}</figcaption>
                {net}
              </figure>
            ) : (
              <div key={i}>{net}</div>
            );
          })}
          {!play.faceGoals && (
            <p className="muted caption">
              The cube unfolded: U is the top face, F the front.
              {masked && ' Grey stickers can be any colour.'}
            </p>
          )}
        </section>

        <div className="side-panels">
          <div className="panel">
            <Hints problem={problem} onSolutionRevealed={solutionShown} />
          </div>
          <SavedAlgorithms algorithms={algorithms} onDelete={(id) => void deleteAlgorithm(id)} />
        </div>

        <section className="panel play" aria-label={several ? 'Cubes' : 'Cube'}>
          {state.result && (
            <ResultPanel
              scoring={play}
              reference={play.reference}
              session={state}
              best={progress[problem.id]}
              nav={nav}
              stageTitles={play.stageTitles}
              cubeLabels={independent ? play.cubeLabels : undefined}
              algorithmSaved={savedResult === state.result}
              onViewSolution={viewSolution}
              onReplayOwn={replayOwn}
              // Several move lists do not fit the saved list, which holds one sequence per entry.
              onSaveAlgorithm={independent ? undefined : saveCurrentAlgorithm}
              onRetry={startOver}
            />
          )}

          {state.status === 'limit' && (
            <section className="limit" ref={limitRef} role="status" aria-labelledby="limit-heading">
              <h2 id="limit-heading">Move limit reached</h2>
              <p>
                This problem allows at most {maxMoves} {maxMoves === 1 ? 'move' : 'moves'}, and that was move{' '}
                {moveCount(state)}. Reset to try again.
              </p>
              <div className="button-row">
                <button type="button" className="button primary" onClick={startOver}>
                  Reset
                </button>
              </div>
            </section>
          )}

          {staged && state.stage > 0 && !state.result && (
            <p className="notice" role="status" key={state.stage}>
              Stage {state.stage} done: {play.stageTitles[state.stage - 1]}. Now stage {state.stage + 1}:{' '}
              {play.stageTitles[state.stage]}.
            </p>
          )}

          {independent && (
            <div className="cube-picker">
              <h2 id="picker-title">{play.faceGoals ? 'Your picture' : 'Your cubes'}</h2>
              {play.faceGoals ? (
                <FaceMosaic
                  tiles={state.cubes.map((cube, i) => ({ state: cube, face: play.faceGoals![i], label: play.cubeLabels[i] }))}
                  columns={columns}
                  label="Your picture so far. Choose the cube to turn."
                  selected={state.active}
                  onSelect={select}
                />
              ) : (
                <div className="button-row" role="radiogroup" aria-labelledby="picker-title">
                  {play.cubeLabels.map((label, i) => (
                    <button key={i} type="button" role="radio" aria-checked={state.active === i} className="button" onClick={() => select(i)}>
                      {label}
                    </button>
                  ))}
                </div>
              )}
              <p className="muted caption">
                Click a cube to select it. {play.cubeLabels[state.active]} is selected: it is the one shown below, and the one
                your turns go to.
              </p>
            </div>
          )}

          {several && !independent ? <div className="cube-row">{cubes}</div> : cubes[0]}

          <dl className="stats">
            <div>
              <dt>Moves</dt>
              <dd>
                {moveCount(state)}
                {maxMoves !== undefined && <span className="stat-limit"> / {maxMoves}</span>}
              </dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd>{formatTime(elapsed)}</dd>
            </div>
            {independent && (
              <div>
                <dt>Cube</dt>
                <dd>
                  {state.active + 1}
                  <span className="stat-limit"> / {setup.starts.length}</span>
                </dd>
              </div>
            )}
            {staged && (
              <div>
                <dt>Stage</dt>
                <dd>
                  {shownStage + 1}
                  <span className="stat-limit"> / {stageCount}</span>
                </dd>
              </div>
            )}
          </dl>

          <MoveButtons onMove={move} disabled={!playable} allowedFaces={allowedFaces} />
          {state.rejected && allowedFaces && (
            <p className="notice" role="status" key={state.rejected.seq}>
              {state.rejected.face} did not turn: this problem only allows turns of {allowedFaces.join(', ')}.
            </p>
          )}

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
