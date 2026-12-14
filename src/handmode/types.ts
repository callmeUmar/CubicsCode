/**
 * What hand tracking hands over, in our own terms.
 *
 * Hand mode is a prototype (docs/hand-mode-plan.md). Everything in this folder
 * is fetched only by a page that uses it, and nothing outside the folder
 * depends on it.
 */

/** A point in 3D. */
export interface Point {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Which hand, as the person in front of the camera would say it. */
export type Side = 'Left' | 'Right';

export interface TrackedHand {
  readonly side: Side;
  /** How sure the tracker is that it is this hand (0 to 1). */
  readonly sideScore: number;
  /**
   * The 21 landmarks in the camera image, not mirrored: x across the image from
   * its left edge (0) to its right edge (1), y from top (0) to bottom (1), z a
   * relative depth, smaller nearer the camera.
   */
  readonly image: readonly Point[];
  /** The same 21 landmarks in metres, around the hand's own centre. Better for the hand's orientation than for its position. */
  readonly world: readonly Point[];
}

/** One camera frame's worth of tracking. */
export interface HandsFrame {
  /** When the frame was taken, in milliseconds (performance.now()). */
  readonly t: number;
  /** Width and height of the camera image in pixels, to put x and y on the same scale. */
  readonly width: number;
  readonly height: number;
  readonly hands: readonly TrackedHand[];
}

/**
 * The landmarks this folder uses by name. The numbering is the tracker's: a
 * test reads its skeleton (HandLandmarker.HAND_CONNECTIONS) and checks it.
 */
export const LANDMARK = {
  WRIST: 0,
  INDEX_KNUCKLE: 5,
  MIDDLE_KNUCKLE: 9,
  RING_KNUCKLE: 13,
  PINKY_KNUCKLE: 17,
  INDEX_TIP: 8,
  MIDDLE_TIP: 12,
  RING_TIP: 16,
  PINKY_TIP: 20,
} as const;

/** The four fingertips (not the thumb's): how curled the fingers are (grip.ts). */
export const FINGERTIPS: readonly number[] = [LANDMARK.INDEX_TIP, LANDMARK.MIDDLE_TIP, LANDMARK.RING_TIP, LANDMARK.PINKY_TIP];

/** The knuckles and the wrist: the points of the palm. */
export const PALM_POINTS: readonly number[] = [LANDMARK.WRIST, LANDMARK.INDEX_KNUCKLE, LANDMARK.MIDDLE_KNUCKLE, LANDMARK.RING_KNUCKLE, LANDMARK.PINKY_KNUCKLE];
