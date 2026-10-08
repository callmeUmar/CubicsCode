/**
 * The problem registry. To add a problem, create a file in ./data and add it
 * to the list below. See the README for the details.
 */
import oneTwistAway from './data/01-one-twist-away';
import undoTheTrigger from './data/02-undo-the-trigger';
import checkerboard from './data/03-checkerboard';
import whiteCross from './data/04-white-cross';
import firstLayer from './data/05-first-layer';
import theSune from './data/06-the-sune';
import cornerCycle from './data/07-corner-cycle';
import theTPerm from './data/08-the-t-perm';
import superflip from './data/09-superflip';
import theFullSolve from './data/10-the-full-solve';
import { SKILL_TAGS, isMatchProblem, type MatchProblem, type Problem, type SkillTag } from './types';

export const PROBLEMS: readonly Problem[] = [
  oneTwistAway,
  undoTheTrigger,
  checkerboard,
  whiteCross,
  firstLayer,
  theSune,
  cornerCycle,
  theTPerm,
  superflip,
  theFullSolve,
].sort((a, b) => a.number - b.number);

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

/** The problems the app can play today. */
export const MATCH_PROBLEMS: readonly MatchProblem[] = PROBLEMS.filter(isMatchProblem);

export * from './types';
export * from './resolve';
export * from './validate';
