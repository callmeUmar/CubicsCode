/**
 * The parts of the validator that every puzzle's rules share: small helpers,
 * and the checks that only look at a problem's own text and bookkeeping.
 *
 * They were part of validate.ts and are unchanged; they live here so that the
 * rules for the 3x3 (validate.ts) and the rules for the other puzzles
 * (validatePuzzle.ts) can both use them.
 */
import { PROVENANCE_SOURCES, type Problem } from './types';

export interface ValidationFailure {
  readonly problemId: string;
  readonly reason: string;
}

export const isText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
export const plural = (n: number) => `${n} move${n === 1 ? '' : 's'}`;
export const quoted = (value: unknown) => JSON.stringify(value) ?? String(value);

/** The items of a match problem that need a provenance entry. */
export const MATCH_PROVENANCE_ITEMS = ['start', 'goal', 'reference'] as const;

export function checkProvenance(problem: Problem, items: readonly string[], reasons: string[]): void {
  for (const item of items) {
    const entry = problem.provenance?.[item];
    if (!entry) {
      reasons.push(`provenance is missing for "${item}"`);
    } else if (!PROVENANCE_SOURCES.includes(entry.source)) {
      reasons.push(
        `provenance for "${item}" has an unknown source ${quoted(entry.source)} (allowed: ${PROVENANCE_SOURCES.join(', ')})`,
      );
    } else if (entry.source === 'memory' && !isText(entry.verifiedBy)) {
      reasons.push(`provenance for "${item}" says it came from memory but not how it was verified`);
    } else if (entry.source === 'constructed' && !isText(entry.note)) {
      reasons.push(`provenance for "${item}" says it was constructed but does not name the script and seed`);
    }
  }
}

/** Field names under which someone might store an answer that must be computed instead. */
const ANSWER_FIELDS = ['answer', 'answerIndex', 'correct', 'correctOption', 'order', 'repeats'] as const;

/** The answer-like fields a problem carries although its kind must not store one. */
export function storedAnswerFields(problem: Problem): string[] {
  return ANSWER_FIELDS.filter((field) => (problem as unknown as Record<string, unknown>)[field] !== undefined);
}

/** For the kinds whose difficulty is set by hand: the reason must be written down. */
export function checkHandSetDifficulty(problem: Problem, reasons: string[]): void {
  if (!isText(problem.difficultyNote)) {
    reasons.push(`kind "${problem.kind}" has no difficulty rule, so difficultyNote must say why this one is ${problem.difficulty}`);
  }
}

// --- The rules for the other puzzles, kept out of the first page --------------

/**
 * The validator's rules for puzzles other than the 3x3 (validatePuzzle.ts) need
 * the shared core's model, group tools and solvers. validate.ts is part of what
 * every page can import, so it must not import those; if it did, the first page
 * would load them. Instead validatePuzzle.ts installs its rules here when it is
 * imported, which only the validate script, the tests and pages that have
 * loaded a puzzle do.
 */
export interface PuzzleRules {
  /** Every reason the problem is not acceptable, added to `reasons`. */
  check(problem: Problem, reasons: string[]): void;
  /** What makes two problems the same puzzle; null if the problem cannot be read. */
  key(problem: Problem): { readonly key: string; readonly same: string } | null;
  /** The computed answer of a problem that is answered and not played. */
  answer(problem: Problem): string;
  /** The "moves" column of the summary. */
  moves(problem: Problem): string;
}

let installed: PuzzleRules | null = null;

export function installPuzzleRules(rules: PuzzleRules): void {
  installed = rules;
}

/** The installed rules, or null if validatePuzzle.ts has not been imported. */
export function puzzleRules(): PuzzleRules | null {
  return installed;
}

/** What validation says about a problem on another puzzle when those rules are not there to check it. */
export const RULES_NOT_LOADED = 'the rules for puzzles other than the 3x3 are not loaded here, so this problem was not checked (import problems/validatePuzzle)';
