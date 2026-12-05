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
 *              lets go) and cooldownMs have passed since the last move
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
}

export const IDLE: TwistState = { phase: 'idle', since: 0, reference: null, leftAtStart: null, peak: 0, recent: [], lastMoveAt: null };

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
        return { state: next({ phase: 'twisting', since: t, peak: seen.twist }), features: seen, outcome: null };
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
        state: next({ phase: 'returning', since: t, peak, lastMoveAt: move ? t : state.lastMoveAt }),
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
      if (Math.abs(seen.twist) <= settings.returnDegrees && cooled) {
        return { state: next({ phase: 'arming', since: t, reference: null, leftAtStart: null, peak: 0 }), features: seen, outcome: null };
      }
      return { state: next({}), features: seen, outcome: null };
    }
  }
}
