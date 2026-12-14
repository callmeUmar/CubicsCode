import { describe, expect, it } from 'vitest';
import type { KeyValueStorage } from '../storage/localStorageStore';
import { LEFT_HANDED, RIGHT_HANDED } from './pipeline';
import { ROLES_KEY, loadSwapped, rolesFor, saveSwapped } from './roles';

describe('"Swap hands"', () => {
  it('usually the left hand turns the cube and the right hand turns layers; swapped, the other way round', () => {
    expect(rolesFor(false)).toEqual({ rotator: 'Left', layer: 'Right' });
    expect(rolesFor(true)).toEqual({ rotator: 'Right', layer: 'Left' });
    // The same objects each time, so the page can tell when the roles change.
    expect(rolesFor(false)).toBe(RIGHT_HANDED);
    expect(rolesFor(true)).toBe(LEFT_HANDED);
  });

  it('is remembered in the browser, and anything else reads as not swapped', () => {
    const items = new Map<string, string>();
    const storage: KeyValueStorage = { getItem: (k) => items.get(k) ?? null, setItem: (k, v) => void items.set(k, v) };
    expect(loadSwapped(storage)).toBe(false);
    saveSwapped(true, storage);
    expect([...items.keys()]).toEqual([ROLES_KEY]);
    expect(loadSwapped(storage)).toBe(true);
    saveSwapped(false, storage);
    expect(loadSwapped(storage)).toBe(false);
    items.set(ROLES_KEY, 'something else');
    expect(loadSwapped(storage)).toBe(false);
    const broken: KeyValueStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(loadSwapped(broken)).toBe(false);
    expect(() => saveSwapped(true, broken)).not.toThrow();
    expect(loadSwapped(null)).toBe(false);
  });
});
