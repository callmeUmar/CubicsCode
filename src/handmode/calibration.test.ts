import { describe, expect, it } from 'vitest';
import type { KeyValueStorage } from '../storage/localStorageStore';
import {
  CALIBRATION_KEY,
  CALIBRATION_STEPS,
  calibratedGrip,
  calibratedTwist,
  calibrationProgress,
  calibrationResult,
  loadCalibration,
  saveCalibration,
  startCalibration,
  stepCalibration,
  type CalibrationInput,
  type CalibrationState,
} from './calibration';
import { GRIP, TWIST } from './config';

const FRAME = 1000 / 30;

/** Run the setup over frames given as functions of time (ms since the start). */
function run(input: (t: number) => Omit<CalibrationInput, 't'>, ms = 20000): CalibrationState {
  let state = startCalibration(0);
  for (let t = 0; t <= ms && state.step !== 'done'; t += FRAME) state = stepCalibration(state, { t, ...input(t) });
  return state;
}

/** A user who does as asked: open (curl 0.1), grip (0.8), then R and R' twists of `peak` degrees, each 0.6 s, starting 0.3 s into the step. */
function user(peak: number, open = 0.1, grip = 0.8) {
  let stepStart = { R: -1, "R'": -1 };
  return (state: () => CalibrationState) => (t: number): Omit<CalibrationInput, 't'> => {
    const s = state();
    const curl = s.step === 'open' ? open : grip;
    let twist: number | null = null;
    if (s.step === 'R' || s.step === "R'") {
      if (stepStart[s.step] < 0) stepStart = { ...stepStart, [s.step]: t };
      const p = (t - stepStart[s.step] - 300) / 600;
      const shape = p <= 0 || p >= 1 ? 0 : Math.sin(Math.PI * p);
      twist = (s.step === 'R' ? 1 : -1) * peak * shape;
    }
    return { curls: { Left: curl, Right: curl }, twist };
  };
}

function runUser(peak: number, open?: number, grip?: number): CalibrationState {
  let state = startCalibration(0);
  const as = user(peak, open, grip)(() => state);
  for (let t = 0; t <= 20000 && state.step !== 'done'; t += FRAME) state = stepCalibration(state, { t, ...as(t) });
  return state;
}

describe('calibration', () => {
  it('goes open, grip, R, R\', and ends in about 15 seconds at most', () => {
    const total = Object.values(CALIBRATION_STEPS).reduce((a, s) => a + s.ms, 0);
    expect(total).toBeLessThanOrEqual(15500);
    const steps: string[] = [];
    let state = startCalibration(0);
    const as = user(80)(() => state);
    for (let t = 0; state.step !== 'done'; t += FRAME) {
      if (steps[steps.length - 1] !== state.step) steps.push(state.step);
      state = stepCalibration(state, { t, ...as(t) });
    }
    expect(steps).toEqual(['open', 'grip', 'R', "R'"]);
    // A twist step ends as soon as the twist has come half way back: well before its 5 seconds.
    expect(state.since).toBeLessThan(2500 + 3000 + 2 * 1500);
  });

  it('sets the grip between the user\'s own open and gripping curl, and the twist at 70% of their smaller twist', () => {
    const { calibration, notes } = calibrationResult(runUser(80, 0.1, 0.8), new Date('2026-12-05T10:00:00Z'));
    expect(notes).toEqual([]);
    // Two decimals.
    expect(calibration.enterCurl).toBe(Math.round((0.1 + 0.6 * 0.7) * 100) / 100);
    expect(calibration.exitCurl).toBe(Math.round((0.1 + 0.35 * 0.7) * 100) / 100);
    expect(calibration.exitCurl).toBeLessThan(calibration.enterCurl);
    expect(calibration.measured.peakR).toBeGreaterThan(75);
    expect(calibration.twistDegrees).toBe(Math.round(0.7 * Math.min(calibration.measured.peakR, calibration.measured.peakRPrime)));
    expect(calibration.at).toBe('2026-12-05T10:00:00.000Z');
  });

  it('keeps the curls of the settled part of a step only, and the less fitting hand decides', () => {
    // Left a little more curled when open, right a little less when gripping: both must still work.
    let state = startCalibration(0);
    for (let t = 0; state.step !== 'done' && t < 20000; t += FRAME) {
      const curls = state.step === 'open' ? { Left: t < 500 ? 0.9 : 0.2, Right: 0.1 } : { Left: 0.85, Right: 0.7 };
      state = stepCalibration(state, { t, curls, twist: null });
    }
    const { calibration } = calibrationResult(state);
    // Open: 0.2 (the left, once settled; its first, curled moment is not kept); grip: 0.7 (the right).
    expect(calibration.measured.openCurl).toBe(0.2);
    expect(calibration.measured.gripCurl).toBe(0.7);
  });

  it('keeps the defaults, and says why, when the hands read too alike, are not seen, or do not twist', () => {
    const alike = calibrationResult(runUser(80, 0.3, 0.42));
    expect(alike.calibration.enterCurl).toBe(GRIP.enterCurl);
    expect(alike.notes[0]).toMatch(/too alike/);
    const unseen = calibrationResult(run(() => ({ curls: { Left: null, Right: 0.5 }, twist: null })));
    expect(unseen.calibration.exitCurl).toBe(GRIP.exitCurl);
    expect(unseen.notes[0]).toMatch(/not in view/);
    expect(unseen.calibration.twistDegrees).toBe(TWIST.twistDegrees);
    expect(unseen.notes[1]).toMatch(/not seen clearly/);
  });

  it('keeps the twist threshold within 40 to 75 degrees', () => {
    expect(calibrationResult(runUser(45)).calibration.twistDegrees).toBe(40);
    expect(calibrationResult(runUser(160)).calibration.twistDegrees).toBe(75);
  });

  it('reports its progress from 0 to 1', () => {
    const start = startCalibration(0);
    expect(calibrationProgress(start, 0)).toBe(0);
    expect(calibrationProgress(start, 1250)).toBeCloseTo(0.125, 9);
    expect(calibrationProgress(runUser(80), 99999)).toBe(1);
  });

  it('applies to the grip and the twist, and without a calibration the defaults stay', () => {
    const { calibration } = calibrationResult(runUser(80));
    expect(calibratedGrip(calibration)).toEqual({ ...GRIP, enterCurl: calibration.enterCurl, exitCurl: calibration.exitCurl });
    expect(calibratedTwist(calibration)).toEqual({ ...TWIST, twistDegrees: calibration.twistDegrees });
    expect(calibratedGrip(null)).toBe(GRIP);
    expect(calibratedTwist(null)).toBe(TWIST);
  });

  it('is kept in the browser, read back, and ignored when it makes no sense', () => {
    const items = new Map<string, string>();
    const storage: KeyValueStorage = { getItem: (k) => items.get(k) ?? null, setItem: (k, v) => void items.set(k, v) };
    const { calibration } = calibrationResult(runUser(80));
    saveCalibration(calibration, storage);
    expect([...items.keys()]).toEqual([CALIBRATION_KEY]);
    expect(loadCalibration(storage)).toEqual(calibration);
    saveCalibration(null, storage);
    expect(loadCalibration(storage)).toBeNull();
    for (const bad of ['not json', '{}', JSON.stringify({ ...calibration, exitCurl: 0.9, enterCurl: 0.5 }), JSON.stringify({ ...calibration, twistDegrees: 10 })]) {
      items.set(CALIBRATION_KEY, bad);
      expect(loadCalibration(storage)).toBeNull();
    }
    const broken: KeyValueStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
    };
    expect(loadCalibration(broken)).toBeNull();
    expect(() => saveCalibration(calibration, broken)).not.toThrow();
    expect(loadCalibration(null)).toBeNull();
  });

  it('the twist that counts is set from the smaller of the two twists, so both directions are reached', () => {
    let state = startCalibration(0);
    for (let t = 0; state.step !== 'done' && t < 20000; t += FRAME) {
      let twist: number | null = null;
      if (state.step === 'R' || state.step === "R'") {
        // A twist 0.3 s into the step, 0.6 s long: 100 degrees for R, only 70 for R'.
        const p = (t - state.since - 300) / 600;
        const shape = p <= 0 || p >= 1 ? 0 : Math.sin(Math.PI * p);
        twist = state.step === 'R' ? 100 * shape : -70 * shape;
      }
      state = stepCalibration(state, { t, curls: { Left: state.step === 'open' ? 0.1 : 0.8, Right: state.step === 'open' ? 0.1 : 0.8 }, twist });
    }
    const { calibration } = calibrationResult(state);
    expect(calibration.measured.peakR).toBeGreaterThan(95);
    expect(calibration.measured.peakRPrime).toBeLessThan(75);
    expect(calibration.twistDegrees).toBe(Math.round(0.7 * calibration.measured.peakRPrime));
  });

  it('a hand still curling at the start of the grip step is not counted: only the settled end of the step is', () => {
    let state = startCalibration(0);
    for (let t = 0; state.step !== 'done' && t < 20000; t += FRAME) {
      const inGrip = state.step === 'grip' ? t - state.since : -1;
      const curls = state.step === 'open' ? { Left: 0.1, Right: 0.1 } : { Left: inGrip >= 0 && inGrip < 1600 ? 0.3 : 0.85, Right: 0.9 };
      state = stepCalibration(state, { t, curls, twist: null });
    }
    expect(calibrationResult(state).calibration.measured.gripCurl).toBe(0.85);
  });
});
