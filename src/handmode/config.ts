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

/** The limits of one hold condition. */
export interface HoldLimits {
  /** How sure the tracker must be of each hand's side. */
  readonly minSideScore: number;
  /** How directly the palms face each other: 1 exactly opposite, 0 at right angles, -1 the same way. */
  readonly minFacing: number;
  /** How directly each palm points at the other hand, across the image: 1 straight at it, 0 sideways. */
  readonly minToward: number;
  /** Distance between the palm centres, in hand lengths (wrist to middle knuckle). */
  readonly minGap: number;
  readonly maxGap: number;
}

/**
 * The clutch: when hand mode listens. Starting to hold uses the strict limits
 * and must last `enterMs`; it takes the looser limits failing for `exitMs` to
 * stop. The gap between the two keeps the state from flickering at the edge.
 */
export const CLUTCH: { readonly enter: HoldLimits; readonly exit: HoldLimits; readonly enterMs: number; readonly exitMs: number } = {
  enter: { minSideScore: 0.7, minFacing: 0.5, minToward: 0.4, minGap: 0.8, maxGap: 4 },
  exit: { minSideScore: 0.5, minFacing: 0.25, minToward: 0.15, minGap: 0.6, maxGap: 5 },
  enterMs: 200,
  exitMs: 300,
};

/** Which landmarks give a palm's direction: the metric 3D ones ('world') or those of the image. */
export const PALM_SOURCE: 'world' | 'image' = 'world';
