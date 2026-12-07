import { describe, expect, it } from 'vitest';
import type { KeyValueStorage } from '../storage/localStorageStore';
import {
  CALIBRATION_KEY,
  CALIBRATION_STEPS,
  calibratedGrip,
  calibratedLayerGrip,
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
import { GRIP, LAYER_GRIP, TWIST } from './config';

const FRAME = 1000 / 30;

/** Run the setup over frames given as functions of the state and the time (ms since the start). */
function run(input: (state: CalibrationState, t: number) => Omit<CalibrationInput, 't'>, ms = 20000): CalibrationState {
  let state = startCalibration(0);
  for (let t = 0; t <= ms && state.step !== 'done'; t += FRAME) state = stepCalibration(state, { t, ...input(state, t) });
  return state;
}

interface User {
  /** How far each roll goes (degrees). */
  readonly peak: number;
  /** The rotating hand's curl open and gripping; the layer hand's open and on the cube. */
  readonly open?: number;
  readonly grip?: number;
  readonly layerOpen?: number;
  readonly layerOn?: number;
  /** How far the user's rolls turn off their axis at their peak (degrees). */
  readonly swing?: number;
}

/** A user who does as asked: open, grip, then an R and an R' roll of `peak` degrees, each 0.6 s, starting 0.3 s into its step. */
const user =
  ({ peak, open = 0.1, grip = 0.8, layerOpen = 0.05, layerOn = 0.7, swing = 10 }: User) =>
  (state: CalibrationState, t: number): Omit<CalibrationInput, 't'> => {
    const opening = state.step === 'open';
    let twist: number | null = null;
    let swung: number | null = null;
    if (state.step === 'R' || state.step === "R'") {
      const p = (t - state.since - 300) / 600;
      const shape = p <= 0 || p >= 1 ? 0 : Math.sin(Math.PI * p);
      twist = (state.step === 'R' ? 1 : -1) * peak * shape;
      swung = swing * shape;
    }
    return { rotatorCurl: opening ? open : grip, layerCurl: opening ? layerOpen : layerOn, twist, swing: swung };
  };

const result = (u: User) => calibrationResult(run(user(u)), new Date('2026-12-05T10:00:00Z'));
const twoDecimals = (n: number) => Math.round(n * 100) / 100;

describe('calibration (hand roles)', () => {
  it('goes open, grip, R, R\', and ends in about 15 seconds at most', () => {
    const total = Object.values(CALIBRATION_STEPS).reduce((a, s) => a + s.ms, 0);
    expect(total).toBeLessThanOrEqual(15500);
    const steps: string[] = [];
    const state = run((s, t) => {
      if (steps[steps.length - 1] !== s.step) steps.push(s.step);
      return user({ peak: 80 })(s, t);
    });
    expect(steps).toEqual(['open', 'grip', 'R', "R'"]);
    // A roll step ends as soon as the roll has come half way back: well before its 5 seconds.
    expect(state.since).toBeLessThan(2500 + 3000 + 2 * 1500);
  });

  it('sets each hand\'s limits between its own open and gripping curl, and the roll at 70% of the smaller roll', () => {
    const { calibration, notes } = result({ peak: 80, open: 0.1, grip: 0.8, layerOpen: 0.05, layerOn: 0.7 });
    expect(notes).toEqual([]);
    expect(calibration.enterCurl).toBe(twoDecimals(0.1 + 0.6 * 0.7));
    expect(calibration.exitCurl).toBe(twoDecimals(0.1 + 0.35 * 0.7));
    expect(calibration.layerEnterCurl).toBe(twoDecimals(0.05 + 0.6 * 0.65));
    expect(calibration.layerExitCurl).toBe(twoDecimals(0.05 + 0.35 * 0.65));
    expect(calibration.measured).toMatchObject({ openCurl: 0.1, gripCurl: 0.8, layerOpenCurl: 0.05, layerOnCurl: 0.7 });
    expect(calibration.measured.peakR).toBeGreaterThan(75);
    expect(calibration.twistDegrees).toBe(Math.round(0.7 * Math.min(calibration.measured.peakR, calibration.measured.peakRPrime)));
    expect(calibration.at).toBe('2026-12-05T10:00:00.000Z');
  });

  it('allows a roll half as much again off its axis as the user\'s own, within 35 to 70 degrees', () => {
    const tidy = result({ peak: 80, swing: 10 }).calibration;
    expect(tidy.measured.maxSwing).toBe(10);
    expect(tidy.swingMaxDegrees).toBe(35);
    const untidy = result({ peak: 80, swing: 30 }).calibration;
    expect(untidy.swingMaxDegrees).toBe(45);
    expect(result({ peak: 80, swing: 60 }).calibration.swingMaxDegrees).toBe(70);
  });

  it('counts the turn off the axis only around the roll\'s peak, not as the hand comes back', () => {
    // A tidy roll, then a big wobble on the way back (below 80% of the peak): not the user's way of rolling.
    const state = run((s, t) => {
      const base = user({ peak: 80, swing: 10 })(s, t);
      const coming = (s.step === 'R' || s.step === "R'") && t - s.since > 300 + 450;
      return coming ? { ...base, swing: 60 } : base;
    });
    expect(calibrationResult(state).calibration.measured.maxSwing).toBe(10);
  });

  it('keeps only the curls of the settled part of the open and grip steps, each hand its own', () => {
    const state = run((s, t) => {
      const into = t - s.since;
      if (s.step === 'open') return { rotatorCurl: into < 500 ? 0.9 : 0.2, layerCurl: 0.1, twist: null };
      // Still curling at the start of the grip step: not counted.
      return { rotatorCurl: into < 1600 ? 0.3 : 0.85, layerCurl: into < 1000 ? 0.2 : 0.75, twist: null };
    });
    const { measured } = calibrationResult(state).calibration;
    expect(measured).toMatchObject({ openCurl: 0.2, gripCurl: 0.85, layerOpenCurl: 0.1, layerOnCurl: 0.75 });
  });

  it('keeps a hand\'s defaults, and says why, when it reads too alike open and on the cube, or is not seen', () => {
    const alike = result({ peak: 80, layerOpen: 0.3, layerOn: 0.42 });
    expect(alike.calibration.layerEnterCurl).toBe(LAYER_GRIP.enterCurl);
    expect(alike.calibration.layerExitCurl).toBe(LAYER_GRIP.exitCurl);
    // The other hand is still fitted.
    expect(alike.calibration.enterCurl).not.toBe(GRIP.enterCurl);
    expect(alike.notes).toEqual([expect.stringMatching(/hand that turns layers read too alike/)]);

    const unseen = calibrationResult(run(() => ({ rotatorCurl: null, layerCurl: 0.5, twist: null })));
    expect(unseen.calibration.enterCurl).toBe(GRIP.enterCurl);
    expect(unseen.calibration.exitCurl).toBe(GRIP.exitCurl);
    expect(unseen.notes[0]).toMatch(/hand that turns the cube was not in view/);
    expect(unseen.calibration.twistDegrees).toBe(TWIST.twistDegrees);
    expect(unseen.calibration.swingMaxDegrees).toBe(TWIST.swingMaxDegrees);
    expect(unseen.notes[unseen.notes.length - 1]).toMatch(/not seen clearly/);
  });

  it('keeps the roll threshold within 40 to 75 degrees', () => {
    expect(result({ peak: 45 }).calibration.twistDegrees).toBe(40);
    expect(result({ peak: 160 }).calibration.twistDegrees).toBe(75);
  });

  it('sets the roll that counts from the smaller of the two rolls, so both ways are reached', () => {
    const state = run((s, t) => {
      const base = user({ peak: 100 })(s, t);
      return s.step === "R'" && base.twist !== null ? { ...base, twist: base.twist * 0.7 } : base;
    });
    const { calibration } = calibrationResult(state);
    expect(calibration.measured.peakR).toBeGreaterThan(95);
    expect(calibration.measured.peakRPrime).toBeLessThan(75);
    expect(calibration.twistDegrees).toBe(Math.round(0.7 * calibration.measured.peakRPrime));
  });

  it('reports its progress from 0 to 1', () => {
    const start = startCalibration(0);
    expect(calibrationProgress(start, 0)).toBe(0);
    expect(calibrationProgress(start, 1250)).toBeCloseTo(0.125, 9);
    expect(calibrationProgress(run(user({ peak: 80 })), 99999)).toBe(1);
  });

  it('applies to both grips and the roll, and without a calibration the defaults stay', () => {
    const { calibration } = result({ peak: 80, swing: 30 });
    expect(calibratedGrip(calibration)).toEqual({ ...GRIP, enterCurl: calibration.enterCurl, exitCurl: calibration.exitCurl });
    expect(calibratedLayerGrip(calibration)).toEqual({ ...LAYER_GRIP, enterCurl: calibration.layerEnterCurl, exitCurl: calibration.layerExitCurl });
    expect(calibratedTwist(calibration)).toEqual({ ...TWIST, twistDegrees: calibration.twistDegrees, swingMaxDegrees: calibration.swingMaxDegrees });
    expect(calibratedGrip(null)).toBe(GRIP);
    expect(calibratedLayerGrip(null)).toBe(LAYER_GRIP);
    expect(calibratedTwist(null)).toBe(TWIST);
  });

  it('is kept in the browser, read back, and ignored when it makes no sense', () => {
    const items = new Map<string, string>();
    const storage: KeyValueStorage = { getItem: (k) => items.get(k) ?? null, setItem: (k, v) => void items.set(k, v) };
    const { calibration } = result({ peak: 80 });
    saveCalibration(calibration, storage);
    expect([...items.keys()]).toEqual([CALIBRATION_KEY]);
    expect(loadCalibration(storage)).toEqual(calibration);
    saveCalibration(null, storage);
    expect(loadCalibration(storage)).toBeNull();
    const { layerEnterCurl: _dropped, ...firstPart } = calibration;
    for (const bad of [
      'not json',
      '{}',
      JSON.stringify({ ...calibration, exitCurl: 0.9, enterCurl: 0.5 }),
      JSON.stringify({ ...calibration, layerExitCurl: 0.9, layerEnterCurl: 0.5 }),
      JSON.stringify({ ...calibration, twistDegrees: 10 }),
      JSON.stringify({ ...calibration, swingMaxDegrees: 5 }),
      // One from before hand roles has no layer hand.
      JSON.stringify(firstPart),
    ]) {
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
});
