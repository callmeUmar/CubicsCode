import { PROBLEMS, type Problem } from '../problems';

/** Where the links around a problem lead. */
export interface ProblemNav {
  readonly back: { readonly to: string; readonly label: string };
  readonly previous?: string;
  readonly next?: string;
}

/** The links around a problem of the problem list: back to the list, and to its neighbours by number. */
export function navFor(problem: Problem): ProblemNav {
  const index = PROBLEMS.indexOf(problem);
  const link = (other: Problem | undefined) => (other ? `/problems/${other.id}` : undefined);
  return {
    back: { to: '/', label: '← All problems' },
    previous: index > 0 ? link(PROBLEMS[index - 1]) : undefined,
    next: index >= 0 ? link(PROBLEMS[index + 1]) : undefined,
  };
}
