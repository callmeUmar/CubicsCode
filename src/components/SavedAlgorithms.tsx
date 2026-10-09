import { formatTime } from '../session/useCubeSession';
import type { SavedAlgorithm } from '../storage';

interface Props {
  algorithms: readonly SavedAlgorithm[];
  onDelete(id: string): void;
}

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** The algorithms the user saved for this problem, newest first. */
export function SavedAlgorithms({ algorithms, onDelete }: Props) {
  if (algorithms.length === 0) return null;
  return (
    <section className="panel saved" aria-labelledby="saved-heading">
      <h2 id="saved-heading">Saved algorithms</h2>
      <ul className="saved-list">
        {[...algorithms].reverse().map((algorithm) => (
          <li key={algorithm.id}>
            <p className="moves">{algorithm.simplifiedMoves}</p>
            <p className="muted saved-meta">
              <span>
                {algorithm.moveCount} {algorithm.moveCount === 1 ? 'move' : 'moves'} · {formatTime(algorithm.timeMs)} ·{' '}
                {dateFormat.format(new Date(algorithm.savedAt))}
              </span>
              <button type="button" className="link-button" onClick={() => onDelete(algorithm.id)}>
                Delete<span className="visually-hidden"> the algorithm {algorithm.simplifiedMoves}</span>
              </button>
            </p>
            {algorithm.rawMoves !== algorithm.simplifiedMoves && (
              <details>
                <summary>Every turn as made</summary>
                <p className="moves">{algorithm.rawMoves}</p>
              </details>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
