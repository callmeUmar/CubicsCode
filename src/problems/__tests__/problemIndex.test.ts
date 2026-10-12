/**
 * The problem index (Stage 3, Step 1.8a): the small list of every problem that
 * the first page loads. It is generated from the problem files, and these tests
 * fail if the generated file is not what the problem files give today.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_PROBLEMS as PROBLEMS, ALL_TAGS, toPlayable, type Problem } from '..';
import { PROBLEM_INDEX, TAGS_IN_USE, summaryOf } from '../catalog';
import { buildRows, renderIndexFile, summarise } from '../indexBuilder';
import { PROBLEM_ROWS } from '../problemIndex';
import { packSummary, unpackSummary, type ProblemSummary, type SummaryRow } from '../summary';

const FILE = resolve(__dirname, '../problemIndex.ts');
const STALE = 'The problem index is stale. Run "npm run problem-index" (or "npm run build", which runs it).';

describe('the generated problem index is up to date', () => {
  it('the file is exactly what the script writes from the problem files', () => {
    expect(readFileSync(FILE, 'utf8') === renderIndexFile(PROBLEMS), STALE).toBe(true);
  });

  it('its rows are the rows of today\'s problems', () => {
    expect(PROBLEM_ROWS, STALE).toEqual(buildRows(PROBLEMS));
  });

  it('has one summary per problem, in the order of the list, saying what the problem says', () => {
    expect(PROBLEM_INDEX.map((summary) => summary.id)).toEqual(PROBLEMS.map((problem) => problem.id));
    for (const problem of PROBLEMS) {
      const summary = summaryOf(problem.id)!;
      expect(summary, problem.id).toMatchObject({
        id: problem.id,
        number: problem.number,
        title: problem.title,
        puzzle: problem.puzzle,
        kind: problem.kind,
        difficulty: problem.difficulty,
      });
      // The tags in the problem's own order: the list shows them as the problem lists them.
      expect(summary.tags, problem.id).toEqual([...problem.tags]);
      // The number a solve is compared with is the one the problem page uses. A problem whose reference is only
      // proof that it can be solved (target: 'none') has none.
      const target =
        problem.puzzle === '3x3' ? toPlayable(problem)?.bestKnownMoves : problem.kind === 'match' && problem.target !== 'none' ? problem.bestKnownMoves : undefined;
      expect(summary.bestKnownMoves, problem.id).toBe(target);
    }
    expect(summaryOf('no-such-problem')).toBeUndefined();
    expect(summaryOf('toString')).toBeUndefined();
  });

  it('a problem with no move target has no number in the index, so the list shows none', () => {
    const untargeted = PROBLEMS.filter((problem) => problem.kind === 'match' && problem.target === 'none');
    expect(untargeted.map((problem) => problem.number)).toEqual([70, 75, 79, 83]);
    for (const problem of untargeted) expect(summaryOf(problem.id)!.bestKnownMoves, problem.id).toBeUndefined();
    // The other full solves do have one.
    expect(summaryOf('2x2-random')!.bestKnownMoves).toBe(8);
    expect(summaryOf('full-solve-random')!.bestKnownMoves).toBe(21);
  });

  it('the tags it offers are the tags the problems use', () => {
    expect(TAGS_IN_USE).toEqual(ALL_TAGS);
  });
});

describe('a stale index is noticed', () => {
  /** The problems with one of them changed. */
  const withChange = (id: string, change: Partial<Problem>) => PROBLEMS.map((problem) => (problem.id === id ? ({ ...problem, ...change } as Problem) : problem));
  const rowOf = (rows: readonly SummaryRow[], id: string) => rows.find((row) => row[1] === id);

  it.each([
    ['a title is edited', { title: 'One Twist Away!' }],
    ['a level is changed', { difficulty: 'Hard' }],
    ['a tag is added', { tags: ['Warm-up', 'Patterns'] }],
    ['the tags change order', { tags: ['Shortest path', 'Warm-up'] }],
    ['the kind changes', { kind: 'cycle' }],
    ['the number changes', { number: 999 }],
  ] as [string, Partial<Problem>][])('when %s', (_what, change) => {
    const changed = withChange('fewer-than-it-took', change);
    expect(rowOf(buildRows(changed), 'fewer-than-it-took')).not.toEqual(rowOf(PROBLEM_ROWS, 'fewer-than-it-took'));
    expect(renderIndexFile(changed)).not.toBe(readFileSync(FILE, 'utf8'));
  });

  it('when a problem is added or removed', () => {
    const extra = { ...PROBLEMS[0], id: 'one-more', number: 999 } as Problem;
    expect(buildRows([...PROBLEMS, extra])).toHaveLength(PROBLEM_ROWS.length + 1);
    expect(renderIndexFile([...PROBLEMS, extra])).not.toBe(readFileSync(FILE, 'utf8'));
    expect(renderIndexFile(PROBLEMS.slice(1))).not.toBe(readFileSync(FILE, 'utf8'));
  });

  it('when a reference gets longer or shorter', () => {
    const before = summarise(PROBLEMS.find((problem) => problem.id === 'undo-the-trigger')!);
    const changed = withChange('undo-the-trigger', { bestKnownMoves: 5 } as Partial<Problem>);
    const after = summarise(changed.find((problem) => problem.id === 'undo-the-trigger')!);
    expect([before.bestKnownMoves, after.bestKnownMoves]).toEqual([4, 5]);
  });

  it('but not when something the list does not show is edited', () => {
    const changed = withChange('one-twist-away', { description: 'Another description.', hints: { nudge: 'n', firstSteps: 'f', explanation: 'e' } });
    expect(renderIndexFile(changed)).toBe(readFileSync(FILE, 'utf8'));
  });
});

describe('the rows of the index', () => {
  const summary: ProblemSummary = { id: 'a-problem', number: 7, title: 'A "Problem", with a comma', puzzle: '4x4', kind: 'possible', difficulty: 'Medium', tags: ['Shortest path', 'Warm-up'] };

  it('a summary survives being written as a row and read back', () => {
    expect(unpackSummary(packSummary(summary))).toEqual(summary);
    expect(unpackSummary(packSummary({ ...summary, bestKnownMoves: 12 }))).toEqual({ ...summary, bestKnownMoves: 12 });
    for (const problem of PROBLEMS) expect(unpackSummary(packSummary(summarise(problem)))).toEqual(summarise(problem));
  });

  it('a row is short: the puzzle, kind and level are one number, the tags one character each', () => {
    // 4x4 is the third puzzle (2), possible the third kind (2), Medium the second level (1).
    expect(packSummary(summary)).toEqual([7, 'a-problem', 'A "Problem", with a comma', 221, '80']);
    expect(packSummary({ ...summary, bestKnownMoves: 0 })).toEqual([7, 'a-problem', 'A "Problem", with a comma', 221, '80', 0]);
  });

  it('refuses to write what it has no way to write', () => {
    expect(() => packSummary({ ...summary, puzzle: 'megaminx' as never })).toThrow('puzzle "megaminx" is not one the index can write');
    expect(() => packSummary({ ...summary, tags: ['Luck' as never] })).toThrow('tag "Luck" is not one the index can write');
  });

  it('refuses to read a row that does not make sense, saying how to put it right', () => {
    const message = 'The problem index has a row it cannot read (problem 7). Run "npm run problem-index".';
    expect(() => unpackSummary([7, 'a', 'A', 9921, '0'])).toThrow(message);
    expect(() => unpackSummary([7, 'a', 'A', 291, '0'])).toThrow(message);
    expect(() => unpackSummary([7, 'a', 'A', 229, '0'])).toThrow(message);
    expect(() => unpackSummary([7, 'a', 'A', 221, 'z'])).toThrow(message);
  });

  it('the written file is small: under 70 bytes a problem', () => {
    const rows = renderIndexFile(PROBLEMS).split('\n').filter((line) => line.startsWith('  ['));
    expect(rows).toHaveLength(PROBLEMS.length);
    expect(rows.join('\n').length / PROBLEMS.length).toBeLessThan(70);
  });
});
