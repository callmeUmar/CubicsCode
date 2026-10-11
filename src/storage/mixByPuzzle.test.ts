/**
 * MIX stats per puzzle (Stage 3, Step 1.7): every puzzle has its own stats,
 * and the 3x3's are kept exactly where and how they were before.
 */
import { describe, expect, it } from 'vitest';
import type { NewMixAttempt } from '.';
import { LocalStorageStore, type KeyValueStorage } from './localStorageStore';

class FakeStorage implements KeyValueStorage {
  readonly items = new Map<string, string>();
  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.items.set(key, value);
  }
}

const attempt = (overrides: Partial<NewMixAttempt> = {}): NewMixAttempt => ({ level: 'Easy', solved: true, moves: 3, timeMs: 4000, optimum: 3, ...overrides });
const at = (iso: string) => new Date(iso);
const OLD_KEY = 'cubecode.mix.v1';
const NEW_KEY = 'cubecode.mix.puzzles.v1';

describe('LocalStorageStore: MIX stats per puzzle', () => {
  it('keeps each puzzle apart, and each difficulty apart inside it', async () => {
    const store = new LocalStorageStore(new FakeStorage(), () => at('2026-10-11T10:00:00Z'));
    await store.recordMix(attempt({ puzzle: '2x2', moves: 2 }));
    await store.recordMix(attempt({ puzzle: '2x2', level: 'Hard', moves: 9, optimum: 8 }));
    await store.recordMix(attempt({ puzzle: '4x4', moves: 4 }));
    const again = await store.recordMix(attempt({ puzzle: '2x2', moves: 3 }));

    expect([again.solves, again.bestMoves]).toEqual([2, 2]);
    expect(Object.keys(await store.getMixStats('2x2')).sort()).toEqual(['Easy', 'Hard']);
    expect((await store.getMixStats('4x4')).Easy).toMatchObject({ solves: 1, bestMoves: 4 });
    expect(await store.getMixStats('7x7')).toEqual({});
    // Nothing of this is the 3x3's.
    expect(await store.getMixStats()).toEqual({});
    expect(await store.getMixStats('3x3')).toEqual({});
  });

  it('an attempt that names no puzzle, or names the 3x3, is the 3x3\'s', async () => {
    const store = new LocalStorageStore(new FakeStorage());
    await store.recordMix(attempt({ moves: 5 }));
    const second = await store.recordMix(attempt({ puzzle: '3x3', moves: 4 }));
    expect([second.solves, second.bestMoves]).toEqual([2, 4]);
    expect((await store.getMixStats()).Easy.solves).toBe(2);
    expect(await store.getMixStats('2x2')).toEqual({});
  });

  it('the 3x3 is stored where it always was, byte for byte, whatever the other puzzles do', async () => {
    const before = new FakeStorage();
    const clock = () => at('2026-10-11T10:00:00Z');
    await new LocalStorageStore(before, clock).recordMix(attempt({ level: 'Hard', moves: 80, optimum: null }));
    const untouched = before.items.get(OLD_KEY);

    const storage = new FakeStorage();
    const store = new LocalStorageStore(storage, clock);
    await store.recordMix(attempt({ puzzle: '5x5', level: 'Hard', moves: 300, optimum: null }));
    expect([...storage.items.keys()]).toEqual([NEW_KEY]);
    await store.recordMix(attempt({ level: 'Hard', moves: 80, optimum: null }));
    await store.recordMix(attempt({ puzzle: '6x6', moves: 2 }));
    // What the 3x3 stored is what it stores with no other puzzle about: no puzzle field, same key.
    expect(storage.items.get(OLD_KEY)).toBe(untouched);
    expect(untouched).not.toContain('puzzle');
    expect(Object.keys(JSON.parse(storage.items.get(NEW_KEY)!) as object).sort()).toEqual(['5x5', '6x6']);
  });

  it('survives a reload', async () => {
    const storage = new FakeStorage();
    await new LocalStorageStore(storage).recordMix(attempt({ puzzle: '7x7', level: 'Medium', moves: 4 }));
    const stats = await new LocalStorageStore(storage).getMixStats('7x7');
    expect(stats.Medium).toMatchObject({ solves: 1, bestMoves: 4 });
    expect(stats.Medium.recent[0]).toMatchObject({ puzzle: '7x7', level: 'Medium' });
  });

  it('unreadable data counts as none, and is not passed on', async () => {
    const broken = new FakeStorage();
    broken.items.set(NEW_KEY, '{"2x2": [1, 2], "4x4": {"Easy": {"solves": 1, "bestMoves": 3, "bestTimeMs": 10, "recent": []}}, "__proto__": 5}');
    const store = new LocalStorageStore(broken);
    expect(await store.getMixStats('2x2')).toEqual({});
    expect((await store.getMixStats('4x4')).Easy.solves).toBe(1);
    // A puzzle id that is also the name of something every object has is still just "no stats".
    expect(await store.getMixStats('toString')).toEqual({});
    expect(await store.getMixStats('constructor')).toEqual({});

    const garbage = new FakeStorage();
    garbage.items.set(NEW_KEY, '[1, 2');
    expect(await new LocalStorageStore(garbage).getMixStats('2x2')).toEqual({});
    expect(await new LocalStorageStore(null).recordMix(attempt({ puzzle: '2x2' }))).toMatchObject({ solves: 1 });
  });
});
