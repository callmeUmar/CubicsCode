import type { PuzzleEntry } from '../puzzles/registry';

interface Props {
  entry: PuzzleEntry;
  /** How many problems the track has, and how many of them are solved. */
  problems: number;
  solved?: number;
}

/**
 * A track: one puzzle's own list of problems. Shown above the problems when a
 * puzzle is picked in the list or the gallery. The rating is the puzzle's, for
 * the whole track; each problem's own Easy, Medium or Hard is its level inside it.
 */
export function TrackHeader({ entry, problems, solved }: Props) {
  return (
    <section className="track" aria-label={`The ${entry.name} track`}>
      <h2 className="track-title">
        {entry.name}
        <span className={`difficulty ${entry.rating.toLowerCase()}`} title="How hard the puzzle itself is. Each problem also has its own level.">
          {entry.rating} puzzle
        </span>
        <span className="muted track-count">
          {problems} {problems === 1 ? 'problem' : 'problems'}
          {solved !== undefined && problems > 0 && `, ${solved} solved`}
        </span>
      </h2>
      <dl className="track-facts">
        <div>
          <dt>Counting moves</dt>
          <dd>{entry.metric.says}</dd>
        </div>
        <div>
          <dt>Writing moves</dt>
          <dd>{entry.notation}</dd>
        </div>
      </dl>
    </section>
  );
}
