import { Suspense, lazy, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { formatMoves } from '../engine';
import {
  isAnswerProblem,
  resolveCycle,
  resolvePossible,
  resolvePredict,
  resolveProblem,
  type CycleProblem,
  type MatchProblem,
  type PossibleProblem,
  type PredictProblem,
  type Problem,
} from '../problems';
import { CubePictures } from './CubePictures';

/**
 * Review mode adds, to every card, what a reviewer needs to check a problem.
 * It exists in development builds only: in a production build these constants
 * are `null`, and the bundler drops the imports along with everything they pull in.
 */
const ReviewDetails = import.meta.env.DEV ? lazy(() => import('../review/ReviewDetails')) : null;
const AnswerReviewDetails = import.meta.env.DEV ? lazy(() => import('../review/AnswerReviewDetails')) : null;

interface Props {
  problem: Problem;
  /** Where the title leads. */
  to: string;
  /** Show the review details (development builds only). */
  reviewing: boolean;
  /** Whether this card is the one showing a replay. Only one card does at a time. */
  replaying: boolean;
  onReplay(): void;
  onCloseReplay(): void;
}

const loading = <p className="muted">Loading review details…</p>;

/**
 * One problem in the gallery: its title and the picture that defines it. A
 * card never gives an answer away; review mode, which does, is not part of a
 * production build.
 */
export function ProblemCard(props: Props) {
  const { problem, to } = props;
  return (
    <li className="card">
      <h2 className="card-title">
        <Link to={to}>
          {problem.number}. {problem.title}
        </Link>
      </h2>
      {problem.kind === 'match' && <MatchCard {...props} problem={problem} />}
      {problem.kind === 'predict' && <PredictCard {...props} problem={problem} />}
      {problem.kind === 'possible' && <PossibleCard {...props} problem={problem} />}
      {problem.kind === 'cycle' && <CycleCard {...props} problem={problem} />}
      {!isAnswerProblem(problem) && problem.kind !== 'match' && (
        <>
          <Meta problem={problem} summary={problem.kind} />
          <p className="muted caption">This kind of problem has no picture yet.</p>
        </>
      )}
    </li>
  );
}

function Meta({ problem, summary }: { problem: Problem; summary: string }) {
  return (
    <p className="meta">
      <span className={`difficulty ${problem.difficulty.toLowerCase()}`}>{problem.difficulty}</span>
      <span className="muted">{summary}</span>
      <span className="tags">
        {problem.tags.map((tag) => (
          <span key={tag} className="tag">
            {tag}
          </span>
        ))}
      </span>
    </p>
  );
}

function MatchCard({ problem, reviewing, replaying, onReplay, onCloseReplay }: Props & { problem: MatchProblem }) {
  const resolved = useMemo(() => resolveProblem(problem), [problem]);
  const { goal, mask } = resolved;
  const masked = mask.some((counts) => !counts);
  const moves = `${problem.bestKnownMoves} ${problem.bestKnownMoves === 1 ? 'move' : 'moves'}`;
  return (
    <>
      <Meta problem={problem} summary={`${moves}${problem.provenOptimal ? ', optimal' : ''}`} />
      {reviewing && <h3 className="card-section">Goal</h3>}
      <CubePictures state={goal} mask={mask} label={`Goal for ${problem.title}`} />
      {masked && <p className="muted caption">Grey stickers can be any colour.</p>}
      {reviewing && ReviewDetails && (
        <Suspense fallback={loading}>
          <ReviewDetails resolved={resolved} replaying={replaying} onReplay={onReplay} onCloseReplay={onCloseReplay} />
        </Suspense>
      )}
    </>
  );
}

/** The review details of a problem that is answered, when review mode is on. */
function AnswerReview({ problem, reviewing }: { problem: PredictProblem | PossibleProblem | CycleProblem; reviewing: boolean }) {
  if (!reviewing || !AnswerReviewDetails) return null;
  return (
    <Suspense fallback={loading}>
      <AnswerReviewDetails problem={problem} />
    </Suspense>
  );
}

function PredictCard({ problem, reviewing }: Props & { problem: PredictProblem }) {
  const { start, sequence } = useMemo(() => resolvePredict(problem), [problem]);
  return (
    <>
      <Meta problem={problem} summary={`${sequence.length} ${sequence.length === 1 ? 'move' : 'moves'}, four pictures`} />
      <p className="moves card-sequence">{formatMoves(sequence)}</p>
      {reviewing && <h3 className="card-section">Start</h3>}
      <CubePictures state={start} label={`Start of ${problem.title}`} />
      <p className="muted caption">The start. Which picture does the sequence make?</p>
      <AnswerReview problem={problem} reviewing={reviewing} />
    </>
  );
}

function PossibleCard({ problem, reviewing }: Props & { problem: PossibleProblem }) {
  const { position } = useMemo(() => resolvePossible(problem), [problem]);
  return (
    <>
      <Meta problem={problem} summary="possible or impossible?" />
      {reviewing && <h3 className="card-section">Position</h3>}
      <CubePictures state={position} label={`The position of ${problem.title}`} />
      <p className="muted caption">Can a solved cube be turned into this?</p>
      <AnswerReview problem={problem} reviewing={reviewing} />
    </>
  );
}

function CycleCard({ problem, reviewing }: Props & { problem: CycleProblem }) {
  const { after } = useMemo(() => resolveCycle(problem), [problem]);
  return (
    <>
      <Meta problem={problem} summary="how many repeats?" />
      <p className="moves card-sequence">{problem.sequence}</p>
      {reviewing && <h3 className="card-section">After one go</h3>}
      <CubePictures state={after} label={`A solved cube after ${problem.sequence}`} />
      <p className="muted caption">A solved cube after the sequence has been done once.</p>
      <AnswerReview problem={problem} reviewing={reviewing} />
    </>
  );
}
