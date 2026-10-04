import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { GoalCube } from '../components/GoalCube';
import { GoalNet } from '../components/GoalNet';
import { ALL_TAGS, PROBLEMS, resolveProblem } from '../problems';
import { VIEW_FACES } from '../render/staticCube';

/** Every problem's goal picture on one page, for reviewing them side by side. */
export function GalleryPage() {
  const [params, setParams] = useSearchParams();
  const activeTag = params.get('tag');
  const resolved = useMemo(() => PROBLEMS.map(resolveProblem), []);
  const visible = resolved.filter(({ problem }) => activeTag === null || problem.tags.includes(activeTag));

  const selectTag = (tag: string | null) => setParams(tag === null ? {} : { tag }, { replace: true });

  return (
    <div className="page">
      <div className="list-heading">
        <h1>Gallery</h1>
        <p className="muted">
          {visible.length} of {PROBLEMS.length} goals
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

      <ul className="gallery">
        {visible.map(({ problem, goal, mask }) => {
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
            </li>
          );
        })}
      </ul>
      {visible.length === 0 && <p className="empty">No problems have this tag.</p>}
    </div>
  );
}
