/**
 * Every problem of every track, in one list: for the validator, the scripts
 * and the tests. A track's problems are listed in ./tracks.
 *
 * The app itself does not import this file. The first page has the generated
 * index (./problemIndex.ts, through ./catalog.ts), and a problem's full data is
 * fetched when it is first wanted (./load.ts). A test keeps it that way
 * (src/firstLoad.test.ts).
 */
import cube3x3 from './tracks/3x3';
import { SKILL_TAGS, isMatchProblem, type MatchProblem, type Problem, type SkillTag } from './types';

export const PROBLEMS: readonly Problem[] = [...cube3x3].sort((a, b) => a.number - b.number);


export function getProblem(id: string): Problem | undefined {
  return PROBLEMS.find((p) => p.id === id);
}

/** Like getProblem, but only for problems of kind "match". */
export function getMatchProblem(id: string): MatchProblem | undefined {
  const problem = getProblem(id);
  return problem && isMatchProblem(problem) ? problem : undefined;
}

/** The skill tags that at least one problem uses, in the order of the closed set. */
export const ALL_TAGS: readonly SkillTag[] = SKILL_TAGS.filter((tag) => PROBLEMS.some((p) => p.tags.includes(tag)));

/** The problems that are played by turning a cube until it matches a goal. */
export const MATCH_PROBLEMS: readonly MatchProblem[] = PROBLEMS.filter(isMatchProblem);

export * from './types';
export * from './resolve';
export * from './validate';
