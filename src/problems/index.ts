/**
 * Every problem of every track, in one list: for the validator, the scripts
 * and the tests. A track's problems are listed in ./tracks.
 *
 * The app itself does not import this file. The first page has the generated
 * index (./problemIndex.ts, through ./catalog.ts), and a problem's full data is
 * fetched when it is first wanted (./load.ts). A test keeps it that way
 * (src/firstLoad.test.ts).
 */
import cube2x2 from './tracks/2x2';
import cube3x3 from './tracks/3x3';
import cube4x4 from './tracks/4x4';
import cube5x5 from './tracks/5x5';
import cube6x6 from './tracks/6x6';
import cube7x7 from './tracks/7x7';
import { SKILL_TAGS, isMatchProblem, type MatchProblem, type Problem, type SkillTag } from './types';

/**
 * The 60 problems of the 3x3 track. (The name is Stage 2's, from when there
 * was one track: its tests and scripts mean these problems by it.)
 */
export const PROBLEMS: readonly Problem[] = [...cube3x3].sort((a, b) => a.number - b.number);

/** Every problem of every track, in the order of the problem list. */
export const ALL_PROBLEMS: readonly Problem[] = [...cube2x2, ...cube3x3, ...cube4x4, ...cube5x5, ...cube6x6, ...cube7x7].sort((a, b) => a.number - b.number);


export function getProblem(id: string): Problem | undefined {
  return ALL_PROBLEMS.find((p) => p.id === id);
}

/** Like getProblem, but only for problems of kind "match". */
export function getMatchProblem(id: string): MatchProblem | undefined {
  const problem = getProblem(id);
  return problem && isMatchProblem(problem) ? problem : undefined;
}

/** The skill tags that at least one problem uses, in the order of the closed set. */
export const ALL_TAGS: readonly SkillTag[] = SKILL_TAGS.filter((tag) => ALL_PROBLEMS.some((p) => p.tags.includes(tag)));

/** The problems of the 3x3 track that are played by turning a cube until it matches a goal. */
export const MATCH_PROBLEMS: readonly MatchProblem[] = PROBLEMS.filter(isMatchProblem);

export * from './types';
export * from './resolve';
export * from './validate';
