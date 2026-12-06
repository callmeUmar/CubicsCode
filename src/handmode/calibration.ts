/**
 * Calibration (M2.5): a setup of about 15 seconds that fits the grip and the
 * twist to the user's own hands, instead of the defaults. Pure, apart from
 * loading and saving the result in the browser (through the storage module).
 *
 *   open   both hands open, still              -> how open "open" is
 *   grip   both hands curled round the cube   -> how curled "gripping" is
 *   R      one twist of the right hand, R     -> how far the user twists
 *   R'     one the other way
 *
 * The grip's limits are set between the user's open and gripping curl; the
 * twist that counts at 70% of their smaller twist. Whatever cannot be
 * measured well enough keeps its default, and the result says why.
 */
import { browserStorage, type KeyValueStorage } from '../storage/localStorageStore';
import { GRIP, TWIST, type GripSettings, type TwistSettings } from './config';

export type CalibrationStep = 'open' | 'grip' | 'R' | "R'" | 'done';

/** What the user is asked to do at each step, and how long each lasts at most (ms). */
export const CALIBRATION_STEPS: Readonly<Record<Exclude<CalibrationStep, 'done'>, { readonly ask: string; readonly ms: number }>> = {
  open: { ask: 'Hold both hands up, open and flat, and keep them still', ms: 2500 },
  grip: { ask: 'Now curl your fingers round the cube with both hands, as you would to turn it, and keep still', ms: 3000 },
  R: { ask: 'Keep the left hand still and twist the right wrist once, top away from you (R), then back', ms: 5000 },
  "R'": { ask: "Now once the other way, top towards you (R'), then back", ms: 5000 },
};

/** The steps' order. */
const ORDER: readonly CalibrationStep[] = ['open', 'grip', 'R', "R'", 'done'];

/** Curls are kept from the last part of the open and grip steps only, once the hands have settled (ms). */
const SETTLED_MS = 1500;
/** A twist step ends early once a twist of at least this much (degrees) has come half way back. */
const TWIST_SEEN_DEGREES = 30;

export interface CalibrationState {
  readonly step: CalibrationStep;
  /** When the step began. */
  readonly since: number;
  /** Each hand's curls while open, and while gripping. */
  readonly open: { readonly Left: readonly number[]; readonly Right: readonly number[] };
  readonly grip: { readonly Left: readonly number[]; readonly Right: readonly number[] };
  /** The largest twist each way (degrees, both positive). */
  readonly peakR: number;
  readonly peakRPrime: number;
}

export function startCalibration(t: number): CalibrationState {
  return { step: 'open', since: t, open: { Left: [], Right: [] }, grip: { Left: [], Right: [] }, peakR: 0, peakRPrime: 0 };
}

export interface CalibrationInput {
  readonly t: number;
  /** Each hand's curl this frame (grip.ts), or null if it is not in view. */
  readonly curls: { readonly Left: number | null; readonly Right: number | null };
  /** The right hand's twist (twist.ts, + is R) while both hands grip, or null. */
  readonly twist: number | null;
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
    const add = (side: 'Left' | 'Right') => (settled && input.curls[side] !== null ? [...kept[side], input.curls[side]!] : kept[side]);
    const samples = { Left: add('Left'), Right: add('Right') };
    if (elapsed >= limit) return advance({ [state.step]: samples });
    return { ...state, [state.step]: samples };
  }

  // A twist step: the largest twist the asked way, ending once it has come half way back, or at the limit.
  const sign = state.step === 'R' ? 1 : -1;
  const peakKey = state.step === 'R' ? 'peakR' : 'peakRPrime';
  const along = input.twist === null ? 0 : input.twist * sign;
  const peak = Math.max(state[peakKey], along);
  if (elapsed >= limit || (peak >= TWIST_SEEN_DEGREES && along <= peak / 2)) return advance({ [peakKey]: peak });
  return { ...state, [peakKey]: peak };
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
  readonly enterCurl: number;
  readonly exitCurl: number;
  readonly twistDegrees: number;
  readonly measured: { readonly openCurl: number | null; readonly gripCurl: number | null; readonly peakR: number; readonly peakRPrime: number };
  readonly at: string;
}

const median = (xs: readonly number[]): number | null => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};
const round = (n: number, digits = 2) => Math.round(n * 10 ** digits) / 10 ** digits;

/** Open and gripping must read at least this far apart (curl) for the grip to be set from them. */
export const MIN_GRIP_SPREAD = 0.2;

/**
 * The limits from a finished setup. Where a part could not be measured well
 * enough, its default stays, and `notes` says why.
 */
export function calibrationResult(state: CalibrationState, at: Date = new Date()): { readonly calibration: Calibration; readonly notes: readonly string[] } {
  const notes: string[] = [];
  const openL = median(state.open.Left);
  const openR = median(state.open.Right);
  const gripL = median(state.grip.Left);
  const gripR = median(state.grip.Right);
  // The more curled of the open hands, and the less curled of the gripping ones: the limits must suit both.
  const openCurl = openL === null || openR === null ? null : Math.max(openL, openR);
  const gripCurl = gripL === null || gripR === null ? null : Math.min(gripL, gripR);

  let enterCurl = GRIP.enterCurl;
  let exitCurl = GRIP.exitCurl;
  if (openCurl === null || gripCurl === null) {
    notes.push('Both hands were not in view throughout: the grip keeps its default.');
  } else if (gripCurl - openCurl < MIN_GRIP_SPREAD) {
    notes.push(`Your open and gripping hands read too alike (curl ${round(openCurl)} and ${round(gripCurl)}): the grip keeps its default. Try a clearer curl.`);
  } else {
    enterCurl = round(openCurl + 0.6 * (gripCurl - openCurl));
    exitCurl = round(openCurl + 0.35 * (gripCurl - openCurl));
  }

  let twistDegrees = TWIST.twistDegrees;
  const smaller = Math.min(state.peakR, state.peakRPrime);
  if (smaller < TWIST_SEEN_DEGREES) {
    notes.push(`A twist each way was not seen clearly (largest R ${Math.round(state.peakR)}°, R' ${Math.round(state.peakRPrime)}°): the twist keeps its default (${TWIST.twistDegrees}°).`);
  } else {
    twistDegrees = Math.min(75, Math.max(40, Math.round(0.7 * smaller)));
  }

  return {
    calibration: {
      enterCurl,
      exitCurl,
      twistDegrees,
      measured: { openCurl: openCurl === null ? null : round(openCurl), gripCurl: gripCurl === null ? null : round(gripCurl), peakR: Math.round(state.peakR), peakRPrime: Math.round(state.peakRPrime) },
      at: at.toISOString(),
    },
    notes,
  };
}

/** The grip and twist settings with a calibration applied (or the defaults, without one). */
export function calibratedGrip(calibration: Calibration | null, base: GripSettings = GRIP): GripSettings {
  return calibration ? { ...base, enterCurl: calibration.enterCurl, exitCurl: calibration.exitCurl } : base;
}

export function calibratedTwist(calibration: Calibration | null, base: TwistSettings = TWIST): TwistSettings {
  return calibration ? { ...base, twistDegrees: calibration.twistDegrees } : base;
}

/** Where the lab page keeps the calibration in the browser. */
export const CALIBRATION_KEY = 'cubecode.handmode.calibration.v1';

const isNumber = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

/** The calibration kept in the browser, or null where there is none or it makes no sense. */
export function loadCalibration(storage: KeyValueStorage | null = browserStorage()): Calibration | null {
  try {
    const raw = storage?.getItem(CALIBRATION_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<Calibration>;
    if (!value || !isNumber(value.enterCurl) || !isNumber(value.exitCurl) || !isNumber(value.twistDegrees)) return null;
    // Limits that could not work are ignored: gripping must need more curl than letting go, and a twist must be a real one.
    if (!(value.exitCurl < value.enterCurl) || value.enterCurl > 1 || value.exitCurl < 0 || value.twistDegrees < 30 || value.twistDegrees > 90) return null;
    return value as Calibration;
  } catch {
    return null;
  }
}

export function saveCalibration(calibration: Calibration | null, storage: KeyValueStorage | null = browserStorage()): void {
  try {
    if (calibration) storage?.setItem(CALIBRATION_KEY, JSON.stringify(calibration));
    else storage?.setItem(CALIBRATION_KEY, '');
  } catch {
    // Kept for this visit only.
  }
}
