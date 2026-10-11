import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { TrackHeader } from '../components/TrackHeader';
import { ALL_TAGS, DIFFICULTIES, PROBLEMS, toPlayable, type Problem } from '../problems';
import { PUZZLE_IDS, puzzleEntry } from '../puzzles/registry';
import { wrongAnswersText } from '../session/answers';
import type { AnswerProgress } from '../storage';
import { useProgress } from '../storage/useProgress';

const ANY = 'all';

/**
 * The filters, in display order. They combine: a problem is listed only if it
 * passes all of them and the title search. The puzzles come from the puzzle
 * registry and the tags from the problem data, so a new puzzle or tag shows up
 * here without changes. A puzzle is a track: picking one shows that track.
 */
const FILTERS = [
  { key: 'puzzle', label: 'Puzzle', anyLabel: 'All puzzles', options: PUZZLE_IDS },
  { key: 'difficulty', label: 'Difficulty', anyLabel: 'All difficulties', options: DIFFICULTIES as readonly string[] },
  { key: 'tag', label: 'Tag', anyLabel: 'All tags', options: ALL_TAGS as readonly string[] },
  { key: 'status', label: 'Status', anyLabel: 'All', options: ['Solved', 'Unsolved'] },
] as const;

type FilterKey = (typeof FILTERS)[number]['key'];

function matches(problem: Problem, key: FilterKey, value: string, isSolved: (problemId: string) => boolean): boolean {
  if (value === ANY) return true;
  switch (key) {
    case 'puzzle':
      return problem.puzzle === value;
    case 'difficulty':
      return problem.difficulty === value;
    case 'tag':
      return (problem.tags as readonly string[]).includes(value);
    case 'status':
      return isSolved(problem.id) === (value === 'Solved');
  }
}

/**
 * For every problem that is played: the length of its reference, which is the
 * number a solve is compared with. Worked out once, when the page is first loaded.
 */
const BEST_KNOWN: ReadonlyMap<string, number> = new Map(
  PROBLEMS.flatMap((problem) => {
    // A problem on another puzzle is read by that puzzle's own code, which this page does not load. Its
    // reference's length is in its data, and validation has checked it.
    if (problem.puzzle !== '3x3') return problem.kind === 'match' ? [[problem.id, problem.bestKnownMoves] as const] : [];
    const play = toPlayable(problem);
    return play ? [[problem.id, play.bestKnownMoves] as const] : [];
  }),
);

const SEARCH_KEY = 'q';

/** The "Best" cell of a problem that is answered and not played: how many wrong answers came before the right one. */
function answerSummary(answered: AnswerProgress): string {
  if (!answered.solved) return `${wrongAnswersText(answered.wrongAnswers)} so far`;
  return answered.wrongAnswers === 0 ? 'first try' : `after ${wrongAnswersText(answered.wrongAnswers)}`;
}

/** True if every word typed appears in the problem's number-and-title line. */
function matchesSearch(problem: Problem, search: string): boolean {
  const title = `${problem.number}. ${problem.title}`.toLowerCase();
  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => title.includes(word));
}

export function ProblemListPage() {
  const { progress, answers, isSolved } = useProgress();
  const [params, setParams] = useSearchParams();

  const valueOf = (key: FilterKey) => params.get(key) ?? ANY;
  const setFilter = (key: FilterKey, value: string) => {
    const next = new URLSearchParams(params);
    if (value === ANY) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  // The text box keeps its own state so that fast typing never loses a letter;
  // the address bar follows it, which makes a filtered list linkable.
  const [search, setSearchText] = useState(() => params.get(SEARCH_KEY) ?? '');
  const setSearch = (text: string) => {
    setSearchText(text);
    const next = new URLSearchParams(params);
    if (text === '') next.delete(SEARCH_KEY);
    else next.set(SEARCH_KEY, text);
    setParams(next, { replace: true });
  };
  const clearAll = () => {
    setSearchText('');
    setParams({}, { replace: true });
  };

  const visible = PROBLEMS.filter(
    (p) => matchesSearch(p, search) && FILTERS.every((f) => matches(p, f.key, valueOf(f.key), isSolved)),
  );
  const solvedCount = PROBLEMS.filter((p) => isSolved(p.id)).length;
  const filtered = search !== '' || FILTERS.some((f) => valueOf(f.key) !== ANY);
  /** The track on show, when the puzzle filter is set to a puzzle there is. */
  const track = puzzleEntry(valueOf('puzzle'));
  const inTrack = track ? PROBLEMS.filter((p) => p.puzzle === track.id) : [];

  return (
    <div className="page">
      <div className="list-heading">
        <h1>Problems</h1>
        <p className="muted" role="status">
          {filtered ? `Showing ${visible.length} of ${PROBLEMS.length} · ` : ''}
          {solvedCount} of {PROBLEMS.length} solved
        </p>
      </div>

      <form className="filters" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="filter filter-search">
          <span>Search titles</span>
          <input
            type="search"
            value={search}
            placeholder="e.g. cross"
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {FILTERS.map((filter) => (
          <label key={filter.key} className="filter">
            <span>{filter.label}</span>
            <select value={valueOf(filter.key)} onChange={(e) => setFilter(filter.key, e.target.value)}>
              <option value={ANY}>{filter.anyLabel}</option>
              {filter.options.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        ))}
        {filtered && (
          <button type="button" className="button" onClick={clearAll}>
            Clear all
          </button>
        )}
      </form>

      {track && <TrackHeader entry={track} problems={inTrack.length} solved={inTrack.filter((p) => isSolved(p.id)).length} />}

      <div className="table-wrap">
        <table className="problem-table">
          <thead>
            <tr>
              <th scope="col" className="col-status">
                Status
              </th>
              <th scope="col">Title</th>
              <th scope="col" className="col-puzzle">
                Puzzle
              </th>
              <th scope="col">Difficulty</th>
              <th scope="col" className="col-tags">
                Tags
              </th>
              <th scope="col" className="col-best">
                Best
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((problem) => {
              const done = progress[problem.id];
              const answered = answers[problem.id];
              return (
                <tr key={problem.id}>
                  <td className="col-status">
                    {isSolved(problem.id) ? (
                      <span className="check" role="img" aria-label="Solved">
                        ✓
                      </span>
                    ) : (
                      <span className="visually-hidden">Not solved</span>
                    )}
                  </td>
                  <td>
                    <Link to={`/problems/${problem.id}`} className="problem-link">
                      {problem.number}. {problem.title}
                    </Link>
                  </td>
                  <td className="col-puzzle">
                    <span className="puzzle-tag">{problem.puzzle}</span>
                  </td>
                  <td>
                    <span className={`difficulty ${problem.difficulty.toLowerCase()}`}>{problem.difficulty}</span>
                  </td>
                  <td className="col-tags">
                    <span className="tags">
                      {problem.tags.map((tag) => (
                        <span key={tag} className="tag">
                          {tag}
                        </span>
                      ))}
                    </span>
                  </td>
                  <td className="col-best">
                    {done ? (
                      <>
                        {done.bestMoves}{' '}
                        {BEST_KNOWN.has(problem.id) && <span className="muted">/ {BEST_KNOWN.get(problem.id)}</span>}
                      </>
                    ) : answered ? (
                      <span className="muted">{answerSummary(answered)}</span>
                    ) : (
                      <span className="muted" aria-label="No solve yet">
                        –
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {visible.length === 0 &&
          (track && inTrack.length === 0 ? (
            <p className="empty">
              There are no problems for the {track.name} yet. You can practise on it in <Link to={`/mix?puzzle=${track.id}`}>Mix</Link>.
            </p>
          ) : (
            <p className="empty">No problems match the search and filters.</p>
          ))}
      </div>
      <p className="muted footnote">
        Best shows your fewest moves next to the best known solution. For a problem that is answered and not played, it
        shows how many wrong answers came first.
      </p>
    </div>
  );
}
