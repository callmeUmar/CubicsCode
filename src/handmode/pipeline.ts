/**
 * One tracked frame through hand mode, in order: smoothing, each hand's grip,
 * the cube following the rotating hand, and the layer hand's roll. Pure: the
 * lab page calls it for every frame, and tests and measurements run it on
 * synthetic hands exactly as the page does.
 *
 * Hand roles (the owner's design, M2.5):
 *   the rotating hand (left, unless swapped)  while it grips, the whole cube
 *                                             follows its wrist (the palm's
 *                                             way, not the fingers); open, the
 *                                             cube stays
 *   the layer hand (right, unless swapped)    "on the cube" with its middle,
 *                                             ring and little fingers curled;
 *                                             it never turns the whole cube; a
 *                                             roll of its wrist is a layer turn
 *                                             (twist.ts)
 *
 * The landmarks are smoothed twice. The grips, the roll (and the drawing)
 * always get the same smoothing, so that the feel (sensitivity and its
 * switches) cannot change them; the cube's turn gets the feel's own, harder at
 * higher sensitivity (feel.ts). At 1x the two are the same.
 */
import { GRIP, LAYER_GRIP, SMOOTHING, TWIST, type GripSettings, type TwistSettings } from './config';
import { smoothingFor, viewSettingsFor, type Feel } from './feel';
import { LAYER_TIPS, OPEN, curlOf, gripsSteadily, handRotation, stepGrip, type HandGrip } from './grip';
import type { Quat } from './quat';
import { smoothHands, type SmoothingState } from './smoothing';
import { IDLE, layerPreview, stepTwist, type TwistFeatures, type TwistOutcome, type TwistState } from './twist';
import type { HandsFrame, Side, TrackedHand } from './types';
import { STRAIGHT, stepView, type ViewState } from './view';

/** Which hand does what. */
export interface Roles {
  /** Turns the whole cube. */
  readonly rotator: Side;
  /** Turns layers. */
  readonly layer: Side;
}

export const RIGHT_HANDED: Roles = { rotator: 'Left', layer: 'Right' };
export const LEFT_HANDED: Roles = { rotator: 'Right', layer: 'Left' };

export interface HandsState {
  /** The filters' memory for the grips, the roll and the drawing (the same smoothing whatever the feel). */
  readonly smoothing: SmoothingState;
  /** The filters' memory for the cube's turn (the feel's smoothing). */
  readonly viewSmoothing: SmoothingState;
  /** Each hand's grip: for the rotating hand, gripping; for the layer hand, on the cube. */
  readonly grips: Readonly<Record<Side, HandGrip>>;
  /** When the rotating hand last gripped: the hold lasts GRIP.graceMs after it lets go. */
  readonly lastGripAt: number | null;
  /** The cube follows the rotating hand in this frame. */
  readonly rotating: boolean;
  readonly view: ViewState;
  /** The layer-turn detector (twist.ts). */
  readonly twist: TwistState;
}

export const START: HandsState = {
  smoothing: {},
  viewSmoothing: {},
  grips: { Left: OPEN, Right: OPEN },
  lastGripAt: null,
  rotating: false,
  view: STRAIGHT,
  twist: IDLE,
};

export interface StepOptions {
  /** Smooth the landmarks first (switching it off is for comparing). */
  readonly smooth: boolean;
  readonly feel: Feel;
  /** The 3D camera's rotation now (kept when a hold begins). */
  readonly camera: Quat;
  /** Which hand does what (default: the left turns the cube, the right turns layers). */
  readonly roles?: Roles;
  /** The layer-turn detector's thresholds (the lab page can change them while it runs; calibration sets some). */
  readonly twist?: TwistSettings;
  /** The rotating hand's grip limits (calibration sets them). */
  readonly grip?: GripSettings;
  /** The layer hand's "on the cube" limits (calibration sets them). */
  readonly layerGrip?: GripSettings;
}

/** One frame's result. */
export interface Stepped {
  readonly state: HandsState;
  /** The frame as smoothed for the grips (and for drawing). */
  readonly frame: HandsFrame;
  /** What the layer-turn detector sees, while the layer hand is on the cube. */
  readonly twist: TwistFeatures | null;
  /** A roll that ended in this frame: the view-relative move made, or why it did not count. */
  readonly outcome: TwistOutcome | null;
  /** How far to show the layer turned beyond the moves made (degrees, + the way of R): the live layer. */
  readonly preview: number;
}

/** The frame's hand on that side, unless there is none or two hands were given that side. */
function handOn(frame: HandsFrame, side: Side): TrackedHand | null {
  const found = frame.hands.filter((hand) => hand.side === side);
  return found.length === 1 ? found[0] : null;
}

/** The state after one more tracked frame. */
export function stepHands(state: HandsState, raw: HandsFrame, options: StepOptions): Stepped {
  const t = raw.t;
  const roles = options.roles ?? RIGHT_HANDED;
  let frame = raw;
  let forView = raw;
  let smoothing: SmoothingState = {};
  let viewSmoothing: SmoothingState = {};
  if (options.smooth) {
    ({ frame, state: smoothing } = smoothHands(state.smoothing, raw, SMOOTHING));
    ({ frame: forView, state: viewSmoothing } = smoothHands(state.viewSmoothing, raw, smoothingFor(options.feel)));
  }

  // The rotating hand: its grip (all four fingers), and while it grips steadily, its frame for the cube.
  const rotator = handOn(frame, roles.rotator);
  const rotatorGrip = stepGrip(state.grips[roles.rotator], rotator ? curlOf(rotator, frame.width, frame.height, options.grip ?? GRIP) : null, t, options.grip ?? GRIP);
  const seen = handOn(forView, roles.rotator);
  const forCube = gripsSteadily(rotatorGrip) && seen ? handRotation(seen, forView.width, forView.height) : null;

  // The layer hand: on the cube (three fingers), and while it is steadily, its frame for the roll.
  const layer = handOn(frame, roles.layer);
  const layerSettings = options.layerGrip ?? LAYER_GRIP;
  const layerGrip = stepGrip(state.grips[roles.layer], layer ? curlOf(layer, frame.width, frame.height, layerSettings, LAYER_TIPS) : null, t, layerSettings);
  const layerFrame = gripsSteadily(layerGrip) && layer ? handRotation(layer, frame.width, frame.height) : null;

  const lastGripAt = rotatorGrip.gripping ? t : state.lastGripAt;
  const holding = rotatorGrip.gripping || (lastGripAt !== null && t - lastGripAt <= (options.grip ?? GRIP).graceMs);
  const view = stepView(state.view, { holding, steady: forCube !== null, hands: forCube, camera: options.camera, t, source: 'rotator' }, viewSettingsFor(options.feel));

  const detected = stepTwist(state.twist, { t, hand: layerFrame }, options.twist ?? TWIST);
  const grips = { [roles.rotator]: rotatorGrip, [roles.layer]: layerGrip } as Record<Side, HandGrip>;
  return {
    state: { smoothing, viewSmoothing, grips, lastGripAt, rotating: forCube !== null, view, twist: detected.state },
    frame,
    twist: detected.features,
    outcome: detected.outcome,
    preview: layerPreview(detected.state, detected.features, options.twist ?? TWIST),
  };
}
