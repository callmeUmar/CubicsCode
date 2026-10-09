import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Cube3D, type Cube3DHandle } from '../components/Cube3D';
import { GoalNet } from '../components/GoalNet';
import { Hints } from '../components/Hints';
import { KeyMap } from '../components/KeyMap';
import { MoveButtons } from '../components/MoveButtons';
import { ResultPanel } from '../components/ResultPanel';
import { SavedAlgorithms } from '../components/SavedAlgorithms';
import { FACES, type Face, type Move } from '../engine';
import {
  PROBLEMS,
  getProblem,
  isAnswerProblem,
  isMatchProblem,
  resolveProblem,
  type MatchProblem,
  type Problem,
} from '../problems';
import { canMove, moveCount } from '../session/session';
import { formatTime, useAttemptRecorder, useCubeSession, useElapsed } from '../session/useCubeSession';
import { store } from '../storage';
import { useProgress } from '../storage/useProgress';
import { useSavedAlgorithms } from '../storage/useSavedAlgorithms';
import { AnswerProblemView } from './AnswerProblemView';

export function ProblemPage() {
  const { id } = useParams();
  const problem = id ? getProblem(id) : undefined;
  if (!problem) {
    return (
      <div className="page narrow">
        <h1>Problem not found</h1>
        <p>
          <Link to="/">Back to the problem list</Link>
        </p>
      </div>
    );
  }
  if (isAnswerProblem(problem)) {
    const index = PROBLEMS.indexOf(problem);
    const link = (other: Problem | undefined) => (other ? `/problems/${other.id}` : undefined);
    // Keyed so that moving to another problem starts with a clean answer.
    return (
      <AnswerProblemView
        key={problem.id}
        problem={problem}
        nav={{ back: { to: '/', label: '← All problems' }, previous: link(PROBLEMS[index - 1]), next: link(PROBLEMS[index + 1]) }}
      />
    );
  }
  if (!isMatchProblem(problem)) {
    return (
      <div className="page narrow">
        <h1>
          {problem.number}. {problem.title}
        </h1>
        <p>This kind of problem cannot be played yet.</p>
        <p>
          <Link to="/">Back to the problem list</Link>
        </p>
      </div>
    );
  }
  // Keyed so that moving to another problem starts a fresh attempt.
  return <ProblemView key={problem.id} problem={problem} />;
}

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

function ProblemView({ problem }: { problem: MatchProblem }) {
  const resolved = useMemo(() => resolveProblem(problem), [problem]);
  const { state, move, double, undo, reset, replay, noteSolutionViewed } = useCubeSession(resolved);
  const elapsed = useElapsed(state);
  const { progress, recordSolve } = useProgress();
  const { algorithms, save: saveAlgorithm, remove: deleteAlgorithm } = useSavedAlgorithms(problem.id);
  const saveIfAbandoned = useAttemptRecorder(problem, state);
  const cubeRef = useRef<Cube3DHandle>(null);
  const limitRef = useRef<HTMLElement>(null);
  /** The solve (by its result) whose algorithm has been saved, so it cannot be saved twice. */
  const [savedResult, setSavedResult] = useState<object | null>(null);

  const playable = canMove(state);
  const masked = resolved.mask.some((counts) => !counts);
  const allowedFaces = problem.constraints?.allowedMoves;
  const maxMoves = problem.constraints?.maxMoves;
  const index = PROBLEMS.indexOf(problem);
  const previous = PROBLEMS[index - 1];
  const next = PROBLEMS[index + 1];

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
    replay('reference', resolved.reference);
  };
  const replayOwn = (moves: readonly Move[]) => replay('own', moves);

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

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat || isTypingTarget(event.target)) return;
      const key = event.key.toUpperCase();
      if ((FACES as readonly string[]).includes(key)) {
        move({ face: key as Face, turns: event.shiftKey ? 3 : 1 });
      } else if (event.key === '2') {
        double();
      } else if (event.key === 'Backspace') {
        undo();
      } else {
        return;
      }
      event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [move, double, undo]);

  return (
    <div className="page problem-page">
      <nav className="problem-nav" aria-label="Problems">
        <Link to="/">← All problems</Link>
        <span className="problem-nav-steps">
          {previous && <Link to={`/problems/${previous.id}`}>Previous</Link>}
          {next && <Link to={`/problems/${next.id}`}>Next</Link>}
        </span>
      </nav>

      <div className="problem-layout">
        <section className="panel info" aria-labelledby="problem-title">
          <h1 id="problem-title">
            {problem.number}. {problem.title}
          </h1>
          <p className="meta">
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
          {problem.constraints && (
            <ul className="rules" aria-label="Rules for this problem">
              {allowedFaces && <li>Only these faces may be turned: {allowedFaces.join(', ')}.</li>}
              {maxMoves !== undefined && (
                <li>
                  At most {maxMoves} {maxMoves === 1 ? 'move' : 'moves'}. One more ends the attempt.
                </li>
              )}
            </ul>
          )}

          <h2>Goal</h2>
          <GoalNet
            state={resolved.goal}
            mask={resolved.mask}
            label={`Goal for ${problem.title}, shown as an unfolded cube${masked ? '. Grey stickers can be any colour' : ''}.`}
          />
          <p className="muted caption">
            The cube unfolded: U is the top face, F the front.
            {masked && ' Grey stickers can be any colour.'}
          </p>
        </section>

        <div className="side-panels">
          <div className="panel">
            <Hints problem={problem} onSolutionRevealed={solutionShown} />
          </div>
          <SavedAlgorithms algorithms={algorithms} onDelete={(id) => void deleteAlgorithm(id)} />
        </div>

        <section className="panel play" aria-label="Cube">
          {state.result && (
            <ResultPanel
              problem={problem}
              reference={resolved.reference}
              session={state}
              best={progress[problem.id]}
              nextProblem={next}
              algorithmSaved={savedResult === state.result}
              onViewSolution={viewSolution}
              onReplayOwn={replayOwn}
              onSaveAlgorithm={saveCurrentAlgorithm}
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
              <dd>
                {moveCount(state)}
                {maxMoves !== undefined && <span className="stat-limit"> / {maxMoves}</span>}
              </dd>
            </div>
            <div>
              <dt>Time</dt>
              <dd>{formatTime(elapsed)}</dd>
            </div>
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
