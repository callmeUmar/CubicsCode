/**
 * Calibration (M2.5): a setup of about 15 seconds that fits the grips and the
 * roll to the user's own hands, instead of the defaults. Pure, apart from
 * loading and saving the result in the browser (through the storage module).
 *
 *   open   both hands open, still
 *   grip   the rotating hand curled round the cube; the layer hand on it
 *          (middle, ring and little fingers curled, thumb and index free)
 *   R      one roll of the layer hand's wrist, top away (R), and back
 *   R'     one the other way
 *
 * Each hand's limits are set between its own open and gripping curl; the roll
 * that counts at 70% of the smaller of the two rolls; how far a roll may go
 * off its axis from how far the user's own did. Whatever cannot be measured
 * well enough keeps its default, and the result says why.
 */
import { browserStorage, type KeyValueStorage } from '../storage/localStorageStore';
import { GRIP, LAYER_GRIP, TWIST, type GripSettings, type TwistSettings } from './config';

export type CalibrationStep = 'open' | 'grip' | 'R' | "R'" | 'done';

/** What the user is asked to do at each step (with "left" and "right" for the usual roles), and how long each lasts at most (ms). */
export const CALIBRATION_STEPS: Readonly<Record<Exclude<CalibrationStep, 'done'>, { readonly ask: string; readonly ms: number }>> = {
  open: { ask: 'Hold both hands up, open and flat, and keep them still', ms: 2500 },
  grip: { ask: 'Left hand: curl it round the cube. Right hand: curl the middle, ring and little fingers, keep thumb and index free. Keep still', ms: 3000 },
  R: { ask: 'Roll the right wrist once, top of the hand away from you (R), then back', ms: 5000 },
  "R'": { ask: "Now once the other way, top of the hand towards you (R'), then back", ms: 5000 },
};

const ORDER: readonly CalibrationStep[] = ['open', 'grip', 'R', "R'", 'done'];

/** Curls are kept from the last part of the open and grip steps only, once the hands have settled (ms). */
const SETTLED_MS = 1500;
/** A roll step ends early once a roll of at least this much (degrees) has come half way back. */
const TWIST_SEEN_DEGREES = 30;

interface Curls {
  readonly rotator: readonly number[];
  readonly layer: readonly number[];
}

export interface CalibrationState {
  readonly step: CalibrationStep;
  /** When the step began. */
  readonly since: number;
  /** Each hand's curls (the rotating hand's from all four fingers, the layer hand's from three) while open, and while gripping. */
  readonly open: Curls;
  readonly grip: Curls;
  /** The largest roll each way (degrees, both positive), and the largest turn off the roll's axis seen with them. */
  readonly peakR: number;
  readonly peakRPrime: number;
  readonly maxSwing: number;
}

export function startCalibration(t: number): CalibrationState {
  return { step: 'open', since: t, open: { rotator: [], layer: [] }, grip: { rotator: [], layer: [] }, peakR: 0, peakRPrime: 0, maxSwing: 0 };
}

export interface CalibrationInput {
  readonly t: number;
  /** The rotating hand's curl and the layer hand's (grip.ts) this frame, or null if not in view. */
  readonly rotatorCurl: number | null;
  readonly layerCurl: number | null;
  /** The layer hand's roll (twist.ts, + is R) and its turn off the roll's axis, while it is on the cube; or null. */
  readonly twist: number | null;
  readonly swing?: number | null;
}

const nextStep = (step: CalibrationStep) => ORDER[ORDER.indexOf(step) + 1];

/** One more frame of the setup. */
export function stepCalibration(state: CalibrationState, input: CalibrationInput): CalibrationState {
  if (state.step === 'done') return state;
  const { t } = input;
  const elapsed = t - state.since;
  const limit = CALIBRATION_STEPS[state.step].ms;
  const advance = (patch: Partial<CalibrationState> = {}): CalibrationState => ({ ...state, ...patch, step: nextStep(state.step), since: t });

  if (state.step === 'open' || state.step === 'grip') {
    const kept = state[state.step];
    const settled = elapsed >= limit - SETTLED_MS;
    const add = (list: readonly number[], curl: number | null) => (settled && curl !== null ? [...list, curl] : list);
    const samples: Curls = { rotator: add(kept.rotator, input.rotatorCurl), layer: add(kept.layer, input.layerCurl) };
    if (elapsed >= limit) return advance({ [state.step]: samples });
    return { ...state, [state.step]: samples };
  }

  // A roll step: the largest roll the asked way, ending once it has come half way back, or at the limit.
  const sign = state.step === 'R' ? 1 : -1;
  const peakKey = state.step === 'R' ? 'peakR' : 'peakRPrime';
  const along = input.twist === null ? 0 : input.twist * sign;
  const peak = Math.max(state[peakKey], along);
  // The turn off the axis counts only around the roll's peak, not on the way back.
  const maxSwing = along >= peak * 0.8 && input.swing != null ? Math.max(state.maxSwing, input.swing) : state.maxSwing;
  if (elapsed >= limit || (peak >= TWIST_SEEN_DEGREES && along <= peak / 2)) return advance({ [peakKey]: peak, maxSwing });
  return { ...state, [peakKey]: peak, maxSwing };
}

/** How far through the setup (0 to 1), for a progress bar. */
export function calibrationProgress(state: CalibrationState, t: number): number {
  if (state.step === 'done') return 1;
  const done = ORDER.indexOf(state.step);
  const within = Math.min(1, (t - state.since) / CALIBRATION_STEPS[state.step].ms);
  return (done + within) / 4;
}

/** The setup's result: the limits it sets, what it measured, and when. */
export interface Calibration {
  /** The rotating hand's grip. */
  readonly enterCurl: number;
  readonly exitCurl: number;
  /** The layer hand on the cube. */
  readonly layerEnterCurl: number;
  readonly layerExitCurl: number;
  /** The roll that counts, and how far off its axis a roll may turn. */
  readonly twistDegrees: number;
  readonly swingMaxDegrees: number;
  readonly measured: {
    readonly openCurl: number | null;
    readonly gripCurl: number | null;
    readonly layerOpenCurl: number | null;
    readonly layerOnCurl: number | null;
    readonly peakR: number;
    readonly peakRPrime: number;
    readonly maxSwing: number;
  };
  readonly at: string;
}

const median = (xs: readonly number[]): number | null => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};
const round = (n: number, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;

/** Open and gripping must read at least this far apart (curl) for a hand's limits to be set from them. */
export const MIN_GRIP_SPREAD = 0.2;

/** Limits between an open and a gripping curl, or null (and a note) if they cannot be set. */
function limitsBetween(open: number | null, on: number | null, which: string, notes: string[]): { enter: number; exit: number } | null {
  if (open === null || on === null) {
    notes.push(`The ${which} was not in view throughout: its grip keeps its default.`);
    return null;
  }
  if (on - open < MIN_GRIP_SPREAD) {
    notes.push(`The ${which} read too alike open and gripping (curl ${round(open)} and ${round(on)}): its grip keeps its default. Try a clearer curl.`);
    return null;
  }
  return { enter: round(open + 0.6 * (on - open)), exit: round(open + 0.35 * (on - open)) };
}

/**
 * The limits from a finished setup. Where a part could not be measured well
 * enough, its default stays, and `notes` says why.
 */
export function calibrationResult(state: CalibrationState, at: Date = new Date()): { readonly calibration: Calibration; readonly notes: readonly string[] } {
  const notes: string[] = [];
  const openCurl = median(state.open.rotator);
  const gripCurl = median(state.grip.rotator);
  const layerOpenCurl = median(state.open.layer);
  const layerOnCurl = median(state.grip.layer);
  const rotator = limitsBetween(openCurl, gripCurl, 'hand that turns the cube', notes);
  const layer = limitsBetween(layerOpenCurl, layerOnCurl, 'hand that turns layers', notes);

  let twistDegrees = TWIST.twistDegrees;
  let swingMaxDegrees = TWIST.swingMaxDegrees;
  const smaller = Math.min(state.peakR, state.peakRPrime);
  if (smaller < TWIST_SEEN_DEGREES) {
    notes.push(`A roll each way was not seen clearly (largest R ${Math.round(state.peakR)}°, R' ${Math.round(state.peakRPrime)}°): the roll keeps its default (${TWIST.twistDegrees}°).`);
  } else {
    twistDegrees = Math.min(75, Math.max(40, Math.round(0.7 * smaller)));
    // Room for the user's own way of rolling: half as much again as they turned off the axis, within 35 to 70 degrees.
    swingMaxDegrees = Math.min(70, Math.max(35, Math.round(1.5 * state.maxSwing)));
  }

  return {
    calibration: {
      enterCurl: rotator?.enter ?? GRIP.enterCurl,
      exitCurl: rotator?.exit ?? GRIP.exitCurl,
      layerEnterCurl: layer?.enter ?? LAYER_GRIP.enterCurl,
      layerExitCurl: layer?.exit ?? LAYER_GRIP.exitCurl,
      twistDegrees,
      swingMaxDegrees,
      measured: {
        openCurl: openCurl === null ? null : round(openCurl),
        gripCurl: gripCurl === null ? null : round(gripCurl),
        layerOpenCurl: layerOpenCurl === null ? null : round(layerOpenCurl),
        layerOnCurl: layerOnCurl === null ? null : round(layerOnCurl),
        peakR: Math.round(state.peakR),
        peakRPrime: Math.round(state.peakRPrime),
        maxSwing: Math.round(state.maxSwing),
      },
      at: at.toISOString(),
    },
    notes,
  };
}

/** The grips and the roll's settings with a calibration applied (or the defaults, without one). */
export function calibratedGrip(calibration: Calibration | null, base: GripSettings = GRIP): GripSettings {
  return calibration ? { ...base, enterCurl: calibration.enterCurl, exitCurl: calibration.exitCurl } : base;
}

export function calibratedLayerGrip(calibration: Calibration | null, base: GripSettings = LAYER_GRIP): GripSettings {
  return calibration ? { ...base, enterCurl: calibration.layerEnterCurl, exitCurl: calibration.layerExitCurl } : base;
}

export function calibratedTwist(calibration: Calibration | null, base: TwistSettings = TWIST): TwistSettings {
  return calibration ? { ...base, twistDegrees: calibration.twistDegrees, swingMaxDegrees: calibration.swingMaxDegrees } : base;
}

/** Where the lab page keeps the calibration in the browser (v2: hand roles; an M2.5 first-part one is not read). */
export const CALIBRATION_KEY = 'cubecode.handmode.calibration.v2';

const isNumber = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const sensibleGrip = (enter: unknown, exit: unknown) => isNumber(enter) && isNumber(exit) && exit < enter && enter <= 1 && exit >= 0;

/** The calibration kept in the browser, or null where there is none or it makes no sense. */
export function loadCalibration(storage: KeyValueStorage | null = browserStorage()): Calibration | null {
  try {
    const raw = storage?.getItem(CALIBRATION_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Calibration>;
    if (!value || !sensibleGrip(value.enterCurl, value.exitCurl) || !sensibleGrip(value.layerEnterCurl, value.layerExitCurl)) return null;
    if (!isNumber(value.twistDegrees) || value.twistDegrees < 30 || value.twistDegrees > 90) return null;
    if (!isNumber(value.swingMaxDegrees) || value.swingMaxDegrees < 20 || value.swingMaxDegrees > 90) return null;
    return value as Calibration;
  } catch {
    return null;
  }
}

export function saveCalibration(calibration: Calibration | null, storage: KeyValueStorage | null = browserStorage()): void {
  try {
    storage?.setItem(CALIBRATION_KEY, calibration ? JSON.stringify(calibration) : '');
  } catch {
    // Kept for this visit only.
  }
}
