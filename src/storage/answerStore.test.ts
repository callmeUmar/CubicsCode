import { describe, expect, it } from 'vitest';
import { MAX_STORED_ANSWERS, mergeAnswer, type NewAnswer } from '.';
import { LocalStorageStore, type KeyValueStorage } from './localStorageStore';

/** A stand-in for the browser's localStorage. */
class FakeStorage implements KeyValueStorage {
  readonly items = new Map<string, string>();
  failWrites = false;
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error('QuotaExceededError');
    this.items.set(key, value);
  }
}

const answer = (overrides: Partial<NewAnswer> = {}): NewAnswer => ({
  problemId: 'a-cycle-problem',
  puzzle: '3x3',
  kind: 'cycle',
  answer: '4',
  correct: false,
  ...overrides,
});

const at = (iso: string) => new Date(iso);

describe('mergeAnswer', () => {
  it('counts wrong answers until the first right one', () => {
    const one = mergeAnswer(undefined, false, at('2026-10-09T10:00:00Z'));
    expect(one).toEqual({ solved: false, wrongAnswers: 1, firstSolvedAt: null });
    const two = mergeAnswer(one, false, at('2026-10-09T10:01:00Z'));
    expect(two).toEqual({ solved: false, wrongAnswers: 2, firstSolvedAt: null });
    const right = mergeAnswer(two, true, at('2026-10-09T10:02:00Z'));
    expect(right).toEqual({ solved: true, wrongAnswers: 2, firstSolvedAt: '2026-10-09T10:02:00.000Z' });
  });

  it('a right answer first time has no wrong answers', () => {
    expect(mergeAnswer(undefined, true, at('2026-10-09T10:00:00Z'))).toEqual({
      solved: true,
      wrongAnswers: 0,
      firstSolvedAt: '2026-10-09T10:00:00.000Z',
    });
  });

  it('once solved, later answers change nothing', () => {
    const solved = mergeAnswer(undefined, true, at('2026-10-09T10:00:00Z'));
    expect(mergeAnswer(solved, false, at('2026-10-10T10:00:00Z'))).toBe(solved);
    expect(mergeAnswer(solved, true, at('2026-10-10T10:00:00Z'))).toBe(solved);
  });
});

describe('LocalStorageStore: answers', () => {
  it('stores each answer with an id and the time, and keeps progress per problem', async () => {
    const dates = ['2026-10-09T10:00:00Z', '2026-10-09T10:00:00Z', '2026-10-09T10:05:00Z', '2026-10-09T10:05:00Z'].map(at);
    const store = new LocalStorageStore(new FakeStorage(), () => dates.shift()!);
    expect(await store.recordAnswer(answer({ answer: '4' }))).toEqual({ solved: false, wrongAnswers: 1, firstSolvedAt: null });
    expect(await store.recordAnswer(answer({ answer: '6', correct: true }))).toEqual({
      solved: true,
      wrongAnswers: 1,
      firstSolvedAt: '2026-10-09T10:05:00.000Z',
    });
    const stored = await store.getAnswers();
    expect(stored.map(({ answer, correct, answeredAt }) => [answer, correct, answeredAt])).toEqual([
      ['4', false, '2026-10-09T10:00:00.000Z'],
      ['6', true, '2026-10-09T10:05:00.000Z'],
    ]);
    expect(new Set(stored.map((a) => a.id)).size).toBe(2);
    expect(stored[0]).toMatchObject({ problemId: 'a-cycle-problem', puzzle: '3x3', kind: 'cycle' });
    expect(await store.getAnswerProgress()).toEqual({
      'a-cycle-problem': { solved: true, wrongAnswers: 1, firstSolvedAt: '2026-10-09T10:05:00.000Z' },
    });
  });

  it('keeps problems apart, and answers can be read for one problem', async () => {
    const store = new LocalStorageStore(new FakeStorage());
    await store.recordAnswer(answer({ problemId: 'one', correct: true }));
    await store.recordAnswer(answer({ problemId: 'two' }));
    await store.recordAnswer(answer({ problemId: 'two' }));
    const progress = await store.getAnswerProgress();
    expect(progress.one).toMatchObject({ solved: true, wrongAnswers: 0 });
    expect(progress.two).toEqual({ solved: false, wrongAnswers: 2, firstSolvedAt: null });
    expect(await store.getAnswers('two')).toHaveLength(2);
    expect(await store.getAnswers('three')).toEqual([]);
  });

  it('survives a reload, and does not touch the progress of played problems', async () => {
    const storage = new FakeStorage();
    const first = new LocalStorageStore(storage);
    await first.recordSolve('white-cross', { moves: 6, timeMs: 5000 });
    await first.recordAnswer(answer({ correct: true }));

    const second = new LocalStorageStore(storage);
    expect((await second.getAnswerProgress())['a-cycle-problem'].solved).toBe(true);
    expect(await second.getAnswers()).toHaveLength(1);
    expect(Object.keys(await second.getAll())).toEqual(['white-cross']);
    expect([...storage.items.keys()].sort()).toEqual([
      'cubecode.answerProgress.v1',
      'cubecode.answers.v1',
      'cubecode.progress.v1',
    ]);
  });

  it('keeps only the newest answers, without losing progress', async () => {
    const store = new LocalStorageStore(new FakeStorage());
    for (let i = 0; i < MAX_STORED_ANSWERS + 5; i++) await store.recordAnswer(answer({ answer: String(i) }));
    const stored = await store.getAnswers();
    expect(stored).toHaveLength(MAX_STORED_ANSWERS);
    expect(stored[0].answer).toBe('5');
    expect((await store.getAnswerProgress())['a-cycle-problem'].wrongAnswers).toBe(MAX_STORED_ANSWERS + 5);
  });

  it('carries on in memory when storage is full, missing or unreadable', async () => {
    const storage = new FakeStorage();
    storage.failWrites = true;
    const full = new LocalStorageStore(storage);
    await full.recordAnswer(answer());
    expect((await full.recordAnswer(answer({ correct: true }))).wrongAnswers).toBe(1);
    expect(await full.getAnswers()).toHaveLength(2);

    const none = new LocalStorageStore(null);
    expect(await none.recordAnswer(answer({ correct: true }))).toMatchObject({ solved: true, wrongAnswers: 0 });

    const broken = new FakeStorage();
    broken.items.set('cubecode.answers.v1', '{not json');
    broken.items.set('cubecode.answerProgress.v1', '[1, 2]');
    const store = new LocalStorageStore(broken);
    expect(await store.getAnswers()).toEqual([]);
    expect(await store.getAnswerProgress()).toEqual({});
    expect(await store.recordAnswer(answer())).toEqual({ solved: false, wrongAnswers: 1, firstSolvedAt: null });
  });
});
