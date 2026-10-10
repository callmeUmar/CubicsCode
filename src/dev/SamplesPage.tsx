/**
 * /samples: the dev-only samples of the newer kinds of problem, each as a
 * gallery card in review mode and as a page that can be tried. Development builds only: App.tsx loads this file through a dynamic
 * import that a production build drops.
 */
import { useState } from 'react';
import { Link, Route, Routes, useParams } from 'react-router-dom';
import { ProblemCard } from '../components/ProblemCard';
import { AnswerProblemView } from '../pages/AnswerProblemView';
import { PlayablePage } from '../pages/ProblemPage';
import type { ProblemNav } from '../pages/problemNav';
import { isAnswerProblem } from '../problems';
import { SAMPLE_PROBLEMS } from './samples';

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
        <p className="muted">{SAMPLE_PROBLEMS.length} samples · development only</p>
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
      <ul className={reviewing ? 'gallery reviewing' : 'gallery'}>
        {SAMPLE_PROBLEMS.map((problem) => (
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
    </div>
  );
}

function SamplePlay() {
  const { id } = useParams();
  const index = SAMPLE_PROBLEMS.findIndex((sample) => sample.id === id);
  const problem = SAMPLE_PROBLEMS[index];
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
  const previous = SAMPLE_PROBLEMS[index - 1];
  const next = SAMPLE_PROBLEMS[index + 1];
  const nav: ProblemNav = {
    back: { to: '/samples', label: '← All samples' },
    previous: previous && linkTo(previous.id),
    next: next && linkTo(next.id),
  };
  return isAnswerProblem(problem) ? (
    <AnswerProblemView key={problem.id} problem={problem} nav={nav} />
  ) : (
    <PlayablePage key={problem.id} problem={problem} nav={nav} />
  );
}
