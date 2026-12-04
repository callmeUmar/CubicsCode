/**
 * How the cube feels in the hands (M1.5): sensitivity, acceleration and
 * snapping straight on letting go. They change how the VIEW turns and nothing
 * else: no move ever comes from here, and the hold rule does not see them.
 * Pure, apart from loadFeel and saveFeel.
 */
import { browserStorage, type KeyValueStorage } from '../storage/localStorageStore';
import { FEEL, SMOOTHING, VIEW, type FeelSettings, type SmoothingSettings } from './config';
import type { ViewSettings } from './view';

export interface Feel {
  /** How many times as far the cube turns as the hands: 1 (like a real cube) to 10. */
  readonly sensitivity: number;
  /** Slow turns stay 1:1 and only fast ones are amplified, up to the sensitivity. */
  readonly acceleration: boolean;
  /** Letting go eases the cube to the nearest straight orientation. */
  readonly snap: boolean;
}

/** The owner's choice after trying it (2026-12-03): 2x, no acceleration, no snap. */
export const DEFAULT_FEEL: Feel = { sensitivity: 2, acceleration: false, snap: false };

const clampSensitivity = (s: number) => Math.min(FEEL.maxSensitivity, Math.max(FEEL.minSensitivity, s));

/**
 * The slider is logarithmic: its position from 0 to 1 gives 1x to 10x, with
 * 1x to 3x over the first half (log 3 = 0.48), for fine control at the low end.
 */
export function sensitivityAt(position: number): number {
  const p = Math.min(1, Math.max(0, position));
  const low = Math.log10(FEEL.minSensitivity);
  const high = Math.log10(FEEL.maxSensitivity);
  return 10 ** (low + p * (high - low));
}

/** Where the slider sits for a sensitivity: the inverse of sensitivityAt. */
export function positionOf(sensitivity: number): number {
  const low = Math.log10(FEEL.minSensitivity);
  const high = Math.log10(FEEL.maxSensitivity);
  return (Math.log10(clampSensitivity(sensitivity)) - low) / (high - low);
}

/**
 * How many times as far the cube turns as the hands, for hands turning at
 * `speed` degrees per second: 1 below the band, the full sensitivity above
 * it, a straight line between. Without acceleration the band sits just above
 * shake (FEEL.steady); with it, from a careful turn to a flick (FEEL.accelerated).
 */
export function gainAt(speed: number, feel: Feel, settings: FeelSettings = FEEL): number {
  const s = clampSensitivity(feel.sensitivity);
  if (s === 1) return 1;
  const [from, to] = feel.acceleration ? settings.accelerated : settings.steady;
  const share = Math.min(1, Math.max(0, (speed - from) / (to - from)));
  return 1 + (s - 1) * share;
}

/** The dead zone for a feel, in degrees of the cube's turn: it grows with sensitivity (FEEL.deadZoneGrowth). */
export function deadZoneFor(feel: Feel, settings: FeelSettings = FEEL): number {
  return VIEW.deadZoneDegrees * clampSensitivity(feel.sensitivity) ** settings.deadZoneGrowth;
}

/** The view's settings for a feel (view.ts). */
export function viewSettingsFor(feel: Feel, settings: FeelSettings = FEEL): ViewSettings {
  return {
    maxStepDegrees: VIEW.maxStepDegrees,
    deadZoneDegrees: deadZoneFor(feel, settings),
    gain: (speed) => gainAt(speed, feel, settings),
    speedWindowMs: VIEW.speedWindowMs,
    snap: feel.snap,
    snapMs: VIEW.snapMs,
  };
}

/** Landmark smoothing for a feel: the world landmarks (which give the hold's turn) smoothed harder as sensitivity grows (FEEL.smoothingGrowth). */
export function smoothingFor(feel: Feel, settings: FeelSettings = FEEL): SmoothingSettings {
  const k = clampSensitivity(feel.sensitivity) ** settings.smoothingGrowth;
  return { image: SMOOTHING.image, world: { ...SMOOTHING.world, minCutoff: SMOOTHING.world.minCutoff / k, beta: SMOOTHING.world.beta / k } };
}

/** Where the lab page keeps the feel in the browser. */
export const FEEL_KEY = 'cubecode.handmode.feel.v1';

/** The feel kept in the browser, or the default where there is none, it cannot be read, or it makes no sense. */
export function loadFeel(storage: KeyValueStorage | null = browserStorage()): Feel {
  try {
    const raw = storage?.getItem(FEEL_KEY);
    if (!raw) return DEFAULT_FEEL;
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return DEFAULT_FEEL;
    const { sensitivity, acceleration, snap } = value as Record<string, unknown>;
    return {
      sensitivity: typeof sensitivity === 'number' && Number.isFinite(sensitivity) ? clampSensitivity(sensitivity) : DEFAULT_FEEL.sensitivity,
      acceleration: typeof acceleration === 'boolean' ? acceleration : DEFAULT_FEEL.acceleration,
      snap: typeof snap === 'boolean' ? snap : DEFAULT_FEEL.snap,
    };
  } catch {
    return DEFAULT_FEEL;
  }
}

/** Keep the feel in the browser; if storage is missing, blocked or full, it lasts for this visit only. */
export function saveFeel(feel: Feel, storage: KeyValueStorage | null = browserStorage()): void {
  try {
    storage?.setItem(FEEL_KEY, JSON.stringify(feel));
  } catch {
    // Nothing to do: the page keeps the setting while it is open.
  }
}
