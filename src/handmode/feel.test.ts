import { describe, expect, it } from 'vitest';
import type { KeyValueStorage } from '../storage/localStorageStore';
import { FEEL, SMOOTHING, VIEW } from './config';
import { DEFAULT_FEEL, FEEL_KEY, deadZoneFor, gainAt, loadFeel, positionOf, saveFeel, sensitivityAt, smoothingFor, viewSettingsFor, type Feel } from './feel';

const feel = (sensitivity: number, acceleration = false): Feel => ({ sensitivity, acceleration, snap: false });

describe('the sensitivity slider', () => {
  it('runs from 1x to 10x on a logarithmic scale', () => {
    expect(sensitivityAt(0)).toBe(1);
    expect(sensitivityAt(1)).toBeCloseTo(10, 12);
    expect(sensitivityAt(0.5)).toBeCloseTo(Math.sqrt(10), 12);
    // Equal steps of the slider multiply the sensitivity by the same amount.
    expect(sensitivityAt(0.3) / sensitivityAt(0.2)).toBeCloseTo(sensitivityAt(0.8) / sensitivityAt(0.7), 12);
    // Off the ends it stays at the ends.
    expect(sensitivityAt(-0.2)).toBe(1);
    expect(sensitivityAt(1.5)).toBeCloseTo(10, 12);
  });

  it('gives the low end fine control: 1x to 3x takes nearly half the slider', () => {
    expect(positionOf(3)).toBeCloseTo(Math.log10(3), 12);
    expect(positionOf(3)).toBeGreaterThan(0.47);
    expect(positionOf(2)).toBeCloseTo(0.301, 3);
  });

  it('puts each sensitivity back where it came from', () => {
    for (const p of [0, 0.001, 0.25, 0.5, 0.77, 1]) expect(positionOf(sensitivityAt(p))).toBeCloseTo(p, 12);
    // One step of a 1000-step slider moves off 1x (it must not round back to it).
    expect(sensitivityAt(0.001)).toBeGreaterThan(1);
    expect(positionOf(0.5)).toBe(0);
    expect(positionOf(20)).toBe(1);
  });
});

describe('the gain', () => {
  it('is 1 at 1x, however fast the hands turn, with or without acceleration', () => {
    for (const speed of [0, 10, 100, 1000]) {
      expect(gainAt(speed, feel(1))).toBe(1);
      expect(gainAt(speed, feel(1, true))).toBe(1);
    }
  });

  it('without acceleration: 1 for hands turning no faster than shake, the full sensitivity for any real turn', () => {
    const [from, to] = FEEL.steady;
    expect(gainAt(0, feel(5))).toBe(1);
    expect(gainAt(from, feel(5))).toBe(1);
    expect(gainAt((from + to) / 2, feel(5))).toBeCloseTo(3, 12);
    expect(gainAt(to, feel(5))).toBe(5);
    expect(gainAt(500, feel(5))).toBe(5);
  });

  it('with acceleration: slow turns stay 1:1 and only fast ones reach the sensitivity, never beyond', () => {
    const [from, to] = FEEL.accelerated;
    expect(gainAt(from - 5, feel(10, true))).toBe(1);
    expect(gainAt(from, feel(10, true))).toBe(1);
    expect(gainAt((from + to) / 2, feel(10, true))).toBeCloseTo(5.5, 12);
    expect(gainAt(to, feel(10, true))).toBe(10);
    expect(gainAt(5000, feel(10, true))).toBe(10);
    // Rising with speed all the way.
    const speeds = [0, 40, 80, 120, 160, 200, 240];
    const gains = speeds.map((s) => gainAt(s, feel(10, true)));
    for (let i = 1; i < gains.length; i++) expect(gains[i]).toBeGreaterThanOrEqual(gains[i - 1]);
  });

  it('keeps an out-of-range sensitivity within 1x to 10x', () => {
    expect(gainAt(500, feel(40))).toBe(10);
    expect(gainAt(500, feel(0.2))).toBe(1);
  });
});

describe('the dead zone and the smoothing grow with sensitivity', () => {
  it('the dead zone: as before at 1x, times sensitivity^deadZoneGrowth above', () => {
    expect(deadZoneFor(feel(1))).toBe(VIEW.deadZoneDegrees);
    expect(deadZoneFor(feel(10))).toBeCloseTo(VIEW.deadZoneDegrees * 10 ** FEEL.deadZoneGrowth, 12);
    expect(deadZoneFor(feel(4))).toBeGreaterThan(deadZoneFor(feel(2)));
    expect(deadZoneFor(feel(4), { ...FEEL, deadZoneGrowth: 0.5 })).toBeCloseTo(2 * VIEW.deadZoneDegrees, 12);
    expect(viewSettingsFor(feel(4)).deadZoneDegrees).toBe(deadZoneFor(feel(4)));
  });

  it('the smoothing: as before at 1x; harder above, on the world landmarks only', () => {
    expect(smoothingFor(feel(1))).toEqual(SMOOTHING);
    const at4 = smoothingFor(feel(4), { ...FEEL, smoothingGrowth: 0.5 });
    expect(at4.world.minCutoff).toBeCloseTo(SMOOTHING.world.minCutoff / 2, 12);
    expect(at4.world.beta).toBeCloseTo(SMOOTHING.world.beta / 2, 12);
    expect(at4.world.dCutoff).toBe(SMOOTHING.world.dCutoff);
    expect(at4.image).toEqual(SMOOTHING.image);
    expect(smoothingFor(feel(10)).world.minCutoff).toBeLessThan(smoothingFor(feel(2)).world.minCutoff);
  });

  it('the view settings carry the feel: gain, dead zone and snap', () => {
    const settings = viewSettingsFor({ sensitivity: 5, acceleration: true, snap: true });
    expect(settings.gain(1000)).toBe(5);
    expect(settings.gain(0)).toBe(1);
    expect(settings.snap).toBe(true);
    expect(settings.snapMs).toBe(VIEW.snapMs);
    expect(settings.maxStepDegrees).toBe(VIEW.maxStepDegrees);
    expect(viewSettingsFor(DEFAULT_FEEL).snap).toBe(false);
  });
});

describe('remembering the feel', () => {
  class FakeStorage implements KeyValueStorage {
    readonly items = new Map<string, string>();
    getItem(key: string) {
      return this.items.get(key) ?? null;
    }
    setItem(key: string, value: string) {
      this.items.set(key, value);
    }
  }
  const broken: KeyValueStorage = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('full');
    },
  };

  it('keeps it under its own key and reads it back', () => {
    const storage = new FakeStorage();
    const kept: Feel = { sensitivity: 2.5, acceleration: true, snap: true };
    saveFeel(kept, storage);
    expect([...storage.items.keys()]).toEqual([FEEL_KEY]);
    expect(loadFeel(storage)).toEqual(kept);
  });

  it('gives the default where there is nothing, no storage, or storage that throws', () => {
    expect(loadFeel(new FakeStorage())).toEqual(DEFAULT_FEEL);
    expect(loadFeel(null)).toEqual(DEFAULT_FEEL);
    expect(loadFeel(broken)).toEqual(DEFAULT_FEEL);
    expect(() => saveFeel(DEFAULT_FEEL, broken)).not.toThrow();
    expect(() => saveFeel(DEFAULT_FEEL, null)).not.toThrow();
  });

  it('ignores what makes no sense, and keeps a sensitivity within 1x to 10x', () => {
    const storage = new FakeStorage();
    for (const raw of ['not json', '42', 'null', '[1,2]']) {
      storage.setItem(FEEL_KEY, raw);
      expect(loadFeel(storage)).toEqual(DEFAULT_FEEL);
    }
    storage.setItem(FEEL_KEY, JSON.stringify({ sensitivity: 'fast', acceleration: 'yes', snap: true }));
    expect(loadFeel(storage)).toEqual({ ...DEFAULT_FEEL, snap: true });
    storage.setItem(FEEL_KEY, JSON.stringify({ sensitivity: 50, acceleration: false, snap: false }));
    expect(loadFeel(storage).sensitivity).toBe(10);
    storage.setItem(FEEL_KEY, JSON.stringify({ sensitivity: 0.1 }));
    expect(loadFeel(storage)).toEqual({ ...DEFAULT_FEEL, sensitivity: 1 });
  });
});
