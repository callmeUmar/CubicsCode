import type { Problem } from '../problems/types';

/** The line under a card's title: which puzzle, the problem's level, a few words on it, and its tags. */
export function CardMeta({ problem, summary }: { problem: Problem; summary: string }) {
  return (
    <p className="meta">
      <span className="puzzle-tag">{problem.puzzle}</span>
      <span className={`difficulty ${problem.difficulty.toLowerCase()}`}>{problem.difficulty}</span>
      <span className="muted">{summary}</span>
      <span className="tags">
        {problem.tags.map((tag) => (
          <span key={tag} className="tag">
            {tag}
          </span>
        ))}
      </span>
    </p>
  );
}
