/**
 * Layer turns from motion (M2): both hands grip; one holds still and the
 * other twists, as if turning its layer; a real twist, past a threshold,
 * counts as a quarter turn. For now only the right hand's twist counts: R or
 * R' (U and U' come in M3). Pure. It says which view-relative move was made;
 * moves.ts turns that into the engine's move, and the page makes it through
 * the same entry point as the mouse and the keyboard.
 *
 * The twist is the right hand's turn relative to the left hand (so turning the
 * whole cube with both hands is never a twist), about the right palm's own
 * direction: holding the right layer, the wrist rolls about it. Rolling the
 * top of the hand away from the user (towards the screen) is R, the other way
 * R'. The steps, with their protections (precision first: a false move is
 * worse than a missed one):
 *
 *   idle       not both hands gripping steadily
 *   arming     both grip; they must stay quiet for armMs (so that a change of
 *              hands, with one hand still settling, is never a twist)
 *   ready      waiting; while the hands are quiet the starting point follows
 *              them, so a slow drift never adds up to a twist
 *   twisting   the right hand has turned startDegrees: it must reach
 *              twistDegrees within maxTwistMs, mostly about its own palm
 *              (swing at most swingMaxDegrees), with the left hand still
 *              (at most otherMaxDegrees, and when it counts, at most
 *              otherShare of the twist)
 *   returning  after a move, or a twist that did not count: no new twist
 *              until the hand has come back within returnDegrees (or a hand
 *              lets go) and cooldownMs have passed since the last move; then
 *              ready again at once (M2.5: both hands kept their grip, so no
 *              new wait to be quiet, and turns can follow one another fast).
 *              A twist that goes on, the same way, to doubleDegrees within
 *              maxDoubleMs of its start makes the move a half turn (R2).
 *
 * layerPreview says how far the layer should be shown turned while the hand
 * twists (M2.5, the live layer): it follows the wrist, springs back when a
 * twist does not count, and after a move shows only the part beyond it.
 */
import { TWIST, type TwistSettings } from './config';
import { angleBetween, inverse, mul, rotate, twistAbout, type Quat } from './quat';
import type { Point } from './types';

export type TwistPhase = 'idle' | 'arming' | 'ready' | 'twisting' | 'returning';

/** A view-relative layer turn, as the hands made it. */
export type ViewMove = 'R' | "R'";

interface Reference {
  /** The right hand relative to the left (left⁻¹ ∘ right), where the twist is measured from. */
  readonly relative: Quat;
  /** The right palm's direction in the left hand's own frame: the axis of the twist. */
  readonly axis: Point;
}

interface Sample {
  readonly t: number;
  readonly relative: Quat;
}

export interface TwistState {
  readonly phase: TwistPhase;
  /** When the phase began. */
  readonly since: number;
  readonly reference: Reference | null;
  /** The left hand at the starting point (where the twist is measured from): it must stay still. */
  readonly leftAtStart: Quat | null;
  /** The largest twist so far in this one (signed, degrees). */
  readonly peak: number;
  /** The right hand relative to the left over the last moment, for the hands' relative speed. */
  readonly recent: readonly Sample[];
  readonly lastMoveAt: number | null;
  /** When this twist started (passed startDegrees). */
  readonly startedAt: number;
  /** The way of the move this twist made (1 R, -1 R'), or 0 if it made none. */
  readonly fired: 0 | 1 | -1;
  /** This twist's move has already been made a half turn. */
  readonly doubled: boolean;
}

export const IDLE: TwistState = { phase: 'idle', since: 0, reference: null, leftAtStart: null, peak: 0, recent: [], lastMoveAt: null, startedAt: 0, fired: 0, doubled: false };

/** What the detector sees in a frame, for the lab page and the log. */
export interface TwistFeatures {
  /** The right hand's twist since the starting point, about its palm (degrees; + is R). */
  readonly twist: number;
  /** Its turn other than about its palm (degrees). */
  readonly swing: number;
  /** How far the left hand has turned since the starting point (degrees). */
  readonly otherMoved: number;
  /** How fast the hands turn relative to each other (degrees per second). */
  readonly relativeSpeed: number;
}

/** A twist that counted, or one that did not and why. */
export interface TwistOutcome {
  readonly t: number;
  /** The move made, or null if the twist did not count. */
  readonly move: ViewMove | null;
  /** The twist went on to a half turn: the move just made becomes R2 (the move is the one it doubles). */
  readonly double?: boolean;
  /** Why not, in words. */
  readonly reason: string | null;
  /** The largest twist (signed degrees), its swing and the other hand's turn at the end, and how long it took from its start. */
  readonly peak: number;
  readonly swing: number;
  readonly otherMoved: number;
  readonly ms: number;
}

export interface TwistInput {
  readonly t: number;
  /** Each hand's own frame (grip.ts), while it grips steadily; null otherwise. */
  readonly left: Quat | null;
  readonly right: Quat | null;
}

const DEGREE = Math.PI / 180;
const X: Point = { x: 1, y: 0, z: 0 };
/** The window for the hands' relative speed: long enough to even out shake, short against a twist (0.2 to 0.6 s). */
const SPEED_WINDOW_MS = 200;

function referenceOf(relative: Quat): Reference {
  // handRotation's first axis is the palm's direction.
  return { relative, axis: rotate(relative, X) };
}

/** Degrees the turn from `from` to `to` makes. */
const degreesBetween = (from: Quat, to: Quat) => angleBetween(from, to) / DEGREE;

/**
 * One more frame. Returns the new state, what was seen, and, when a twist
 * ends (counted or not), its outcome.
 */
export function stepTwist(
  state: TwistState,
  input: TwistInput,
  settings: TwistSettings = TWIST,
): { readonly state: TwistState; readonly features: TwistFeatures | null; readonly outcome: TwistOutcome | null } {
  const { t, left, right } = input;
  if (!left || !right) {
    // A hand let go (or is out of view): everything starts again; a twist under way does not count.
    const outcome: TwistOutcome | null =
      state.phase === 'twisting'
        ? { t, move: null, reason: 'a hand let go during the twist', peak: state.peak, swing: 0, otherMoved: 0, ms: t - state.since }
        : null;
    return { state: { ...IDLE, lastMoveAt: state.lastMoveAt }, features: null, outcome };
  }

  const relative = mul(inverse(left), right);
  const recent = [...state.recent.filter((s) => t - s.t <= SPEED_WINDOW_MS), { t, relative }];
  const oldest = recent[0];
  const relativeSpeed = t > oldest.t ? degreesBetween(oldest.relative, relative) / ((t - oldest.t) / 1000) : 0;
  const quiet = relativeSpeed < settings.quietSpeed;
  const cooled = state.lastMoveAt === null || t - state.lastMoveAt >= settings.cooldownMs;

  const measure = (reference: Reference, leftAtStart: Quat | null): TwistFeatures => {
    const split = twistAbout(mul(relative, inverse(reference.relative)), reference.axis);
    return { twist: split.twist / DEGREE, swing: split.swing / DEGREE, otherMoved: leftAtStart ? degreesBetween(leftAtStart, left) : 0, relativeSpeed };
  };
  const next = (patch: Partial<TwistState>): TwistState => ({ ...state, recent, ...patch });

  switch (state.phase) {
    case 'idle':
      return { state: next({ phase: 'arming', since: t, reference: null, leftAtStart: null, peak: 0 }), features: null, outcome: null };

    case 'arming': {
      if (!quiet) return { state: next({ since: t }), features: null, outcome: null };
      if (t - state.since < settings.armMs || !cooled) return { state: next({}), features: null, outcome: null };
      return { state: next({ phase: 'ready', since: t, reference: referenceOf(relative), leftAtStart: left }), features: measure(referenceOf(relative), left), outcome: null };
    }

    case 'ready': {
      const reference = state.reference!;
      const seen = measure(reference, state.leftAtStart);
      if (Math.abs(seen.twist) >= settings.startDegrees) {
        return { state: next({ phase: 'twisting', since: t, startedAt: t, peak: seen.twist, fired: 0, doubled: false }), features: seen, outcome: null };
      }
      // Quiet: the starting point follows the hands, so that slow drift never adds up.
      if (quiet) return { state: next({ reference: referenceOf(relative), leftAtStart: left }), features: { ...seen, twist: 0, swing: 0, otherMoved: 0 }, outcome: null };
      return { state: next({}), features: seen, outcome: null };
    }

    case 'twisting': {
      const seen = measure(state.reference!, state.leftAtStart);
      const peak = Math.abs(seen.twist) > Math.abs(state.peak) ? seen.twist : state.peak;
      const ms = t - state.since;
      const end = (move: ViewMove | null, reason: string | null): { state: TwistState; features: TwistFeatures; outcome: TwistOutcome } => ({
        state: next({ phase: 'returning', since: t, peak, lastMoveAt: move ? t : state.lastMoveAt, fired: move === 'R' ? 1 : move ? -1 : 0, doubled: false }),
        features: seen,
        outcome: { t, move, reason, peak, swing: seen.swing, otherMoved: seen.otherMoved, ms },
      });
      if (seen.otherMoved > settings.otherMaxDegrees) return end(null, 'the other hand moved');
      if (seen.swing > settings.swingMaxDegrees) return end(null, 'the hand turned the wrong way (not about its palm)');
      if (Math.abs(seen.twist) >= settings.twistDegrees) {
        if (ms > settings.maxTwistMs) return end(null, 'too slow');
        if (seen.otherMoved > settings.otherShare * Math.abs(seen.twist)) return end(null, 'the other hand moved');
        return end(seen.twist > 0 ? 'R' : "R'", null);
      }
      if (ms > settings.maxTwistMs) return end(null, 'too slow');
      if (Math.abs(seen.twist) < settings.startDegrees) {
        // Came back before reaching the threshold: not a move; ready again.
        return {
          state: next({ phase: 'ready', since: t, reference: referenceOf(relative), leftAtStart: left, peak: 0 }),
          features: seen,
          outcome: { t, move: null, reason: 'not far enough', peak, swing: seen.swing, otherMoved: seen.otherMoved, ms },
        };
      }
      return { state: next({ peak }), features: seen, outcome: null };
    }

    case 'returning': {
      const seen = measure(state.reference!, null);
      // Going on the same way, far and fast enough: a half turn.
      if (state.fired !== 0 && !state.doubled && seen.twist * state.fired >= settings.doubleDegrees && t - state.startedAt <= settings.maxDoubleMs) {
        const move: ViewMove = state.fired > 0 ? 'R' : "R'";
        return {
          state: next({ doubled: true, lastMoveAt: t, peak: seen.twist }),
          features: seen,
          outcome: { t, move, double: true, reason: null, peak: seen.twist, swing: seen.swing, otherMoved: 0, ms: t - state.startedAt },
        };
      }
      if (Math.abs(seen.twist) <= settings.returnDegrees && cooled) {
        // Back, with both hands still gripping: ready for the next at once, measured from the same starting point.
        return { state: next({ phase: 'ready', since: t, leftAtStart: left, peak: 0, fired: 0, doubled: false }), features: seen, outcome: null };
      }
      return { state: next({}), features: seen, outcome: null };
    }
  }
}

/** Below this the layer is not shown turned, so that shake does not wobble it (degrees). */
export const PREVIEW_MIN_DEGREES = 8;

/**
 * How far to show the right layer turned, in degrees, beyond the moves
 * already made (+ the way of R), while the hand twists: following the wrist
 * from PREVIEW_MIN_DEGREES; nothing (so it springs back) once a twist ends
 * without a move; after a move, only the part beyond its quarter turn, until
 * the hand comes back.
 */
export function layerPreview(state: TwistState, features: TwistFeatures | null): number {
  if (!features) return 0;
  const shown = (degrees: number) => (Math.abs(degrees) >= PREVIEW_MIN_DEGREES ? degrees : 0);
  switch (state.phase) {
    case 'ready':
    case 'twisting':
      return shown(features.twist);
    case 'returning': {
      if (state.fired === 0) return 0;
      const beyond = features.twist * state.fired - (state.doubled ? 180 : 90);
      return beyond > 0 ? state.fired * shown(beyond) : 0;
    }
    default:
      return 0;
  }
}
