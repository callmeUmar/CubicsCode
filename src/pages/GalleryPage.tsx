import { Suspense, lazy, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ProblemCard } from '../components/ProblemCard';
import { ReloadNotice } from '../components/ReloadNotice';
import { TrackHeader } from '../components/TrackHeader';
import { PROBLEM_INDEX as PROBLEMS, TAGS_IN_USE as ALL_TAGS } from '../problems/catalog';
import type { SkillTag } from '../problems/types';
import { PUZZLE_REGISTRY, puzzleEntry } from '../puzzles/registry';
import { useTrackProblems } from './useProblems';

/** Review mode's check that the solver loads and works in this browser. Development builds only. */
const SolverCheck = import.meta.env.DEV ? lazy(() => import('../review/SolverCheck')) : null;

/**
 * Every problem's picture on one page, for reviewing them side by side.
 *
 * The headings, the filters and the counts come from the problem index, which
 * is part of the first load. The pictures need each problem's full data, which
 * is fetched here, for the tracks of the problems on show, when the page opens.
 */
export function GalleryPage() {
  const [params, setParams] = useSearchParams();
  const activeTag = params.get('tag');
  /** The track on show, when a puzzle is picked. */
  const track = puzzleEntry(params.get('puzzle'));
  const reviewing = import.meta.env.DEV && params.get('review') === '1';
  /** The one card whose reference solution is being replayed (review mode). */
  const [replayingId, setReplayingId] = useState<string | null>(null);

  const inTrack = PROBLEMS.filter((problem) => !track || problem.puzzle === track.id);
  const visible = inTrack.filter((problem) => activeTag === null || (problem.tags as readonly string[]).includes(activeTag));

  const select = (key: 'tag' | 'puzzle', value: string | null) => {
    const next = new URLSearchParams(params);
    if (value === null) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };
  const selectTag = (tag: SkillTag | null) => select('tag', tag);

  // The full data of the problems on show: fetched by track, and only the tracks that are needed.
  const fetched = useTrackProblems(visible.map((summary) => summary.puzzle));
  const shown = fetched.status === 'ready' ? visible.flatMap((summary) => fetched.value.find((problem) => problem.id === summary.id) ?? []) : [];

  return (
    <div className="page">
      <div className="list-heading">
        <h1>Gallery</h1>
        <p className="muted">
          {visible.length} of {PROBLEMS.length} problems
          {reviewing && ' · review mode (development only)'}
        </p>
      </div>

      <div className="chips" role="group" aria-label="Filter by puzzle">
        <button type="button" className="chip" aria-pressed={!track} onClick={() => select('puzzle', null)}>
          All puzzles
        </button>
        {PUZZLE_REGISTRY.map((entry) => (
          <button key={entry.id} type="button" className="chip" aria-pressed={track?.id === entry.id} aria-label={entry.name} onClick={() => select('puzzle', entry.id)}>
            {entry.id} <span className="chip-count">{PROBLEMS.filter((p) => p.puzzle === entry.id).length}</span>
          </button>
        ))}
      </div>

      {track && <TrackHeader entry={track} problems={inTrack.length} />}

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

      {visible.length > 0 && fetched.status === 'loading' && (
        <p className="muted" role="status">
          Loading the pictures…
        </p>
      )}
      {fetched.status === 'failed' && <ReloadNotice title="The pictures could not be loaded" message={fetched.message} />}
      <ul className={reviewing ? 'gallery reviewing' : 'gallery'}>
        {shown.map((problem) => (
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
      {visible.length === 0 && (
        <p className="empty">{track && inTrack.length === 0 ? `There are no problems for the ${track.name} yet.` : 'No problems have this tag.'}</p>
      )}
    </div>
  );
}
