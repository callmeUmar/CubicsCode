/**
 * Smoothing the landmarks before any logic, with a One Euro filter (Casiez,
 * Roussel and Vogel, CHI 2012). Pure.
 *
 * The filter is a low-pass filter whose cut-off frequency rises with speed: a
 * hand at rest is smoothed hard (no shake), a moving hand lightly (little
 * lag). For each number:
 *
 *   speed    = (x - previous output) / dt, itself low-passed at `dCutoff`
 *   cutoff   = minCutoff + beta * |speed|
 *   output   = previous output + alpha * (x - previous output),
 *   where alpha = 1 / (1 + tau / dt) and tau = 1 / (2π cutoff).
 */
import type { OneEuroSettings, SmoothingSettings } from './config';
import type { HandsFrame, Point, Side, TrackedHand } from './types';

/** The filter's memory for one number. */
export interface OneEuroState {
  readonly value: number;
  /** The low-passed speed, per second. */
  readonly speed: number;
  /** When, in milliseconds. */
  readonly t: number;
}

/** The share of the new value a low-pass filter takes after `dt` seconds at `cutoff` hertz. */
export function smoothingFactor(cutoff: number, dt: number): number {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
}

/**
 * One more value `x` at time `t` (milliseconds). The first value is taken as
 * it is. A value no later than the previous one changes nothing.
 */
export function oneEuro(previous: OneEuroState | null, x: number, t: number, settings: OneEuroSettings): OneEuroState {
  if (!previous) return { value: x, speed: 0, t };
  const dt = (t - previous.t) / 1000;
  if (!(dt > 0)) return previous;
  const rawSpeed = (x - previous.value) / dt;
  const speed = previous.speed + smoothingFactor(settings.dCutoff, dt) * (rawSpeed - previous.speed);
  const cutoff = settings.minCutoff + settings.beta * Math.abs(speed);
  const value = previous.value + smoothingFactor(cutoff, dt) * (x - previous.value);
  return { value, speed, t };
}

/** The filters for one hand: three numbers per landmark, in the image and in the world. */
interface HandFilters {
  readonly image: readonly OneEuroState[];
  readonly world: readonly OneEuroState[];
}

/** The filters' memory between frames, per hand. A hand that leaves the picture is forgotten. */
export type SmoothingState = Partial<Record<Side, HandFilters>>;

function smoothPoints(previous: readonly OneEuroState[] | undefined, points: readonly Point[], t: number, settings: OneEuroSettings): { states: OneEuroState[]; points: Point[] } {
  // A different number of landmarks than before (none, say) starts afresh.
  const fresh = !previous || previous.length !== points.length * 3;
  const states: OneEuroState[] = [];
  const out: Point[] = [];
  points.forEach((p, i) => {
    const x = oneEuro(fresh ? null : previous[3 * i], p.x, t, settings);
    const y = oneEuro(fresh ? null : previous[3 * i + 1], p.y, t, settings);
    const z = oneEuro(fresh ? null : previous[3 * i + 2], p.z, t, settings);
    states.push(x, y, z);
    out.push({ x: x.value, y: y.value, z: z.value });
  });
  return { states, points: out };
}

/**
 * The frame with each hand's landmarks smoothed, and the filters' memory for
 * the next frame. Hands are told apart by side; a hand missing from a frame
 * starts afresh when it comes back, so that it is not dragged in from where it
 * was last seen.
 */
export function smoothHands(state: SmoothingState, frame: HandsFrame, settings: SmoothingSettings): { frame: HandsFrame; state: SmoothingState } {
  const next: SmoothingState = {};
  const count = (side: Side) => frame.hands.filter((hand) => hand.side === side).length;
  const hands: TrackedHand[] = frame.hands.map((hand) => {
    // Two hands given the same side cannot be told apart: both pass unsmoothed, and that side starts afresh.
    if (count(hand.side) > 1) return hand;
    const previous = state[hand.side];
    const image = smoothPoints(previous?.image, hand.image, frame.t, settings.image);
    const world = smoothPoints(previous?.world, hand.world, frame.t, settings.world);
    next[hand.side] = { image: image.states, world: world.states };
    return { ...hand, image: image.points, world: world.points };
  });
  return { frame: { ...frame, hands }, state: next };
}
