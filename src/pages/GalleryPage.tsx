import { Suspense, lazy, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { GoalCube } from '../components/GoalCube';
import { GoalNet } from '../components/GoalNet';
import { ALL_TAGS, MATCH_PROBLEMS, PROBLEMS, resolveProblem, type SkillTag } from '../problems';
import { VIEW_FACES } from '../render/staticCube';

/**
 * Review mode adds, to every card, what a reviewer needs to check a problem.
 * It exists in development builds only: in a production build this constant is
 * `null`, and the bundler drops the import along with everything it pulls in.
 */
const ReviewDetails = import.meta.env.DEV ? lazy(() => import('../review/ReviewDetails')) : null;
/** Review mode's check that the solver loads and works in this browser. Development builds only. */
const SolverCheck = import.meta.env.DEV ? lazy(() => import('../review/SolverCheck')) : null;

/** Every problem's goal picture on one page, for reviewing them side by side. */
export function GalleryPage() {
  const [params, setParams] = useSearchParams();
  const activeTag = params.get('tag');
  const reviewing = import.meta.env.DEV && params.get('review') === '1';
  /** The one card whose reference solution is being replayed (review mode). */
  const [replayingId, setReplayingId] = useState<string | null>(null);

  const resolved = useMemo(() => MATCH_PROBLEMS.map(resolveProblem), []);
  const visible = resolved.filter(
    ({ problem }) => activeTag === null || (problem.tags as readonly string[]).includes(activeTag),
  );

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
          {visible.length} of {PROBLEMS.length} goals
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
        {visible.map((item) => {
          const { problem, goal, mask } = item;
          const masked = mask.some((counts) => !counts);
          return (
            <li key={problem.id} className="card">
              <h2 className="card-title">
                <Link to={`/problems/${problem.id}`}>
                  {problem.number}. {problem.title}
                </Link>
              </h2>
              <p className="meta">
                <span className={`difficulty ${problem.difficulty.toLowerCase()}`}>{problem.difficulty}</span>
                <span className="muted">
                  {problem.bestKnownMoves} {problem.bestKnownMoves === 1 ? 'move' : 'moves'}
                  {problem.provenOptimal ? ', optimal' : ''}
                </span>
                <span className="tags">
                  {problem.tags.map((tag) => (
                    <span key={tag} className="tag">
                      {tag}
                    </span>
                  ))}
                </span>
              </p>
              {reviewing && <h3 className="card-section">Goal</h3>}
              <div className="card-cubes">
                {(['front', 'back'] as const).map((view) => (
                  <figure key={view}>
                    <GoalCube
                      state={goal}
                      mask={mask}
                      view={view}
                      label={`Goal for ${problem.title} in 3D: ${VIEW_FACES[view]} faces`}
                    />
                    <figcaption className="muted">{VIEW_FACES[view]}</figcaption>
                  </figure>
                ))}
              </div>
              <GoalNet state={goal} mask={mask} label={`Goal for ${problem.title}, unfolded`} />
              {masked && <p className="muted caption">Grey stickers can be any colour.</p>}
              {reviewing && ReviewDetails && (
                <Suspense fallback={<p className="muted">Loading review details…</p>}>
                  <ReviewDetails
                    resolved={item}
                    replaying={replayingId === problem.id}
                    onReplay={() => setReplayingId(problem.id)}
                    onCloseReplay={() => setReplayingId(null)}
                  />
                </Suspense>
              )}
            </li>
          );
        })}
      </ul>
      {visible.length === 0 && <p className="empty">No problems have this tag.</p>}
    </div>
  );
}
