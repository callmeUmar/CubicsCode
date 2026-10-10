import { describe, expect, it } from 'vitest';
import { EMPTY_MIX_STATS, MAX_RECENT_MIX, mergeMix, type NewMixAttempt } from '.';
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

const attempt = (overrides: Partial<NewMixAttempt> = {}): NewMixAttempt => ({
  level: 'Easy',
  solved: true,
  moves: 3,
  timeMs: 4000,
  optimum: 3,
  ...overrides,
});
const at = (iso: string) => new Date(iso);

describe('mergeMix', () => {
  it('a first solve sets the bests', () => {
    expect(mergeMix(undefined, attempt(), at('2026-10-09T10:00:00Z'))).toEqual({
      solves: 1,
      bestMoves: 3,
      bestTimeMs: 4000,
      recent: [{ ...attempt(), at: '2026-10-09T10:00:00.000Z' }],
    });
  });

  it('later solves keep the best of each, counted separately', () => {
    let stats = mergeMix(undefined, attempt({ moves: 5, timeMs: 3000 }), at('2026-10-09T10:00:00Z'));
    stats = mergeMix(stats, attempt({ moves: 3, timeMs: 9000 }), at('2026-10-09T10:01:00Z'));
    expect([stats.solves, stats.bestMoves, stats.bestTimeMs]).toEqual([2, 3, 3000]);
    expect(stats.recent.map((a) => a.moves)).toEqual([5, 3]);
  });

  it('an unfinished attempt is listed but counts for nothing', () => {
    const first = mergeMix(undefined, attempt({ solved: false, moves: 1, timeMs: 500 }), at('2026-10-09T10:00:00Z'));
    expect([first.solves, first.bestMoves, first.bestTimeMs, first.recent.length]).toEqual([0, null, null, 1]);
    const solved = mergeMix(first, attempt(), at('2026-10-09T10:01:00Z'));
    const after = mergeMix(solved, attempt({ solved: false, moves: 1, timeMs: 100 }), at('2026-10-09T10:02:00Z'));
    expect([after.solves, after.bestMoves, after.bestTimeMs]).toEqual([1, 3, 4000]);
    expect(after.recent.map((a) => a.solved)).toEqual([false, true, false]);
  });

  it('keeps only the latest attempts, newest last', () => {
    let stats = EMPTY_MIX_STATS;
    for (let i = 1; i <= MAX_RECENT_MIX + 4; i++) stats = mergeMix(stats, attempt({ moves: i }), at('2026-10-09T10:00:00Z'));
    expect(stats.recent).toHaveLength(MAX_RECENT_MIX);
    expect(stats.recent[0].moves).toBe(5);
    expect(stats.recent[MAX_RECENT_MIX - 1].moves).toBe(MAX_RECENT_MIX + 4);
    expect(stats.solves).toBe(MAX_RECENT_MIX + 4);
    expect(stats.bestMoves).toBe(1);
  });
});

describe('LocalStorageStore: MIX', () => {
  it('keeps stats per difficulty', async () => {
    const store = new LocalStorageStore(new FakeStorage(), () => at('2026-10-09T10:00:00Z'));
    await store.recordMix(attempt({ level: 'Easy', moves: 2, optimum: 2 }));
    await store.recordMix(attempt({ level: 'Hard', moves: 80, timeMs: 240_000, optimum: null }));
    const second = await store.recordMix(attempt({ level: 'Easy', moves: 3 }));
    expect([second.solves, second.bestMoves]).toEqual([2, 2]);
    const all = await store.getMixStats();
    expect(Object.keys(all).sort()).toEqual(['Easy', 'Hard']);
    expect(all.Hard).toMatchObject({ solves: 1, bestMoves: 80, bestTimeMs: 240_000 });
    expect(all.Hard.recent[0]).toMatchObject({ optimum: null, at: '2026-10-09T10:00:00.000Z' });
  });

  it('a MIX solve leaves problem progress, attempts and answers unchanged', async () => {
    const storage = new FakeStorage();
    const store = new LocalStorageStore(storage);
    await store.recordSolve('white-cross', { moves: 6, timeMs: 5000 });
    await store.recordAnswer({ problemId: 'repeat-two-turns', puzzle: '3x3', kind: 'cycle', answer: '105', correct: true });
    const before = {
      progress: await store.getAll(),
      answers: await store.getAnswerProgress(),
      attempts: await store.getAttempts(),
      raw: new Map(storage.items),
    };

    await store.recordMix(attempt({ level: 'Medium', moves: 5, optimum: 5 }));
    await store.recordMix(attempt({ level: 'Hard', moves: 90, optimum: null }));
    await store.recordMix(attempt({ level: 'Easy', solved: false }));

    expect(await store.getAll()).toEqual(before.progress);
    expect(await store.getAnswerProgress()).toEqual(before.answers);
    expect(await store.getAttempts()).toEqual(before.attempts);
    // Byte for byte: every key that was there is as it was, and one key was added.
    for (const [key, value] of before.raw) expect(storage.items.get(key), key).toBe(value);
    expect([...storage.items.keys()].filter((key) => !before.raw.has(key))).toEqual(['cubecode.mix.v1']);
    // And the other way round: solving a problem does not show up in the MIX stats.
    const mixBefore = await store.getMixStats();
    await store.recordSolve('first-layer', { moves: 9, timeMs: 9000 });
    expect(await store.getMixStats()).toEqual(mixBefore);
  });

  it('survives a reload, and carries on in memory when storage is full or unreadable', async () => {
    const storage = new FakeStorage();
    await new LocalStorageStore(storage).recordMix(attempt());
    expect((await new LocalStorageStore(storage).getMixStats()).Easy.solves).toBe(1);

    const full = new FakeStorage();
    full.failWrites = true;
    const store = new LocalStorageStore(full);
    await store.recordMix(attempt());
    expect((await store.recordMix(attempt())).solves).toBe(2);

    const broken = new FakeStorage();
    broken.items.set('cubecode.mix.v1', '[1, 2');
    expect(await new LocalStorageStore(broken).getMixStats()).toEqual({});
    expect(await new LocalStorageStore(null).recordMix(attempt())).toMatchObject({ solves: 1 });
  });
});
