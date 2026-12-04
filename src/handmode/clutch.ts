/**
 * The clutch: hand mode listens only while the user holds the imaginary cube,
 * with both hands in view, palms facing each other, a cube's width or so apart.
 * Letting go freezes everything, so the user can rest their arms.
 *
 * measureHold turns one frame into a few numbers; stepClutch decides, frame by
 * frame, whether the user is holding. Both are pure.
 */
import { CLUTCH, type HoldLimits } from './config';
import { dot, handLength, handNormal, palmCentre, unit } from './palm';
import type { HandsFrame } from './types';

/** What a frame says about the hold. */
export interface HoldMeasure {
  /** The tracker's confidence in the hands' sides: the lower of the two. */
  readonly sideScore: number;
  /** How directly the palms face each other: 1 exactly opposite, 0 at right angles, -1 the same way. */
  readonly facing: number;
  /** How directly each palm points at the other hand across the image: the lower of the two. */
  readonly toward: number;
  /** Distance between the palm centres, in hand lengths. */
  readonly gap: number;
}

/** What a frame says about the hold, and the hands' size in it (pixels, wrist to middle knuckle, the mean of the two). */
export interface FrameHold extends HoldMeasure {
  readonly handSize: number;
}

/** A frame that cannot be a hold whatever the limits, and why. */
export interface NoHold {
  readonly reason: string;
}

/**
 * The hold in one frame. The gap is measured in hand lengths: the hands' own
 * size in this frame, or `ruler` (pixels) if given. While a hold lasts, the
 * caller passes the size the hands had when it began: a hand tipped towards
 * or away from the camera looks shorter, which would otherwise make the same
 * gap read as wider.
 */
export function measureHold(frame: HandsFrame, ruler?: number): FrameHold | NoHold {
  const { hands, width, height } = frame;
  if (hands.length === 0) return { reason: 'No hands in view' };
  if (hands.length === 1) return { reason: 'Only one hand in view' };
  const right = hands.find((hand) => hand.side === 'Right');
  const left = hands.find((hand) => hand.side === 'Left');
  if (!right || !left) return { reason: 'Both hands are taken for the same hand' };

  const nRight = handNormal(right, width, height);
  const nLeft = handNormal(left, width, height);
  if (!nRight || !nLeft) return { reason: "A palm's direction cannot be read" };

  const cRight = palmCentre(right, width, height);
  const cLeft = palmCentre(left, width, height);
  const across = unit({ x: cLeft.x - cRight.x, y: cLeft.y - cRight.y, z: 0 });
  if (!across) return { reason: 'The hands are on top of each other' };
  const rightToLeft = across;
  const leftToRight = { x: -across.x, y: -across.y, z: 0 };

  const handSize = (handLength(right, width, height) + handLength(left, width, height)) / 2;
  const size = ruler ?? handSize;
  return {
    sideScore: Math.min(right.sideScore, left.sideScore),
    facing: -dot(nRight, nLeft),
    toward: Math.min(dot(nRight, rightToLeft), dot(nLeft, leftToRight)),
    gap: size > 0 ? Math.hypot(cLeft.x - cRight.x, cLeft.y - cRight.y) / size : Infinity,
    handSize,
  };
}

/** The first limit a measure breaks, in words, or null if it keeps them all. */
export function holdProblem(measure: HoldMeasure, limits: HoldLimits): string | null {
  if (measure.sideScore < limits.minSideScore) return 'Not sure which hand is which';
  if (measure.facing < limits.minFacing) return 'Palms are not facing each other';
  if (measure.toward < limits.minToward) return 'Palms are not pointing at each other';
  if (measure.gap < limits.minGap) return 'Hands are too close together';
  if (measure.gap > limits.maxGap) return 'Hands are too far apart';
  return null;
}

export interface ClutchState {
  readonly holding: boolean;
  /** When the evidence for the other state began, or null if there is none. */
  readonly changingSince: number | null;
  /** While not holding: why not, for the user. */
  readonly reason: string | null;
}

export const NOT_HOLDING: ClutchState = { holding: false, changingSince: null, reason: 'No hands in view' };

/**
 * The clutch after one more frame at time `t` (milliseconds). Starting to hold
 * needs the strict limits kept for `enterMs`; stopping needs the looser limits
 * broken for `exitMs`. A frame where tracking briefly fails therefore does not
 * drop the hold.
 */
export function stepClutch(state: ClutchState, measured: HoldMeasure | NoHold, t: number, config = CLUTCH): ClutchState {
  const limits = state.holding ? config.exit : config.enter;
  const problem = 'reason' in measured ? measured.reason : holdProblem(measured, limits);
  const evidenceForChange = state.holding ? problem !== null : problem === null;
  if (!evidenceForChange) return { holding: state.holding, changingSince: null, reason: state.holding ? null : problem };
  const since = state.changingSince ?? t;
  if (t - since >= (state.holding ? config.exitMs : config.enterMs)) return { holding: !state.holding, changingSince: null, reason: state.holding ? problem : null };
  return { holding: state.holding, changingSince: since, reason: state.holding ? null : 'Keep still for a moment' };
}
