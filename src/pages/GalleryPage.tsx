import { Suspense, lazy, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ProblemCard } from '../components/ProblemCard';
import { ALL_TAGS, PROBLEMS, type SkillTag } from '../problems';

/** Review mode's check that the solver loads and works in this browser. Development builds only. */
const SolverCheck = import.meta.env.DEV ? lazy(() => import('../review/SolverCheck')) : null;

/** Every problem's picture on one page, for reviewing them side by side. */
export function GalleryPage() {
  const [params, setParams] = useSearchParams();
  const activeTag = params.get('tag');
  const reviewing = import.meta.env.DEV && params.get('review') === '1';
  /** The one card whose reference solution is being replayed (review mode). */
  const [replayingId, setReplayingId] = useState<string | null>(null);

  const visible = PROBLEMS.filter((problem) => activeTag === null || (problem.tags as readonly string[]).includes(activeTag));

  const selectTag = (tag: SkillTag | null) => {
    const next = new URLSearchParams(params);
    if (tag === null) next.delete('tag');
    else next.set('tag', tag);
    setParams(next, { replace: true });
  };

  return (
    <div className="page">
      <div className="list-heading">
        <h1>Gallery</h1>
        <p className="muted">
          {visible.length} of {PROBLEMS.length} problems
          {reviewing && ' · review mode (development only)'}
        </p>
      </div>

      <div className="chips" role="group" aria-label="Filter by tag">
        <button type="button" className="chip" aria-pressed={activeTag === null} onClick={() => selectTag(null)}>
          All
        </button>
        {ALL_TAGS.map((tag) => (
          <button key={tag} type="button" className="chip" aria-pressed={activeTag === tag} onClick={() => selectTag(tag)}>
            {tag} <span className="chip-count">{PROBLEMS.filter((p) => p.tags.includes(tag)).length}</span>
          </button>
        ))}
      </div>

      {reviewing && SolverCheck && (
        <Suspense fallback={null}>
          <SolverCheck />
        </Suspense>
      )}

      <ul className={reviewing ? 'gallery reviewing' : 'gallery'}>
        {visible.map((problem) => (
          <ProblemCard
            key={problem.id}
            problem={problem}
            to={`/problems/${problem.id}`}
            reviewing={reviewing}
            replaying={replayingId === problem.id}
            onReplay={() => setReplayingId(problem.id)}
            onCloseReplay={() => setReplayingId(null)}
          />
        ))}
      </ul>
      {visible.length === 0 && <p className="empty">No problems have this tag.</p>}
    </div>
  );
}
