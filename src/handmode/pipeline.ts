/**
 * One tracked frame through hand mode, in order: smoothing, each hand's grip,
 * the cube following the gripping hands. Pure: the lab page calls it for
 * every frame, and tests and measurements run it on synthetic hands exactly
 * as the page does.
 *
 * What the cube does (M1.6, M2):
 *   no hand gripping          it stays still
 *   one hand gripping         it turns with that hand
 *   both turning together     it turns with both (the mean of their turns)
 *   both, one twisting        it stays still while twist.ts follows the twist;
 *                             a real one is a layer turn (an R or R' to make)
 *   both, moving otherwise    it stays still ("waits")
 * Each hand that grips starts from wherever it is, so the cube never jumps,
 * whatever order the hands grip and let go in.
 *
 * The landmarks are smoothed twice. The grips (and the drawing) always get
 * the same smoothing, so that the feel (sensitivity and its switches) cannot
 * change them; the cube's turn gets the feel's own, harder at higher
 * sensitivity (feel.ts). At 1x the two are the same.
 */
import { BOTH_HANDS, GRIP, SMOOTHING, TWIST, type GripSettings, type TwistSettings } from './config';
import { smoothingFor, viewSettingsFor, type Feel } from './feel';
import { OPEN, bothHands, curlOf, gripsSteadily, handRotation, stepGrip, type HandGrip, type Recent } from './grip';
import { IDENTITY, inverse, mul, normalize, slerp, type Quat } from './quat';
import { smoothHands, type SmoothingState } from './smoothing';
import { IDLE, layerPreview, stepTwist, type TwistFeatures, type TwistOutcome, type TwistState } from './twist';
import type { HandsFrame, Side, TrackedHand } from './types';
import { STRAIGHT, stepView, type ViewState } from './view';

/** What turns the cube in this frame: nothing, a hand, both together, nothing while a twist is followed, or nothing while the hands move otherwise. */
export type Mode = 'none' | 'Left' | 'Right' | 'both' | 'twist' | 'waits';

export interface HandTrack {
  readonly grip: HandGrip;
  /**
   * While the hand grips steadily: its frames over the last moment, oldest
   * first, from the grips' smoothing (so that what the hands are doing does not
   * depend on the feel).
   */
  readonly recent: Recent;
  /** While the hand grips steadily: its frame in the last frame, from the cube's smoothing. */
  readonly lastView: Quat | null;
}

export interface HandsState {
  /** The filters' memory for the grips and the drawing (the same smoothing whatever the feel). */
  readonly smoothing: SmoothingState;
  /** The filters' memory for the cube's turn (the feel's smoothing). */
  readonly viewSmoothing: SmoothingState;
  readonly hands: Readonly<Record<Side, HandTrack>>;
  /** When a hand last gripped: the hold lasts GRIP.graceMs after the last one lets go. */
  readonly lastGripAt: number | null;
  /** Both hands turning together: a frame made up from the mean of their turns, for the cube to follow. */
  readonly both: Quat;
  readonly mode: Mode;
  readonly view: ViewState;
  /** The layer-turn detector (twist.ts). */
  readonly twist: TwistState;
}

const NO_HAND: HandTrack = { grip: OPEN, recent: [], lastView: null };

export const START: HandsState = {
  smoothing: {},
  viewSmoothing: {},
  hands: { Left: NO_HAND, Right: NO_HAND },
  lastGripAt: null,
  both: IDENTITY,
  mode: 'none',
  view: STRAIGHT,
  twist: IDLE,
};

export interface StepOptions {
  /** Smooth the landmarks first (switching it off is for comparing). */
  readonly smooth: boolean;
  readonly feel: Feel;
  /** The 3D camera's rotation now (kept when a hold begins). */
  readonly camera: Quat;
  /** The layer-turn detector's thresholds (the lab page can change them while it runs; calibration sets some). */
  readonly twist?: TwistSettings;
  /** The grip's limits (calibration sets them). */
  readonly grip?: GripSettings;
}

/** One frame's result. */
export interface Stepped {
  readonly state: HandsState;
  /** The frame as smoothed for the grips (and for drawing). */
  readonly frame: HandsFrame;
  /** What the layer-turn detector sees, while both hands grip. */
  readonly twist: TwistFeatures | null;
  /** A twist that ended in this frame: the view-relative move made, or why it did not count. */
  readonly outcome: TwistOutcome | null;
  /** How far to show the right layer turned beyond the moves made (degrees, + the way of R): the live layer. */
  readonly preview: number;
}

const SIDES: readonly Side[] = ['Left', 'Right'];

/** The frame's hand on that side, unless there is none or two hands were given that side. */
function handOn(frame: HandsFrame, side: Side): TrackedHand | null {
  const found = frame.hands.filter((hand) => hand.side === side);
  return found.length === 1 ? found[0] : null;
}

/** The state after one more tracked frame. */
export function stepHands(state: HandsState, raw: HandsFrame, options: StepOptions): Stepped {
  const t = raw.t;
  let frame = raw;
  let forView = raw;
  let smoothing: SmoothingState = {};
  let viewSmoothing: SmoothingState = {};
  if (options.smooth) {
    ({ frame, state: smoothing } = smoothHands(state.smoothing, raw, SMOOTHING));
    ({ frame: forView, state: viewSmoothing } = smoothHands(state.viewSmoothing, raw, smoothingFor(options.feel)));
  }

  // Each hand: its grip, and while it grips steadily, its recent frames and its frame for the cube.
  const rotations: Partial<Record<Side, Quat>> = {};
  const steadyFrames: Partial<Record<Side, Quat>> = {};
  const hands = {} as Record<Side, HandTrack>;
  for (const side of SIDES) {
    const hand = handOn(frame, side);
    const grip = stepGrip(state.hands[side].grip, hand ? curlOf(hand, frame.width, frame.height) : null, t, options.grip ?? GRIP);
    const rotation = hand ? handRotation(hand, frame.width, frame.height) : null;
    const seen = handOn(forView, side);
    const forCube = seen ? handRotation(seen, forView.width, forView.height) : null;
    if (gripsSteadily(grip) && rotation && forCube) {
      rotations[side] = forCube;
      steadyFrames[side] = rotation;
      hands[side] = { grip, recent: [...state.hands[side].recent.filter((r) => t - r.t <= BOTH_HANDS.windowMs), { t, rotation }], lastView: forCube };
    } else {
      hands[side] = { grip, recent: [], lastView: null };
    }
  }

  const anyGrip = SIDES.some((side) => hands[side].grip.gripping);
  const lastGripAt = anyGrip ? t : state.lastGripAt;
  const holding = anyGrip || (lastGripAt !== null && t - lastGripAt <= GRIP.graceMs);

  // Layer turns: the detector follows the hands as the grips see them (the feel cannot change it).
  const detected = stepTwist(state.twist, { t, left: steadyFrames.Left ?? null, right: steadyFrames.Right ?? null }, options.twist ?? TWIST);
  const twisting = detected.state.phase === 'twisting' || detected.state.phase === 'returning';

  // Who turns the cube.
  const gripping = SIDES.filter((side) => rotations[side]);
  let mode: Mode = 'none';
  let source: Quat | null = null;
  let both = state.both;
  if (gripping.length === 1) {
    mode = gripping[0];
    source = rotations[mode]!;
  } else if (gripping.length === 2) {
    const verdict = bothHands(hands.Left.recent, hands.Right.recent);
    if (twisting) {
      mode = 'twist';
    } else if (verdict === 'together') {
      mode = 'both';
      // Each hand's turn since its last frame (none on its first), and their mean.
      const step = (side: Side) => {
        const before = state.hands[side].lastView;
        return before ? mul(rotations[side]!, inverse(before)) : IDENTITY;
      };
      both = state.mode === 'both' ? normalize(mul(slerp(step('Left'), step('Right'), 0.5), state.both)) : IDENTITY;
      source = both;
    } else {
      mode = 'waits';
    }
  }

  const view = stepView(state.view, { holding, steady: source !== null, hands: source, camera: options.camera, t, source: mode }, viewSettingsFor(options.feel));
  return {
    state: { smoothing, viewSmoothing, hands, lastGripAt, both, mode, view, twist: detected.state },
    frame,
    twist: detected.features,
    outcome: detected.outcome,
    preview: layerPreview(detected.state, detected.features),
  };
}
