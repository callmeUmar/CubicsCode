/**
 * Every threshold and setting of hand mode, in one place, to be tuned with real
 * recordings. Nothing here is a fact about hands: these are starting values.
 */

export const CAMERA = {
  /** What is asked of the camera. The browser may give something else; the lab page shows what it got. */
  width: 640,
  height: 480,
  frameRate: 30,
} as const;

export const TRACKER = {
  numHands: 2,
  /** Set explicitly, so that nothing depends on the library's defaults. */
  minHandDetectionConfidence: 0.5,
  minHandPresenceConfidence: 0.5,
  minTrackingConfidence: 0.5,
  /** Tried first; if the graphics card cannot be used, the processor is used instead. */
  delegate: 'GPU' as 'GPU' | 'CPU',
} as const;

/** Which landmarks give a palm's direction: the metric 3D ones ('world') or those of the image. */
export const PALM_SOURCE: 'world' | 'image' = 'world';

/** A One Euro filter (smoothing.ts): how hard it smooths at rest and how fast it lets go when the hand moves. */
export interface OneEuroSettings {
  /** Cut-off at rest, in hertz: lower smooths more (less shake) and lags more. */
  readonly minCutoff: number;
  /** How much the cut-off rises per unit of speed (per second): higher lags less when moving. */
  readonly beta: number;
  /** Cut-off for the speed estimate, in hertz. */
  readonly dCutoff: number;
}

export interface SmoothingSettings {
  /** Image landmarks: positions in image widths and heights. */
  readonly image: OneEuroSettings;
  /** World landmarks: metres around the hand's centre. */
  readonly world: OneEuroSettings;
}

/**
 * Landmark smoothing, applied before any logic. The world landmarks give the
 * hold's turn; chosen on recordings of the real tracker (a photo of two hands
 * with camera-like noise added; docs/hand-mode-plan.md, M1), to be tuned on the
 * owner's own.
 */
export const SMOOTHING: SmoothingSettings = {
  image: { minCutoff: 1, beta: 10, dCutoff: 1 },
  world: { minCutoff: 0.5, beta: 30, dCutoff: 1 },
};

/** The cube following the hold (view.ts). */
export const VIEW = {
  /**
   * A frame whose hands turned more than this since the last frame is taken
   * as a tracking glitch, not a movement: the cube stays where it is and goes
   * on from the new position. (90 degrees in a fifth of a second, fast for a
   * person, is 15 degrees a frame at 30 frames a second.)
   */
  maxStepDegrees: 40,
  /**
   * The cube trails the hands by up to this much, so that hands held still,
   * whose tracked turn still shakes by a degree or so after smoothing, leave
   * it still. A turn of the hands ends this much short (90 degrees turns the
   * cube about 87). Chosen with smoothing on the same recordings (M1).
   */
  deadZoneDegrees: 3,
  /** The hands' speed (for sensitivity) is their turn over this long, which evens out shake. */
  speedWindowMs: 100,
  /** How long the cube takes to ease to a straight orientation when the hold ends, with "snap" on. */
  snapMs: 150,
} as const;

/**
 * Sensitivity (M1.5, feel.ts): how far the cube turns for a turn of the
 * hands. It changes how the view turns, nothing else: never a move, never the
 * hold rule. Starting values, to be tuned on the owner's camera.
 */
export interface FeelSettings {
  readonly minSensitivity: number;
  readonly maxSensitivity: number;
  readonly steady: readonly [number, number];
  readonly accelerated: readonly [number, number];
  readonly deadZoneGrowth: number;
  readonly smoothingGrowth: number;
}

export const FEEL: FeelSettings = {
  minSensitivity: 1,
  maxSensitivity: 10,
  /**
   * Hand speeds in degrees per second. Turning slower than the first, the
   * cube turns 1:1; faster than the second, at the full sensitivity; in
   * between, part way. Without acceleration the band sits above how fast
   * shake turns the hands, so that shake is never amplified (which would add
   * up into drift); with it, the band spans a slow, careful turn to a flick.
   */
  steady: [20, 40],
  accelerated: [30, 200],
  /** The dead zone at sensitivity s: VIEW.deadZoneDegrees × s^deadZoneGrowth (3 degrees at 1x, 9.5 at 10x). */
  deadZoneGrowth: 0.5,
  /**
   * Smoothing at sensitivity s: the world landmarks' minCutoff and beta
   * divided by s^smoothingGrowth. Chosen for steadiness first (M1.5 bench):
   * still at 10x with twice the shake recorded from the real tracker, for
   * about 20 ms more lag at 10x than half as much growth.
   */
  smoothingGrowth: 0.5,
};

/** A grip setting for each hand (grip.ts, M1.6). */
export interface GripSettings {
  /**
   * The fingertips' mean distance from the middle of the palm, in hand lengths
   * (wrist to middle knuckle), of a flat open hand and of a tight fist: curl 0
   * and curl 1.
   */
  readonly openReach: number;
  readonly fistReach: number;
  /** Start gripping at this curl or more, kept for enterMs; stop at exitCurl or less (or the hand gone), kept for exitMs. */
  readonly enterCurl: number;
  readonly exitCurl: number;
  readonly enterMs: number;
  readonly exitMs: number;
  /**
   * After the last hand lets go, the hold lasts this long more, so that a quick
   * change of hands does not count as letting go (no snap, and "turned since
   * you took hold" goes on counting).
   */
  readonly graceMs: number;
}

export const GRIP: GripSettings = {
  openReach: 1.1,
  fistReach: 0.45,
  enterCurl: 0.45,
  exitCurl: 0.3,
  enterMs: 100,
  exitMs: 150,
  graceMs: 250,
};

/**
 * The layer hand "on the cube" (hand roles): its middle, ring and little
 * fingers curled, the thumb and index left free. Measured from those three
 * fingertips only, on their own scale (stand-in hands: 1.08 hand lengths
 * open, 0.35 a fist). The limits were tuned on the owner's recorded hands
 * (2026-12-06; was 0.45 / 0.3 after 100 ms): on the cube sooner, so that
 * fingers curled on and a roll at the same moment still count.
 */
export const LAYER_GRIP: GripSettings = {
  openReach: 1.08,
  fistReach: 0.35,
  enterCurl: 0.35,
  exitCurl: 0.25,
  enterMs: 66,
  exitMs: 150,
  graceMs: 0,
};

/**
 * Layer turns (twist.ts): the layer hand, on the cube, rolls its wrist.
 * Tuned on the owner's recorded hands (they can be changed on the lab page
 * while it runs; calibration does not change them).
 */
export interface TwistSettings {
  /** The layer hand must be on the cube, quietly, this long before a roll can start. */
  readonly armMs: number;
  /**
   * "Quietly": the hand turning slower than this (degrees per second, over
   * 200 ms). Shake reads up to about 25 (2 mm, the recorded level); a roll
   * 150 or more.
   */
  readonly quietSpeed: number;
  /** A roll starts once the hand has turned this far (degrees) about the user's left-right axis... */
  readonly startDegrees: number;
  /** ...and counts as a move once it has turned this far... */
  readonly twistDegrees: number;
  /** ...within this long of starting. */
  readonly maxTwistMs: number;
  /** The hand may turn at most this far other than about the left-right axis (degrees). */
  readonly swingMaxDegrees: number;
  /** After a move, the twisting hand must come back within this far of where it started (or let go)... */
  readonly returnDegrees: number;
  /** ...and no move can follow sooner than this (ms). */
  readonly cooldownMs: number;
  /** A twist that goes on the same way this far (degrees)... */
  readonly doubleDegrees: number;
  /** ...within this long of its start (ms) is a half turn: R2. */
  readonly maxDoubleMs: number;
}

/**
 * Tuned on the owner's recorded hands (2026-12-06, "learning from real hands",
 * docs/hand-mode-plan.md): every threshold tuned on half the recordings, then
 * the half turn, "back", the cooldown and the time a roll may take put back
 * where the tuned values broke quick R R R' in the synthetic fixtures. On the
 * other half: 24 of 25 clips right, one false move (the old values: 12, and
 * 6). Was: ready after 100 ms quiet below 60 degrees a second, a roll from
 * 15 counting at 60 degrees, at most 50 off its axis. A roll slower than
 * quietSpeed is taken as the hand resting (and the page says to twist a
 * little quicker); the off-axis limit is in effect off, as the owner's rolls
 * turn a long way off the axis. As the slow start of every roll counts as the
 * hand resting, a real roll must go about 85 to 90 degrees to count (stand-in
 * hands, through the whole pipeline; about 70 to 75 before), well within the
 * owner's own rolls of 100 to 140.
 */
export const TWIST: TwistSettings = {
  armMs: 0,
  quietSpeed: 180,
  startDegrees: 20,
  twistDegrees: 55,
  maxTwistMs: 600,
  swingMaxDegrees: 120,
  returnDegrees: 25,
  cooldownMs: 100,
  doubleDegrees: 150,
  maxDoubleMs: 1000,
};

/** Which layer a view-relative move turns (moves.ts). */
export const MOVE_MAPPING = {
  /**
   * The face taken for "the face on the right" must be clearly the closest to
   * it: its direction's agreement (a cosine) at least this much more than the
   * next face's. Otherwise the move is not made, and the page says why.
   */
  minMargin: 0.15,
} as const;
