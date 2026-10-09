/**
 * The page for a problem that is answered instead of played: pick a picture
 * (predict), say possible or impossible (possible), or give a number (cycle).
 * None of them has a cube that can be turned before the answer is given.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Cube3D, type Cube3DHandle } from '../components/Cube3D';
import { CubePictures } from '../components/CubePictures';
import { GoalNet } from '../components/GoalNet';
import { Hints } from '../components/Hints';
import { SequenceReplay } from '../components/SequenceReplay';
import { describeCycles } from '../cube3x3';
import { formatMoves, fullMask, parseMoves, solvedState } from '../engine';
import {
  resolveCycle,
  resolvePossible,
  resolvePredict,
  type AnswerProblem,
  type CycleProblem,
  type PossibleProblem,
  type PredictProblem,
} from '../problems';
import { OPTION_LETTERS, judgeCount, parseCount, wrongAnswersText } from '../session/answers';
import type { Transition } from '../session/session';
import type { AnswerProgress } from '../storage';
import { useProgress } from '../storage/useProgress';

/** Where the links around the problem lead. */
export interface AnswerNav {
  readonly back: { readonly to: string; readonly label: string };
  readonly previous?: string;
  readonly next?: string;
}

interface ViewProps<P extends AnswerProblem> {
  problem: P;
  nav: AnswerNav;
}

const EVERY_STICKER = fullMask();
/** A cube that is only shown, never turned. */
const STILL: Transition = { seq: 0, kind: 'jump' };

export function AnswerProblemView({ problem, nav }: ViewProps<AnswerProblem>) {
  switch (problem.kind) {
    case 'predict':
      return <PredictView problem={problem} nav={nav} />;
    case 'possible':
      return <PossibleView problem={problem} nav={nav} />;
    case 'cycle':
      return <CycleView problem={problem} nav={nav} />;
  }
}

/** This problem's saved progress, and a way to store an answer to it. */
function useAnswers(problem: AnswerProblem) {
  const { answers, recordAnswer } = useProgress();
  const { id, puzzle, kind } = problem;
  const record = useCallback(
    (answer: string, correct: boolean) => void recordAnswer({ problemId: id, puzzle, kind, answer, correct }),
    [recordAnswer, id, puzzle, kind],
  );
  return { progress: answers[problem.id], record };
}

function progressLine(progress: AnswerProgress): string {
  if (!progress.solved) return `${wrongAnswersText(progress.wrongAnswers)} so far.`;
  return progress.wrongAnswers === 0
    ? 'Solved without a wrong answer.'
    : `Solved, after ${wrongAnswersText(progress.wrongAnswers)}.`;
}

interface FrameProps {
  problem: AnswerProblem;
  nav: AnswerNav;
  progress: AnswerProgress | undefined;
  /** What the problem gives: the sequence, the start, the position. Shown under the description. */
  given: ReactNode;
  children: ReactNode;
}

function AnswerFrame({ problem, nav, progress, given, children }: FrameProps) {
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
            <span className={`difficulty ${problem.difficulty.toLowerCase()}`}>{problem.difficulty}</span>
            <span className="tags">
              {problem.tags.map((tag) => (
                <span key={tag} className="tag">
                  {tag}
                </span>
              ))}
            </span>
            {progress?.solved && <span className="solved-badge">✓ Solved</span>}
          </p>
          <p className="description">{problem.description}</p>
          {given}
        </section>

        <div className="side-panels">
          <div className="panel">
            <Hints problem={problem} />
          </div>
        </div>

        <section className="panel play" aria-label="Your answer">
          {children}
        </section>
      </div>
    </div>
  );
}

interface OutcomeProps {
  right: boolean;
  title: string;
  progress: AnswerProgress | undefined;
  nav: AnswerNav;
  onRetry(): void;
  /** Buttons to show before "Try again". */
  actions?: ReactNode;
  children: ReactNode;
}

/** What is shown once an answer has been judged. */
function Outcome({ right, title, progress, nav, onRetry, actions, children }: OutcomeProps) {
  const ref = useRef<HTMLElement>(null);
  // On a small screen the answer may be below the fold, so bring it into view.
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);

  return (
    <section className={right ? 'result' : 'limit'} ref={ref} role="status" aria-labelledby="outcome-heading">
      <h2 id="outcome-heading">{title}</h2>
      {children}
      {progress && <p className="muted">{progressLine(progress)}</p>}
      <div className="button-row">
        {actions}
        <button type="button" className="button" onClick={onRetry}>
          Try again
        </button>
        {nav.next ? (
          <Link className="button" to={nav.next}>
            Next problem
          </Link>
        ) : (
          <Link className="button" to={nav.back.to}>
            {nav.back.label.replace(/^←\s*/, '')}
          </Link>
        )}
      </div>
    </section>
  );
}

// --- predict ---------------------------------------------------------------

function PredictView({ problem, nav }: ViewProps<PredictProblem>) {
  const resolved = useMemo(() => resolvePredict(problem), [problem]);
  const { progress, record } = useAnswers(problem);
  /** The option picked but not yet checked. */
  const [selected, setSelected] = useState<number | null>(null);
  /** The option that was checked. Once set, the answer is on show. */
  const [checked, setChecked] = useState<number | null>(null);
  const [replaying, setReplaying] = useState(false);
  // The right option is the one whose picture is the sequence's result. Nothing stores which it is.
  const correct = resolved.correct[0];

  const check = () => {
    if (selected === null) return;
    setChecked(selected);
    record(String(selected + 1), selected === correct);
  };
  const retry = () => {
    setSelected(null);
    setChecked(null);
    setReplaying(false);
  };

  return (
    <AnswerFrame
      problem={problem}
      nav={nav}
      progress={progress}
      given={
        <>
          <h2>Sequence</h2>
          <p className="moves sequence">{formatMoves(resolved.sequence)}</p>
          <h2>Start</h2>
          <GoalNet state={resolved.start} mask={EVERY_STICKER} label={`Start of ${problem.title}, unfolded`} />
          <p className="muted caption">The cube before the sequence, unfolded: U is the top face, F the front.</p>
        </>
      }
    >
      <h2 id="predict-question">Which picture shows the cube after the sequence?</h2>
      <div className="options" role="radiogroup" aria-labelledby="predict-question">
        {resolved.options.map((state, i) => {
          const isRight = checked !== null && i === correct;
          const isWrongPick = checked === i && i !== correct;
          return (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={(checked ?? selected) === i}
              disabled={checked !== null}
              className={`option${isRight ? ' right' : ''}${isWrongPick ? ' wrong' : ''}`}
              onClick={() => setSelected(i)}
            >
              <span className="option-letter">{OPTION_LETTERS[i]}</span>
              <GoalNet state={state} mask={EVERY_STICKER} label={`Picture ${OPTION_LETTERS[i]}, unfolded`} />
              {isRight && <span className="option-mark">The right picture</span>}
              {isWrongPick && <span className="option-mark">Your answer</span>}
            </button>
          );
        })}
      </div>

      {checked === null ? (
        <div className="button-row">
          <button type="button" className="button primary" onClick={check} disabled={selected === null}>
            Check answer
          </button>
        </div>
      ) : (
        <Outcome
          right={checked === correct}
          title={checked === correct ? 'Correct' : 'Not this time'}
          progress={progress}
          nav={nav}
          onRetry={retry}
          actions={
            <button type="button" className="button primary" onClick={() => setReplaying(true)} disabled={replaying}>
              Replay on cube
            </button>
          }
        >
          <p>
            {checked === correct
              ? `Picture ${OPTION_LETTERS[correct]} is what the sequence makes.`
              : `You chose ${OPTION_LETTERS[checked]}. The sequence makes picture ${OPTION_LETTERS[correct]}.`}
          </p>
        </Outcome>
      )}

      {replaying && (
        <SequenceReplay
          start={resolved.start}
          moves={resolved.sequence}
          label={`The sequence ${formatMoves(resolved.sequence)}, played from the start`}
          onClose={() => setReplaying(false)}
        />
      )}
    </AnswerFrame>
  );
}

// --- possible --------------------------------------------------------------

type Verdict = 'possible' | 'impossible';

function PossibleView({ problem, nav }: ViewProps<PossibleProblem>) {
  const resolved = useMemo(() => resolvePossible(problem), [problem]);
  const { progress, record } = useAnswers(problem);
  const [given, setGiven] = useState<Verdict | null>(null);
  const cubeRef = useRef<Cube3DHandle>(null);
  // The checker decides. Validation makes sure the answer stored with the problem says the same.
  const truth: Verdict = resolved.verdict.reachable ? 'possible' : 'impossible';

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
          <GoalNet state={resolved.position} mask={EVERY_STICKER} label={`The position of ${problem.title}, unfolded`} />
          <p className="muted caption">
            The same cube unfolded, so that every sticker can be seen: U is the top face, F the front.
          </p>
        </>
      }
    >
      <div className="stage">
        <Cube3D ref={cubeRef} state={resolved.position} transition={STILL} />
        <button type="button" className="button small reset-view" onClick={() => cubeRef.current?.resetView()}>
          Reset view
        </button>
        <p className="stage-tip muted">Drag to look around. This cube cannot be turned.</p>
      </div>

      <h2 id="possible-question">Can a solved cube get here by turning its faces?</h2>
      <div className="button-row" role="group" aria-labelledby="possible-question">
        {(['possible', 'impossible'] as const).map((choice) => (
          <button
            key={choice}
            type="button"
            className="button primary answer-button"
            aria-pressed={given === choice}
            disabled={given !== null}
            onClick={() => answer(choice)}
          >
            {choice === 'possible' ? 'Possible' : 'Impossible'}
          </button>
        ))}
      </div>

      {given !== null && (
        <Outcome
          right={given === truth}
          title={given === truth ? 'Correct' : 'Not this time'}
          progress={progress}
          nav={nav}
          onRetry={() => setGiven(null)}
        >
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

// --- cycle -----------------------------------------------------------------

const times = (count: number) => (count === 1 ? 'once' : `${count} times`);

function CycleView({ problem, nav }: ViewProps<CycleProblem>) {
  // The answer is worked out here from the sequence. It is not stored anywhere.
  const resolved = useMemo(() => resolveCycle(problem), [problem]);
  const { progress, record } = useAnswers(problem);
  const [text, setText] = useState('');
  /** The last count that was checked and found wrong. */
  const [wrong, setWrong] = useState<number | null>(null);
  const [unreadable, setUnreadable] = useState(false);
  const [solved, setSolved] = useState(false);
  const sequence = formatMoves(parseMoves(problem.sequence));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const count = parseCount(text);
    setUnreadable(count === null);
    if (count === null) return;
    const right = judgeCount(count, resolved.order) === 'right';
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
          <GoalNet state={solvedState()} mask={EVERY_STICKER} label="A solved cube, unfolded" />
          <p className="muted caption">A solved cube, unfolded: U is the top face, F the front.</p>
          <h2>After doing the sequence once</h2>
          <CubePictures state={resolved.after} label={`The cube after ${sequence} has been done once`} />
        </>
      }
    >
      <h2 id="cycle-question">How many times?</h2>
      <p>
        Starting from a solved cube, how many times must the whole sequence be done before the cube is solved again for
        the first time?
      </p>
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
          <p>
            {judgeCount(wrong, resolved.order) === 'multiple'
              ? `After doing the sequence ${times(wrong)} the cube is solved, but not for the first time: it was already solved earlier.`
              : `After doing the sequence ${times(wrong)} the cube is not solved.`}{' '}
            Try another number.
          </p>
          {progress && <p className="muted">{progressLine(progress)}</p>}
        </section>
      )}

      {solved && (
        <Outcome right title="Correct" progress={progress} nav={nav} onRetry={retry}>
          <p>The cube is first solved again after doing the sequence {times(resolved.order)}. Here is why:</p>
          <ul className="explanation">
            {describeCycles(resolved.cycles).map((sentence) => (
              <li key={sentence}>{sentence}</li>
            ))}
          </ul>
        </Outcome>
      )}
    </AnswerFrame>
  );
}
