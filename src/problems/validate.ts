/**
 * Checks that every problem is well formed and that its solution really works.
 * Used by `npm run validate` (scripts/validate.ts) and by the test suite, so
 * a broken problem fails both.
 */
import {
  applyMoves,
  countMoves,
  findShortestSolution,
  formatMoves,
  matchesGoal,
  STICKER_COUNT,
} from '../engine';
import { resolveProblem, type ResolvedProblem } from './resolve';
import { DIFFICULTIES, difficultyForMoves, type Problem } from './types';

/**
 * Reference solutions up to this many moves are checked for true optimality by
 * exhaustive search. Longer ones would take too long, so they stay "best known".
 */
export const PROVABLE_MOVES = 6;

export interface ValidationFailure {
  readonly problemId: string;
  readonly reason: string;
}

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const plural = (n: number) => `${n} move${n === 1 ? '' : 's'}`;

/** Every reason this one problem is not acceptable. Empty means it passed. */
export function validateProblem(problem: Problem): string[] {
  const reasons: string[] = [];

  // --- Required fields ---
  if (!isText(problem.id) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(problem.id)) {
    reasons.push('id must be lowercase letters, digits and hyphens');
  }
  if (!isText(problem.title)) reasons.push('title is missing');
  if (!DIFFICULTIES.includes(problem.difficulty)) {
    reasons.push(`difficulty must be one of ${DIFFICULTIES.join(', ')} (got ${JSON.stringify(problem.difficulty)})`);
  }
  if (!Array.isArray(problem.tags) || problem.tags.length === 0 || !problem.tags.every(isText)) {
    reasons.push('needs at least one tag');
  }
  if (!isText(problem.description)) reasons.push('description is missing');
  for (const tier of ['nudge', 'firstSteps', 'explanation'] as const) {
    if (!isText(problem.hints?.[tier])) reasons.push(`hint tier "${tier}" is missing`);
  }

  // --- Start, goal and reference must be readable ---
  let resolved: ResolvedProblem;
  try {
    resolved = resolveProblem(problem);
  } catch (error) {
    reasons.push(`start, goal or reference solution cannot be read: ${(error as Error).message}`);
    return reasons;
  }
  const { start, goal, mask, reference } = resolved;
  if (mask.length !== STICKER_COUNT) {
    reasons.push(`mask must have ${STICKER_COUNT} entries (got ${mask.length})`);
    return reasons;
  }

  // --- The reference solution must work ---
  const solves = matchesGoal(applyMoves(start, reference), goal, mask);
  if (!solves) reasons.push('the reference solution does not take the start to the goal');

  if (problem.bestKnownMoves !== reference.length) {
    reasons.push(
      `bestKnownMoves is ${problem.bestKnownMoves} but the reference solution has ${plural(reference.length)}`,
    );
  }

  const trivial = matchesGoal(start, goal, mask);
  if (trivial) reasons.push('the start already matches the goal, so there is nothing to solve');

  // --- Optimality: provable only for short solutions ---
  if (solves && !trivial) {
    if (reference.length <= PROVABLE_MOVES) {
      const shorter = findShortestSolution(start, goal, mask, reference.length - 1);
      if (shorter) {
        reasons.push(
          `the reference solution is not the shortest: ${formatMoves(shorter)} (${plural(shorter.length)}) also reaches the goal`,
        );
      } else if (problem.provenOptimal !== true) {
        reasons.push('the search shows no shorter solution exists, so this should be marked provenOptimal: true');
      }
    } else if (problem.provenOptimal === true) {
      reasons.push(
        `provenOptimal can only be claimed up to ${PROVABLE_MOVES} moves, where the search can check it (this has ${reference.length})`,
      );
    }
  }

  // --- Difficulty rule ---
  const expected = difficultyForMoves(reference.length);
  if (DIFFICULTIES.includes(problem.difficulty) && problem.difficulty !== expected && !isText(problem.difficultyNote)) {
    reasons.push(
      `difficulty is ${problem.difficulty} but ${plural(reference.length)} means ${expected} by the rule; change it or give the reason in difficultyNote`,
    );
  }

  return reasons;
}

/** Validate a whole set of problems, including that ids and numbers are unique. */
export function validateProblems(problems: readonly Problem[]): ValidationFailure[] {
  const failures: ValidationFailure[] = [];
  const idCount = new Map<string, number>();
  const numberOwners = new Map<number, string[]>();
  for (const p of problems) {
    idCount.set(p.id, (idCount.get(p.id) ?? 0) + 1);
    numberOwners.set(p.number, [...(numberOwners.get(p.number) ?? []), p.id]);
  }

  const reported = new Set<string>();
  for (const problem of problems) {
    const reasons = validateProblem(problem);
    if ((idCount.get(problem.id) ?? 0) > 1 && !reported.has(problem.id)) {
      reported.add(problem.id);
      reasons.unshift(`id is used by ${idCount.get(problem.id)} problems; ids must be unique`);
    }
    const sharing = numberOwners.get(problem.number) ?? [];
    if (sharing.length > 1 && sharing[0] === problem.id) {
      reasons.push(`number ${problem.number} is shared by: ${sharing.join(', ')}`);
    }
    for (const reason of reasons) failures.push({ problemId: problem.id, reason });
  }
  return failures;
}

/** One line describing a problem that passed, for the validation report. */
export function describeProblem(problem: Problem): string {
  const moves = plural(countMoves(problem.referenceSolution));
  return `${moves}, ${problem.provenOptimal ? 'proven optimal' : 'best known'}`;
}
