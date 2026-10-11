/** Pieces that every kind of review card uses. Development builds only, like the rest of this folder. */
import { useEffect, useState } from 'react';
import type { Problem } from '../problems/types';
import { checkProblem } from './validation';

/** The validator's verdict on a problem: null while it runs, then the list of failures (empty when it passes). */
export function useValidatorFailures(problem: Problem): string[] | null {
  const [failures, setFailures] = useState<string[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    void checkProblem(problem).then((found) => {
      if (!cancelled) setFailures(found);
    });
    return () => {
      cancelled = true;
    };
  }, [problem]);
  return failures;
}

/** The validator's verdict as list items, for inside a "review-checks" list. */
export function ValidatorResult({ failures }: { failures: string[] | null }) {
  return (
    <>
      {failures === null && <li className="muted">Running the validator…</li>}
      {failures !== null && failures.length === 0 && <li className="check-pass">All validator checks passed.</li>}
      {failures?.map((failure) => (
        <li key={failure} className="check-fail">
          Failed: {failure}
        </li>
      ))}
    </>
  );
}

/** Where each item of a problem came from and how it was checked. */
export function ProvenanceList({ problem }: { problem: Problem }) {
  return (
    <dl className="provenance">
      {Object.entries(problem.provenance).map(([item, entry]) => (
        <div key={item}>
          <dt>
            {item}: <span className="provenance-source">{entry.source}</span>
          </dt>
          {entry.note && <dd>{entry.note}</dd>}
          {entry.verifiedBy && <dd>Verified by: {entry.verifiedBy}</dd>}
        </div>
      ))}
    </dl>
  );
}
