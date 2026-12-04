/**
 * One tracked frame through hand mode, in order: smoothing, the hold, the
 * cube following it. Pure: the lab page calls it for every frame, and tests
 * and measurements run it on synthetic hands exactly as the page does.
 *
 * The landmarks are smoothed twice. The hold (and the drawing) always get the
 * same smoothing, so that the feel (sensitivity and its switches) cannot change
 * the hold rule's verdict; the cube's turn gets the feel's own, harder at
 * higher sensitivity (feel.ts). At 1x the two are the same.
 */
import { NOT_HOLDING, measureHold, stepClutch, type ClutchState, type HoldMeasure } from './clutch';
import { SMOOTHING } from './config';
import { smoothingFor, viewSettingsFor, type Feel } from './feel';
import type { Quat } from './quat';
import { smoothHands, type SmoothingState } from './smoothing';
import type { HandsFrame } from './types';
import { STRAIGHT, handsRotation, stepView, type ViewState } from './view';

export interface HandsState {
  /** The filters' memory for the hold and the drawing (the same smoothing whatever the feel). */
  readonly smoothing: SmoothingState;
  /** The filters' memory for the cube's turn (the feel's smoothing). */
  readonly viewSmoothing: SmoothingState;
  readonly clutch: ClutchState;
  /** While holding: the hands' size (pixels) when the hold began, the ruler for the gap between them. */
  readonly ruler: number | null;
  /** What the last frame said about the hold, if it could say anything. */
  readonly measure: HoldMeasure | null;
  readonly view: ViewState;
}

export const START: HandsState = { smoothing: {}, viewSmoothing: {}, clutch: NOT_HOLDING, ruler: null, measure: null, view: STRAIGHT };

export interface StepOptions {
  /** Smooth the landmarks first (switching it off is for comparing). */
  readonly smooth: boolean;
  readonly feel: Feel;
  /** The 3D camera's rotation now (kept when a hold begins). */
  readonly camera: Quat;
}

/** The state after one more tracked frame, and the frame as smoothed for the hold (and for drawing). */
export function stepHands(state: HandsState, raw: HandsFrame, options: StepOptions): { readonly state: HandsState; readonly frame: HandsFrame } {
  let frame = raw;
  let forView = raw;
  let smoothing: SmoothingState = {};
  let viewSmoothing: SmoothingState = {};
  if (options.smooth) {
    ({ frame, state: smoothing } = smoothHands(state.smoothing, raw, SMOOTHING));
    ({ frame: forView, state: viewSmoothing } = smoothHands(state.viewSmoothing, raw, smoothingFor(options.feel)));
  }

  const wasHolding = state.clutch.holding;
  const measured = measureHold(frame, wasHolding && state.ruler !== null ? state.ruler : undefined);
  const clutch = stepClutch(state.clutch, measured, frame.t);
  // The ruler is the hands' size in the frame where the hold began, kept until it ends.
  let ruler: number | null = null;
  if (clutch.holding) ruler = wasHolding ? state.ruler : 'reason' in measured ? null : measured.handSize;

  const steady = clutch.holding && clutch.changingSince === null;
  const view = stepView(
    state.view,
    { holding: clutch.holding, steady, hands: steady ? handsRotation(forView) : null, camera: options.camera, t: frame.t },
    viewSettingsFor(options.feel),
  );
  return { state: { smoothing, viewSmoothing, clutch, ruler, measure: 'reason' in measured ? null : measured, view }, frame };
}
