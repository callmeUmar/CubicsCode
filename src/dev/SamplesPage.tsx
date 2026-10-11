/**
 * /samples: the dev-only samples of the newer kinds of problem, each as a
 * gallery card in review mode and as a page that can be tried. Development builds only: App.tsx loads this file through a dynamic
 * import that a production build drops.
 */
import { Suspense, lazy, useState } from 'react';
import { Link, Route, Routes, useParams } from 'react-router-dom';
import { ProblemCard } from '../components/ProblemCard';
import { AnswerProblemView } from '../pages/AnswerProblemView';
import { PlayablePage } from '../pages/ProblemPage';
import type { ProblemNav } from '../pages/problemNav';
import { isAnswerProblem, type Problem } from '../problems/types';
import { PUZZLE_SAMPLES } from './puzzleSamples';
import { SAMPLE_PROBLEMS } from './samples';

/** The page of a sample on a puzzle other than the 3x3, fetched the way the problem page fetches it. */
const PuzzleProblemPage = lazy(() => import('../pages/PuzzleProblemPage'));
/** Every sample, in the order the page lists them. */
const ALL_SAMPLES: readonly Problem[] = [...SAMPLE_PROBLEMS, ...PUZZLE_SAMPLES];

const linkTo = (id: string) => `/samples/${id}`;

export default function SamplesPage() {
  return (
    <Routes>
      <Route index element={<SampleList />} />
      <Route path=":id" element={<SamplePlay />} />
    </Routes>
  );
}

function SampleList() {
  const [replayingId, setReplayingId] = useState<string | null>(null);
  /** Review details on (answers included), or the cards as the public gallery would show them. */
  const [reviewing, setReviewing] = useState(true);
  return (
    <div className="page">
      <div className="list-heading">
        <h1>Samples</h1>
        <p className="muted">{ALL_SAMPLES.length} samples · development only</p>
      </div>
      <p className="samples-note">
        These are not problems. They are small examples of each kind of problem other than the usual one: three that are
        answered instead of played, one with two cubes turned together, and one solved in stages. The tests use them, and
        each can be tried here. They are not in the problem list, are not counted, and are left out of a production build.
      </p>
      <div className="chips" role="group" aria-label="How the cards are shown">
        <button type="button" className="chip" aria-pressed={reviewing} onClick={() => setReviewing(true)}>
          With review details and answers
        </button>
        <button type="button" className="chip" aria-pressed={!reviewing} onClick={() => setReviewing(false)}>
          As the public gallery shows them
        </button>
      </div>
      <SampleCards samples={SAMPLE_PROBLEMS} reviewing={reviewing} replayingId={replayingId} setReplayingId={setReplayingId} />
      <h2>Other puzzles</h2>
      <p className="samples-note">
        Samples of the three kinds of problem the other puzzles can have so far: reach a goal by turning the puzzle, say
        whether a position is possible, and count how often a sequence must be repeated. They are here so that the pages
        and cards for those puzzles can be tried before their first real problems are written.
      </p>
      <SampleCards samples={PUZZLE_SAMPLES} reviewing={reviewing} replayingId={replayingId} setReplayingId={setReplayingId} />
    </div>
  );
}

interface CardsProps {
  samples: readonly Problem[];
  reviewing: boolean;
  replayingId: string | null;
  setReplayingId(id: string | null): void;
}

function SampleCards({ samples, reviewing, replayingId, setReplayingId }: CardsProps) {
  return (
    <ul className={reviewing ? 'gallery reviewing' : 'gallery'}>
      {samples.map((problem) => (
        <ProblemCard
          key={problem.id}
          problem={problem}
          to={linkTo(problem.id)}
          reviewing={reviewing}
          replaying={replayingId === problem.id}
          onReplay={() => setReplayingId(problem.id)}
          onCloseReplay={() => setReplayingId(null)}
        />
      ))}
    </ul>
  );
}

function SamplePlay() {
  const { id } = useParams();
  const index = ALL_SAMPLES.findIndex((sample) => sample.id === id);
  const problem = ALL_SAMPLES[index];
  if (!problem) {
    return (
      <div className="page narrow">
        <h1>Sample not found</h1>
        <p>
          <Link to="/samples">Back to the samples</Link>
        </p>
      </div>
    );
  }
  const previous = ALL_SAMPLES[index - 1];
  const next = ALL_SAMPLES[index + 1];
  const nav: ProblemNav = {
    back: { to: '/samples', label: '← All samples' },
    previous: previous && linkTo(previous.id),
    next: next && linkTo(next.id),
  };
  if (problem.puzzle !== '3x3') {
    return (
      <Suspense fallback={<p className="page muted">Loading the {problem.puzzle}…</p>}>
        <PuzzleProblemPage key={problem.id} problem={problem} nav={nav} />
      </Suspense>
    );
  }
  return isAnswerProblem(problem) ? (
    <AnswerProblemView key={problem.id} problem={problem} nav={nav} />
  ) : (
    <PlayablePage key={problem.id} problem={problem} nav={nav} />
  );
}
