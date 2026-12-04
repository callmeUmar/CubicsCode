/**
 * One tracked frame through hand mode, in order: smoothing, each hand's grip,
 * the cube following the gripping hands. Pure: the lab page calls it for
 * every frame, and tests and measurements run it on synthetic hands exactly
 * as the page does.
 *
 * What the cube does (M1.6):
 *   no hand gripping          it stays still
 *   one hand gripping         it turns with that hand
 *   both turning together     it turns with both (the mean of their turns)
 *   both, one still and the
 *     other twisting          it stays still: "layer turn?" (a layer turn, from M2)
 *   both, neither clearly     it stays still
 * Each hand that grips starts from wherever it is, so the cube never jumps,
 * whatever order the hands grip and let go in.
 *
 * The landmarks are smoothed twice. The grips (and the drawing) always get
 * the same smoothing, so that the feel (sensitivity and its switches) cannot
 * change them; the cube's turn gets the feel's own, harder at higher
 * sensitivity (feel.ts). At 1x the two are the same.
 */
import { BOTH_HANDS, GRIP, SMOOTHING } from './config';
import { smoothingFor, viewSettingsFor, type Feel } from './feel';
import { OPEN, bothHands, curlOf, gripsSteadily, handRotation, stepGrip, type HandGrip, type Recent } from './grip';
import { IDENTITY, inverse, mul, normalize, slerp, type Quat } from './quat';
import { smoothHands, type SmoothingState } from './smoothing';
import type { HandsFrame, Side, TrackedHand } from './types';
import { STRAIGHT, stepView, type ViewState } from './view';

/** What turns the cube in this frame. */
export type Mode = 'none' | 'Left' | 'Right' | 'both' | 'layer' | 'unclear';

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
};

export interface StepOptions {
  /** Smooth the landmarks first (switching it off is for comparing). */
  readonly smooth: boolean;
  readonly feel: Feel;
  /** The 3D camera's rotation now (kept when a hold begins). */
  readonly camera: Quat;
}

const SIDES: readonly Side[] = ['Left', 'Right'];

/** The frame's hand on that side, unless there is none or two hands were given that side. */
function handOn(frame: HandsFrame, side: Side): TrackedHand | null {
  const found = frame.hands.filter((hand) => hand.side === side);
  return found.length === 1 ? found[0] : null;
}

/** The state after one more tracked frame, and the frame as smoothed for the grips (and for drawing). */
export function stepHands(state: HandsState, raw: HandsFrame, options: StepOptions): { readonly state: HandsState; readonly frame: HandsFrame } {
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
  const hands = {} as Record<Side, HandTrack>;
  for (const side of SIDES) {
    const hand = handOn(frame, side);
    const grip = stepGrip(state.hands[side].grip, hand ? curlOf(hand, frame.width, frame.height) : null, t);
    const rotation = hand ? handRotation(hand, frame.width, frame.height) : null;
    const seen = handOn(forView, side);
    const forCube = seen ? handRotation(seen, forView.width, forView.height) : null;
    if (gripsSteadily(grip) && rotation && forCube) {
      rotations[side] = forCube;
      hands[side] = { grip, recent: [...state.hands[side].recent.filter((r) => t - r.t <= BOTH_HANDS.windowMs), { t, rotation }], lastView: forCube };
    } else {
      hands[side] = { grip, recent: [], lastView: null };
    }
  }

  const anyGrip = SIDES.some((side) => hands[side].grip.gripping);
  const lastGripAt = anyGrip ? t : state.lastGripAt;
  const holding = anyGrip || (lastGripAt !== null && t - lastGripAt <= GRIP.graceMs);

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
    if (verdict === 'together') {
      mode = 'both';
      // Each hand's turn since its last frame (none on its first), and their mean.
      const step = (side: Side) => {
        const before = state.hands[side].lastView;
        return before ? mul(rotations[side]!, inverse(before)) : IDENTITY;
      };
      both = state.mode === 'both' ? normalize(mul(slerp(step('Left'), step('Right'), 0.5), state.both)) : IDENTITY;
      source = both;
    } else {
      mode = verdict;
    }
  }

  const view = stepView(state.view, { holding, steady: source !== null, hands: source, camera: options.camera, t, source: mode }, viewSettingsFor(options.feel));
  return { state: { smoothing, viewSmoothing, hands, lastGripAt, both, mode, view }, frame };
}
