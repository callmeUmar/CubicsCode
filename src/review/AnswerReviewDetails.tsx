/**
 * Review mode for the problems that are answered instead of played: the
 * answer, where it comes from, and everything else needed to check the problem
 * without opening it. Development builds only (see ProblemCard).
 */
import { GoalNet } from '../components/GoalNet';
import { INVARIANT_RULE, describeCycles, orderFromCycles } from '../cube3x3';
import { countMoves, fullMask, predictCandidates } from '../engine';
import { resolveCycle, resolvePossible, resolvePredict } from '../problems/resolve';
import type { AnswerProblem, CycleProblem, PossibleProblem, PredictProblem } from '../problems/types';
import { OPTION_LETTERS } from '../session/answers';
import { ProvenanceList, ValidatorResult, useValidatorFailures } from './shared';
import './review.css';

const EVERY_STICKER = fullMask();

export default function AnswerReviewDetails({ problem }: { problem: AnswerProblem }) {
  const failures = useValidatorFailures(problem);
  return (
    <div className="review">
      {problem.kind === 'predict' && <PredictAnswer problem={problem} />}
      {problem.kind === 'possible' && <PossibleAnswer problem={problem} />}
      {problem.kind === 'cycle' && <CycleAnswer problem={problem} />}

      <h3 className="card-section">Verification</h3>
      <ul className="review-checks">
        <ValidatorResult failures={failures} />
        {problem.difficultyNote && <li>Difficulty note: {problem.difficultyNote}</li>}
      </ul>

      <h3 className="card-section">Provenance</h3>
      <ProvenanceList problem={problem} />
    </div>
  );
}

function PredictAnswer({ problem }: { problem: PredictProblem }) {
  const { sequence, options, correct } = resolvePredict(problem);
  const candidates = predictCandidates(problem.sequence);
  /** What an option is: the sequence itself, or the first mistake in the list that gives exactly these moves. */
  const whatIs = (i: number) =>
    correct.includes(i) ? 'the sequence itself' : (candidates.find((c) => c.moves === problem.options[i])?.what ?? 'written by hand');

  return (
    <>
      <h3 className="card-section">Options</h3>
      <p className="review-answer">
        Answer, found by comparing pictures:{' '}
        <strong>{correct.length === 1 ? `picture ${OPTION_LETTERS[correct[0]]}` : 'not exactly one option matches'}</strong>. The sequence
        has {sequence.length} {sequence.length === 1 ? 'move' : 'moves'}; nothing in the problem stores which option is right.
      </p>
      <ol className="review-options">
        {options.map((state, i) => (
          <li key={i} className={correct.includes(i) ? 'right' : undefined}>
            <p>
              <strong>{OPTION_LETTERS[i]}</strong>{' '}
              <span className="moves">{problem.options[i] === '' ? '(no moves)' : problem.options[i]}</span>
              <br />
              <span className="muted">
                {correct.includes(i) ? 'Right: ' : 'Wrong: '}
                {whatIs(i)}.
              </span>
            </p>
            <GoalNet state={state} mask={EVERY_STICKER} label={`Picture ${OPTION_LETTERS[i]} of ${problem.title}, unfolded`} />
          </li>
        ))}
      </ol>
    </>
  );
}

function PossibleAnswer({ problem }: { problem: PossibleProblem }) {
  const { verdict } = resolvePossible(problem);
  return (
    <>
      <h3 className="card-section">Answer</h3>
      {verdict.physical ? (
        <p className="review-answer">
          The checker says: <strong>{verdict.reachable ? 'possible' : 'impossible'}</strong>. Stored with the problem: “{problem.answer}”.
        </p>
      ) : (
        <p className="review-answer check-fail">The position is not a cube made of real pieces.</p>
      )}
      {verdict.physical && (
        <ul className="review-checks">
          {verdict.failed.map((rule) => (
            <li key={rule}>Rule broken: {INVARIANT_RULE[rule]}.</li>
          ))}
          <li className="muted">
            Corner twists add up to {verdict.cornerTwistSum} (must be 0), flipped edges to {verdict.edgeFlipSum} (must be 0); corners
            are an {verdict.cornerParity === 0 ? 'even' : 'odd'} number of swaps from solved and edges an{' '}
            {verdict.edgeParity === 0 ? 'even' : 'odd'} number (must be the same).
          </li>
        </ul>
      )}
      <h3 className="card-section">Explanation shown after answering</h3>
      <p>{problem.explanation}</p>
      {problem.referenceSolution !== undefined && (
        <>
          <h3 className="card-section">Reference solution</h3>
          <p className="moves">{problem.referenceSolution}</p>
          <p className="muted review-line">{countMoves(problem.referenceSolution)} moves. The validator applies it to the position.</p>
        </>
      )}
    </>
  );
}

function CycleAnswer({ problem }: { problem: CycleProblem }) {
  const { order, cycles } = resolveCycle(problem);
  const fromCycles = orderFromCycles(cycles);
  return (
    <>
      <h3 className="card-section">Answer</h3>
      <p className="review-answer">
        Computed, never stored: <strong>{order}</strong> by repeating the sequence until the cube is solved, and{' '}
        <strong className={fromCycles === order ? undefined : 'check-fail'}>{fromCycles}</strong> from how the pieces move.
        {fromCycles !== order && ' The two do not agree.'}
      </p>
      <h3 className="card-section">Explanation shown after a right answer</h3>
      <ul className="review-explanation">
        {describeCycles(cycles).map((sentence) => (
          <li key={sentence}>{sentence}</li>
        ))}
      </ul>
      <p className="muted">
        The groups, by the places the pieces pass through:{' '}
        {cycles.map((cycle) => `${cycle.places.join(' → ')}${cycle.turned ? ' (turned)' : ''}`).join('; ') || 'none'}.
      </p>
    </>
  );
}
