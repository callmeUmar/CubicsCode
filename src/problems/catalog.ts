/**
 * The catalogue of problems as the first page has it: one summary per problem,
 * from the generated index. It is enough for the problem list, its filters and
 * its search, for a problem's place among its neighbours, and for knowing
 * which track a problem belongs to. Nothing here reads a problem's full data.
 */
import { PROBLEM_ROWS } from './problemIndex';
import { unpackSummary, type ProblemSummary } from './summary';
import { SKILL_TAGS, type SkillTag } from './types';

/** Every problem's summary, in the order of the problem list. */
export const PROBLEM_INDEX: readonly ProblemSummary[] = PROBLEM_ROWS.map(unpackSummary).sort((a, b) => a.number - b.number);

const BY_ID: ReadonlyMap<string, ProblemSummary> = new Map(PROBLEM_INDEX.map((summary) => [summary.id, summary]));

/** The summary of a problem, or undefined if there is no problem with that id. */
export function summaryOf(id: string): ProblemSummary | undefined {
  return BY_ID.get(id);
}

/** The skill tags that at least one problem uses, in the order of the closed set. */
export const TAGS_IN_USE: readonly SkillTag[] = SKILL_TAGS.filter((tag) => PROBLEM_INDEX.some((summary) => summary.tags.includes(tag)));

export type { ProblemSummary };
