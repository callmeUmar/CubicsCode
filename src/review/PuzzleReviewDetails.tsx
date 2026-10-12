/**
 * Review mode for a problem on a puzzle of the shared core (every puzzle but
 * the 3x3): its start, its answer or reference and where they come from, so
 * that it can be checked without opening it. Development builds only (see
 * PuzzleCardBody).
 */
import { CubeNet } from '../components/CubeNet';
import { countMoves } from '../core/metric';
import { picture } from '../core/model';
import { ratingOf, type CycleProblem, type MatchProblem, type PossibleProblem, type Problem } from '../problems/types';
import { brokenRulesName, resolvePuzzleCycle, resolvePuzzleMatch, resolvePuzzlePossible } from '../problems/resolvePuzzle';
import { ProvenanceList, ValidatorResult, useValidatorFailures } from './shared';
import './review.css';

const plural = (count: number) => `${count} ${count === 1 ? 'move' : 'moves'}`;

/** The part that reads the problem. If the problem cannot be read, the validator's list below says why. */
function Details({ problem }: { problem: Problem }) {
  try {
    if (problem.kind === 'match') return MatchReview({ problem });
    if (problem.kind === 'possible') return PossibleReview({ problem });
    if (problem.kind === 'cycle') return CycleReview({ problem });
  } catch {
    // Fall through: the validator reports it.
  }
  return null;
}

export default function PuzzleReviewDetails({ problem }: { problem: Problem }) {
  const failures = useValidatorFailures(problem);
  return (
    <div className="review">
      <Details problem={problem} />

      <h3 className="card-section">Verification</h3>
      <ul className="review-checks">
        <ValidatorResult failures={failures} />
        <li>
          Track rating (the puzzle's): {ratingOf(problem) ?? 'none'}. Level inside the track: {problem.difficulty}.
        </li>
        {problem.difficultyNote && <li>Difficulty note: {problem.difficultyNote}</li>}
      </ul>

      <h3 className="card-section">Provenance</h3>
      <ProvenanceList problem={problem} />
    </div>
  );
}

// These three are called as plain functions, so that a problem that cannot be read is caught above.

function MatchReview({ problem }: { problem: MatchProblem }) {
  const { context, start, reference, constraints, held } = resolvePuzzleMatch(problem);
  const { puzzle, notation, size } = context;
  const count = countMoves(puzzle, reference);
  return (
    <>
      <h3 className="card-section">Start</h3>
      <CubeNet size={size} colours={picture(puzzle, start)} label={`Start of ${problem.title}, unfolded`} />
      <h3 className="card-section">Reference solution</h3>
      <p className="review-answer">
        {plural(count)},{' '}
        {problem.target === 'none' ? 'proof only: the problem shows no move target' : problem.provenOptimal ? 'proven shortest' : 'best known (not proven shortest)'}:
      </p>
      <p className="moves">{notation.format(reference)}</p>
      <ul className="review-checks">
        <li>Goal judged with the puzzle held: {held === 'asShown' ? 'as shown only' : 'any way round'}.</li>
        {constraints?.allowedMoves && <li>Only these blocks may be turned: {constraints.allowedMoves.join(', ')}.</li>}
        {constraints?.maxMoves !== undefined && <li>At most {plural(constraints.maxMoves)}.</li>}
      </ul>
    </>
  );
}

function PossibleReview({ problem }: { problem: PossibleProblem }) {
  const { state, reachable, broken } = resolvePuzzlePossible(problem);
  const verdict = !state ? 'not the puzzle put together from its real pieces' : reachable ? 'possible' : 'impossible';
  return (
    <>
      <h3 className="card-section">Answer</h3>
      <p className="review-answer">
        The checker says: <strong>{verdict}</strong>. The problem stores: {problem.answer}.
      </p>
      {broken.length > 0 && (
        <p className="review-answer">
          The rule it breaks, worked out from the picture: <strong>{brokenRulesName(broken)}</strong>. The problem stores: {problem.breaks ?? 'nothing'}.
        </p>
      )}
      <p>{problem.explanation}</p>
      {problem.referenceSolution && (
        <>
          <p>A sequence that solves it:</p>
          <p className="moves">{problem.referenceSolution}</p>
        </>
      )}
    </>
  );
}

function CycleReview({ problem }: { problem: CycleProblem }) {
  const { order, solvedAfter, sequence, context } = resolvePuzzleCycle(problem);
  return (
    <>
      <h3 className="card-section">Answer</h3>
      <p className="review-answer">
        Worked out from the sequence ({plural(countMoves(context.puzzle, sequence))}): solved again after <strong>{order}</strong>{' '}
        {order === 1 ? 'go' : 'goes'}. Nothing in the problem stores this.
      </p>
      {solvedAfter !== order && (
        <p className="check-fail">
          The puzzle is solved again after {solvedAfter}, but every piece is back only after {order}. Validation refuses such a problem: the answer
          must not depend on how it is judged.
        </p>
      )}
    </>
  );
}
