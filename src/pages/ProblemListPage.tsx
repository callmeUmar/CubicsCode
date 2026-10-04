import { Link, useSearchParams } from 'react-router-dom';
import { ALL_TAGS, CUBE_SIZES, DIFFICULTIES, PROBLEMS, type Problem } from '../problems';
import type { ProgressMap } from '../storage';
import { useProgress } from '../storage/useProgress';

const ANY = 'all';

/**
 * The filters, in display order. Each one reads its options from the problem
 * data, so a new cube size or tag shows up here without changes.
 */
const FILTERS = [
  { key: 'size', label: 'Cube size', anyLabel: 'All sizes', options: CUBE_SIZES as readonly string[] },
  { key: 'difficulty', label: 'Difficulty', anyLabel: 'All difficulties', options: DIFFICULTIES as readonly string[] },
  { key: 'tag', label: 'Tag', anyLabel: 'All tags', options: ALL_TAGS },
  { key: 'status', label: 'Status', anyLabel: 'All', options: ['Solved', 'Unsolved'] },
] as const;

type FilterKey = (typeof FILTERS)[number]['key'];

function matches(problem: Problem, key: FilterKey, value: string, progress: ProgressMap): boolean {
  if (value === ANY) return true;
  switch (key) {
    case 'size':
      return problem.cubeSize === value;
    case 'difficulty':
      return problem.difficulty === value;
    case 'tag':
      return problem.tags.includes(value);
    case 'status':
      return (progress[problem.id]?.solved ?? false) === (value === 'Solved');
  }
}

export function ProblemListPage() {
  const { progress } = useProgress();
  const [params, setParams] = useSearchParams();

  const valueOf = (key: FilterKey) => params.get(key) ?? ANY;
  const setFilter = (key: FilterKey, value: string) => {
    const next = new URLSearchParams(params);
    if (value === ANY) next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const visible = PROBLEMS.filter((p) => FILTERS.every((f) => matches(p, f.key, valueOf(f.key), progress)));
  const solvedCount = PROBLEMS.filter((p) => progress[p.id]?.solved).length;
  const filtered = FILTERS.some((f) => valueOf(f.key) !== ANY);

  return (
    <div className="page">
      <div className="list-heading">
        <h1>Problems</h1>
        <p className="muted">
          {solvedCount} of {PROBLEMS.length} solved
        </p>
      </div>

      <form className="filters" onSubmit={(e) => e.preventDefault()}>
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
          <button type="button" className="button" onClick={() => setParams({}, { replace: true })}>
            Clear filters
          </button>
        )}
      </form>

      <div className="table-wrap">
        <table className="problem-table">
          <thead>
            <tr>
              <th scope="col" className="col-status">
                Status
              </th>
              <th scope="col">Title</th>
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
              return (
                <tr key={problem.id}>
                  <td className="col-status">
                    {done?.solved ? (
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
                        {done.bestMoves} <span className="muted">/ {problem.optimalMoves}</span>
                      </>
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
        {visible.length === 0 && <p className="empty">No problems match these filters.</p>}
      </div>
      <p className="muted footnote">Best shows your fewest moves next to the length of the reference solution.</p>
    </div>
  );
}
