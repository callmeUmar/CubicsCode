import { PROBLEM_INDEX } from '../problems/catalog';

/** Where the links around a problem lead. */
export interface ProblemNav {
  readonly back: { readonly to: string; readonly label: string };
  readonly previous?: string;
  readonly next?: string;
}

/** The links around a problem of the problem list: back to the list, and to its neighbours by number. */
export function navFor(problem: { readonly id: string }): ProblemNav {
  const index = PROBLEM_INDEX.findIndex((summary) => summary.id === problem.id);
  const link = (other: { readonly id: string } | undefined) => (other ? `/problems/${other.id}` : undefined);
  return {
    back: { to: '/', label: '← All problems' },
    previous: index > 0 ? link(PROBLEM_INDEX[index - 1]) : undefined,
    next: index >= 0 ? link(PROBLEM_INDEX[index + 1]) : undefined,
  };
}
