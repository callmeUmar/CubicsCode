/**
 * A problem's summary: what the problem list, its filters and its search need
 * to know about it, and nothing else. Every problem's summary is in the first
 * page's load (the generated index, ./problemIndex.ts); the rest of a problem
 * (its start, goal, hints, reference and provenance) is fetched when it is
 * first wanted (./load.ts).
 *
 * Because every summary is in the first load, the generated file writes each
 * one as a short row and this file turns rows back into summaries.
 */
import { PUZZLE_IDS } from '../puzzles/registry';
import { DIFFICULTIES, KINDS, SKILL_TAGS, type Difficulty, type Kind, type Puzzle, type SkillTag } from './types';

export interface ProblemSummary {
  readonly id: string;
  /** Position in the problem list. */
  readonly number: number;
  readonly title: string;
  readonly puzzle: Puzzle;
  readonly kind: Kind;
  /** The problem's level inside its track. (The track's rating is the puzzle's, from the registry.) */
  readonly difficulty: Difficulty;
  readonly tags: readonly SkillTag[];
  /** For a problem that is played: the length of its reference, which a solve is compared with. */
  readonly bestKnownMoves?: number;
}

/**
 * A summary as a row of the generated index:
 *
 *   [number, id, title, code, tags, bestKnownMoves?]
 *
 *   code  100 x the puzzle's place in the registry + 10 x the kind's place in
 *         KINDS + the level's place in DIFFICULTIES (3x3, match, Easy is 100)
 *   tags  one character per tag, in the problem's own order: the tag's place
 *         in SKILL_TAGS as a digit in base 36 ("08" is Warm-up, Shortest path)
 */
export type SummaryRow = readonly [number: number, id: string, title: string, code: number, tags: string, bestKnownMoves?: number];

const place = <T>(list: readonly T[], value: T, what: string): number => {
  const index = list.indexOf(value);
  if (index < 0) throw new Error(`${what} ${JSON.stringify(value)} is not one the index can write`);
  return index;
};

export function packSummary(summary: ProblemSummary): SummaryRow {
  if (KINDS.length > 10 || DIFFICULTIES.length > 10 || SKILL_TAGS.length > 36) throw new Error('The index format has no room for this many kinds, levels or tags.');
  const code = 100 * place(PUZZLE_IDS, summary.puzzle, 'puzzle') + 10 * place(KINDS, summary.kind, 'kind') + place(DIFFICULTIES, summary.difficulty, 'level');
  const tags = summary.tags.map((tag) => place(SKILL_TAGS, tag, 'tag').toString(36)).join('');
  const row = [summary.number, summary.id, summary.title, code, tags] as const;
  return summary.bestKnownMoves === undefined ? row : [...row, summary.bestKnownMoves];
}

export function unpackSummary(row: SummaryRow): ProblemSummary {
  const [number, id, title, code, tags, bestKnownMoves] = row;
  const puzzle = PUZZLE_IDS[Math.floor(code / 100)] as Puzzle | undefined;
  const kind = KINDS[Math.floor(code / 10) % 10] as Kind | undefined;
  const difficulty = DIFFICULTIES[code % 10] as Difficulty | undefined;
  const names = [...tags].map((digit) => SKILL_TAGS[parseInt(digit, 36)] as SkillTag | undefined);
  if (puzzle === undefined || kind === undefined || difficulty === undefined || names.includes(undefined)) {
    throw new Error(`The problem index has a row it cannot read (problem ${number}). Run "npm run problem-index".`);
  }
  return { id, number, title, puzzle, kind, difficulty, tags: names as SkillTag[], ...(bestKnownMoves === undefined ? {} : { bestKnownMoves }) };
}
