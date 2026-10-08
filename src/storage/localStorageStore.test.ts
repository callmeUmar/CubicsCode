import { describe, expect, it } from 'vitest';
import { MAX_STORED_ATTEMPTS, type NewAlgorithm, type NewAttempt } from '.';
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

const attempt = (overrides: Partial<NewAttempt> = {}): NewAttempt => ({
  problemId: 'one-twist-away',
  puzzle: '3x3',
  startedAt: '2026-10-08T10:00:00.000Z',
  moves: [{ move: "R'", t: 0 }],
  solved: true,
  moveCount: 1,
  timeMs: 0,
  solutionViewed: false,
  ...overrides,
});

const algorithm = (overrides: Partial<NewAlgorithm> = {}): NewAlgorithm => ({
  problemId: 'undo-the-trigger',
  rawMoves: "U R U' R'",
  simplifiedMoves: "U R U' R'",
  moveCount: 4,
  timeMs: 3200,
  ...overrides,
});

describe('LocalStorageStore', () => {
  it('progress: keeps the best moves and time and the first solve date', async () => {
    const dates = [new Date('2026-10-08T10:00:00Z'), new Date('2026-10-09T10:00:00Z')];
    const store = new LocalStorageStore(new FakeStorage(), () => dates.shift()!);
    await store.recordSolve('white-cross', { moves: 9, timeMs: 5000 });
    const second = await store.recordSolve('white-cross', { moves: 6, timeMs: 8000 });
    expect(second).toEqual({ solved: true, bestMoves: 6, bestTimeMs: 5000, firstSolvedAt: '2026-10-08T10:00:00.000Z' });
    expect(await store.getAll()).toEqual({ 'white-cross': second });
  });

  it('a saved algorithm survives a reload', async () => {
    const storage = new FakeStorage();
    const saved = await new LocalStorageStore(storage, () => new Date('2026-10-08T12:00:00Z')).saveAlgorithm(algorithm());
    expect(saved).toMatchObject({ ...algorithm(), savedAt: '2026-10-08T12:00:00.000Z' });
    expect(saved.id).toBeTruthy();

    // A new store over the same storage is what a page reload gives.
    const afterReload = new LocalStorageStore(storage);
    expect(await afterReload.getAlgorithms('undo-the-trigger')).toEqual([saved]);
    expect(await afterReload.getAlgorithms('white-cross')).toEqual([]);
  });

  it('algorithms: listed per problem, oldest first, and can be deleted', async () => {
    const store = new LocalStorageStore(new FakeStorage());
    const first = await store.saveAlgorithm(algorithm({ moveCount: 6 }));
    const second = await store.saveAlgorithm(algorithm({ moveCount: 4 }));
    await store.saveAlgorithm(algorithm({ problemId: 'white-cross' }));
    expect(first.id).not.toBe(second.id);
    expect(await store.getAlgorithms('undo-the-trigger')).toEqual([first, second]);
    await store.deleteAlgorithm(first.id);
    expect(await store.getAlgorithms('undo-the-trigger')).toEqual([second]);
    expect(await store.getAlgorithms('white-cross')).toHaveLength(1);
  });

  it('attempts: stored in submission shape, with room for a cube or stage index per move', async () => {
    const storage = new FakeStorage();
    const store = new LocalStorageStore(storage);
    const saved = await store.saveAttempt(
      attempt({ moves: [{ move: 'R', t: 0 }, { move: "R'", t: 400, cube: 1, stage: 2 }], solved: false, timeMs: 400 }),
    );
    expect(saved).toMatchObject({
      problemId: 'one-twist-away',
      puzzle: '3x3',
      solved: false,
      moveCount: 1,
      timeMs: 400,
      solutionViewed: false,
      moves: [{ move: 'R', t: 0 }, { move: "R'", t: 400, cube: 1, stage: 2 }],
    });
    await store.saveAttempt(attempt({ problemId: 'white-cross' }));
    const afterReload = new LocalStorageStore(storage);
    expect(await afterReload.getAttempts()).toHaveLength(2);
    expect(await afterReload.getAttempts('one-twist-away')).toEqual([saved]);
  });

  it(`attempts: only the most recent ${MAX_STORED_ATTEMPTS} are kept`, async () => {
    const store = new LocalStorageStore(new FakeStorage());
    for (let i = 0; i < MAX_STORED_ATTEMPTS + 5; i++) await store.saveAttempt(attempt({ timeMs: i }));
    const all = await store.getAttempts();
    expect(all).toHaveLength(MAX_STORED_ATTEMPTS);
    expect(all[0].timeMs).toBe(5);
    expect(all[all.length - 1].timeMs).toBe(MAX_STORED_ATTEMPTS + 4);
  });

  it('remembers per problem that the reference solution was shown, across reloads', async () => {
    const storage = new FakeStorage();
    const store = new LocalStorageStore(storage);
    expect(await store.wasSolutionViewed('the-sune')).toBe(false);
    await store.markSolutionViewed('the-sune');
    await store.markSolutionViewed('the-sune');
    expect(await new LocalStorageStore(storage).wasSolutionViewed('the-sune')).toBe(true);
    expect(await new LocalStorageStore(storage).wasSolutionViewed('the-t-perm')).toBe(false);
  });

  it('sees what another tab wrote to the same storage', async () => {
    const storage = new FakeStorage();
    const tabA = new LocalStorageStore(storage);
    const tabB = new LocalStorageStore(storage);
    await tabA.saveAlgorithm(algorithm());
    await tabB.saveAlgorithm(algorithm());
    expect(await tabA.getAlgorithms('undo-the-trigger')).toHaveLength(2);
  });

  it('works in memory when there is no storage at all', async () => {
    const store = new LocalStorageStore(null);
    await store.recordSolve('white-cross', { moves: 5, timeMs: 100 });
    await store.saveAlgorithm(algorithm());
    expect((await store.getAll())['white-cross'].bestMoves).toBe(5);
    expect(await store.getAlgorithms('undo-the-trigger')).toHaveLength(1);
  });

  it('keeps working for the visit when storage refuses writes', async () => {
    const storage = new FakeStorage();
    const store = new LocalStorageStore(storage);
    storage.failWrites = true;
    await store.saveAlgorithm(algorithm());
    await store.saveAlgorithm(algorithm());
    expect(await store.getAlgorithms('undo-the-trigger')).toHaveLength(2);
    expect(storage.items.size).toBe(0);
  });

  it('ignores unreadable or wrongly shaped stored data', async () => {
    const storage = new FakeStorage();
    storage.items.set('cubecode.progress.v1', '{not json');
    storage.items.set('cubecode.algorithms.v1', '{"an":"object"}');
    storage.items.set('cubecode.attempts.v1', '"text"');
    const store = new LocalStorageStore(storage);
    expect(await store.getAll()).toEqual({});
    expect(await store.getAlgorithms('undo-the-trigger')).toEqual([]);
    expect(await store.getAttempts()).toEqual([]);
    // And it can still save over it.
    await store.saveAlgorithm(algorithm());
    expect(await store.getAlgorithms('undo-the-trigger')).toHaveLength(1);
  });

  it('this file is the only one in src that touches localStorage', async () => {
    const { readdirSync, readFileSync, statSync } = await import('node:fs');
    const { join } = await import('node:path');
    const root = join(__dirname, '..');
    const users: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) {
          // Mentions in comments do not count; look for real use.
          const code = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
          if (/\blocalStorage\b/.test(code)) users.push(path.slice(root.length + 1));
        }
      }
    };
    walk(root);
    expect(users).toEqual(['storage/localStorageStore.ts']);
  });
});
