import { Fragment, Suspense, lazy, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { formatMoves } from '../engine';
import {
  resolveChain,
  resolveCycle,
  resolveMulti,
  resolvePossible,
  resolvePredict,
  resolveProblem,
  singleFaces,
  type ChainProblem,
  type CycleProblem,
  type MatchProblem,
  type MultiProblem,
  type PossibleProblem,
  type PredictProblem,
  type Problem,
} from '../problems';
import { CardMeta as Meta } from './CardMeta';
import { CubePictures } from './CubePictures';
import { FaceMosaic } from './FaceMosaic';

/**
 * The card of a problem on a puzzle of the shared core (every puzzle but the
 * 3x3). It brings in the core, so it is fetched only when such a card is shown.
 */
const PuzzleCardBody = lazy(() => import('./PuzzleCardBody'));

/**
 * Review mode adds, to every card, what a reviewer needs to check a problem.
 * It exists in development builds only: in a production build these constants
 * are `null`, and the bundler drops the imports along with everything they pull in.
 */
const ReviewDetails = import.meta.env.DEV ? lazy(() => import('../review/ReviewDetails')) : null;
const AnswerReviewDetails = import.meta.env.DEV ? lazy(() => import('../review/AnswerReviewDetails')) : null;
const PlayReviewDetails = import.meta.env.DEV ? lazy(() => import('../review/PlayReviewDetails')) : null;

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
      {problem.puzzle !== '3x3' ? (
        <Suspense fallback={<p className="muted">Loading the picture…</p>}>
          <PuzzleCardBody problem={problem} reviewing={props.reviewing} />
        </Suspense>
      ) : (
        <>
          {problem.kind === 'match' && <MatchCard {...props} problem={problem} />}
          {problem.kind === 'predict' && <PredictCard {...props} problem={problem} />}
          {problem.kind === 'possible' && <PossibleCard {...props} problem={problem} />}
          {problem.kind === 'cycle' && <CycleCard {...props} problem={problem} />}
          {problem.kind === 'multi' && <MultiCard {...props} problem={problem} />}
          {problem.kind === 'chain' && <ChainCard {...props} problem={problem} />}
        </>
      )}
    </li>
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

const movesIn = (lists: readonly (readonly unknown[])[]) => {
  const total = lists.reduce((sum, list) => sum + list.length, 0);
  return `${total} ${total === 1 ? 'move' : 'moves'}`;
};

/** The review details of a problem with several cubes or stages, when review mode is on. */
function PlayReview({ problem, reviewing, replaying, onReplay, onCloseReplay }: Props & { problem: MultiProblem | ChainProblem }) {
  if (!reviewing || !PlayReviewDetails) return null;
  return (
    <Suspense fallback={loading}>
      <PlayReviewDetails problem={problem} replaying={replaying} onReplay={onReplay} onCloseReplay={onCloseReplay} />
    </Suspense>
  );
}

function MultiCard(props: Props & { problem: MultiProblem }) {
  const { problem } = props;
  const { cubes, references } = useMemo(() => resolveMulti(problem), [problem]);
  const masked = cubes.some((cube) => cube.mask.some((counts) => !counts));
  const how = problem.moveMode === 'shared' ? 'turned together' : 'turned one by one';
  // When each goal is about one face only, the goals are best seen as one flat picture of those faces.
  const faces = useMemo(() => singleFaces(cubes.map((cube) => cube.mask)), [cubes]);
  return (
    <>
      <Meta problem={problem} summary={`${cubes.length} cubes ${how}, ${movesIn(references)}`} />
      {faces ? (
        <>
          <FaceMosaic
            tiles={cubes.map((cube, i) => ({ state: cube.goal, face: faces[i], label: `Cube ${i + 1}` }))}
            columns={Math.ceil(Math.sqrt(cubes.length))}
            label={`Goal for ${problem.title}: one face of each cube, side by side as one picture`}
          />
          <p className="muted caption">The goal: one face of each cube, side by side. Only these faces count.</p>
        </>
      ) : (
        <>
          {cubes.map((cube, i) => (
            <Fragment key={i}>
              <p className="card-part">Goal of cube {i + 1}</p>
              <CubePictures state={cube.goal} mask={cube.mask} label={`Goal for cube ${i + 1} of ${problem.title}`} />
            </Fragment>
          ))}
          {masked && <p className="muted caption">Grey stickers can be any colour.</p>}
        </>
      )}
      <PlayReview {...props} />
    </>
  );
}

function ChainCard(props: Props & { problem: ChainProblem }) {
  const { problem } = props;
  const { stages } = useMemo(() => resolveChain(problem), [problem]);
  const masked = stages.some((stage) => stage.mask.some((counts) => !counts));
  return (
    <>
      <Meta problem={problem} summary={`${stages.length} stages, ${movesIn(stages.map((stage) => stage.reference))}`} />
      {stages.map((stage, i) => (
        <Fragment key={i}>
          <p className="card-part">
            Stage {i + 1}: {stage.title}
          </p>
          <CubePictures state={stage.goal} mask={stage.mask} label={`Goal of stage ${i + 1} of ${problem.title}`} netOnly />
        </Fragment>
      ))}
      {masked && <p className="muted caption">Grey stickers can be any colour.</p>}
      <PlayReview {...props} />
    </>
  );
}
