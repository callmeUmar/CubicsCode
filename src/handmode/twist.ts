/**
 * Layer turns from the layer hand's wrist (hand roles, M2.5): while the layer
 * hand is on the cube (its middle, ring and little fingers curled), rolling
 * its wrist past a threshold turns the layer on the right: rolling the top of
 * the hand away from the user (towards the screen) is R, towards the user R';
 * on to about 180 degrees, R2. Pure. It says which view-relative move was
 * made; moves.ts turns that into the engine's move, and the page makes it
 * through the same entry point as the mouse and the keyboard.
 *
 * The roll is the hand's own turn since a starting point, about the user's
 * left-right axis (the camera's x): whatever way the hand is held, "top away"
 * is a turn about that axis. (M2 measured a twist of the right hand relative
 * to the left, about the right palm's own direction; on the owner's camera it
 * made no move at all.) The other hand plays no part: it turns the cube.
 *
 * The steps, with their protections (precision first: a false move is worse
 * than a missed one):
 *
 *   idle       the layer hand is not on the cube
 *   arming     it is: it must stay quiet for armMs first
 *   ready      waiting; while the hand is quiet the starting point follows
 *              it, so a slow drift never adds up to a roll; a slow roll as
 *              far as a move ends "too slow" (no move: the page says to twist
 *              a little quicker), unless it is the hand going back after a
 *              move
 *   twisting   it has rolled startDegrees: it must reach twistDegrees within
 *              maxTwistMs, mostly about the left-right axis (the rest of its
 *              turn at most swingMaxDegrees)
 *   returning  after a move, or a roll that did not count: no new roll until
 *              the hand has come back within returnDegrees (or left the cube)
 *              and cooldownMs have passed since the last move; then ready
 *              again at once, so turns can follow one another fast. A roll
 *              that goes on, the same way, to doubleDegrees within maxDoubleMs
 *              of its start makes the move a half turn (R2).
 *
 * layerPreview says how far the layer should be shown turned while the hand
 * rolls (the live layer): it follows the wrist, so that the layer is a quarter
 * turn round just as the move lands, springs back when a roll does not count,
 * and after a move shows only the part beyond it.
 */
import { TWIST, type TwistSettings } from './config';
import { angleBetween, inverse, mul, twistAbout, type Quat } from './quat';
import type { Point } from './types';

export type TwistPhase = 'idle' | 'arming' | 'ready' | 'twisting' | 'returning';

/** A view-relative layer turn, as the hand made it. */
export type ViewMove = 'R' | "R'";

interface Sample {
  readonly t: number;
  readonly hand: Quat;
}

export interface TwistState {
  readonly phase: TwistPhase;
  /** When the phase began. */
  readonly since: number;
  /** The hand's frame at the starting point, where the roll is measured from. */
  readonly reference: Quat | null;
  /** The largest roll so far in this one (signed, degrees). */
  readonly peak: number;
  /** The hand's frames over the last moment, for its speed. */
  readonly recent: readonly Sample[];
  readonly lastMoveAt: number | null;
  /** When this roll started (passed startDegrees). */
  readonly startedAt: number;
  /** The way of the move this roll made (1 R, -1 R'), or 0 if it made none. */
  readonly fired: 0 | 1 | -1;
  /** This roll's move has already been made a half turn. */
  readonly doubled: boolean;
  /** While ready: where the hand last stood still, and when, to tell a slow roll (null: from the hand now). */
  readonly slowFrom: Quat | null;
  readonly slowSince: number;
  /**
   * After a roll, until the hand keeps still: it is most likely going back to where it rests, which need not be where
   * the roll was measured from, so the live layer is not shown (layerPreview), not even if that starts a roll.
   */
  readonly settling: boolean;
}

export const IDLE: TwistState = {
  phase: 'idle',
  since: 0,
  reference: null,
  peak: 0,
  recent: [],
  lastMoveAt: null,
  startedAt: 0,
  fired: 0,
  doubled: false,
  slowFrom: null,
  slowSince: 0,
  settling: false,
};

/** Why a roll did not count when it was too slow (the page turns it into a hint). */
export const TOO_SLOW = 'too slow';
/** The same, so soon after a move that it is most likely the hand going back (no hint). */
export const TOO_SLOW_AFTER_MOVE = 'too slow, just after a move';
/** Below this the hand counts as standing still (degrees per second; shake reads up to about 25). */
export const STILL_SPEED = 30;
/**
 * No word of a slow roll this soon after a move (ms): the hand going back slowly after one is not a failed twist (on the
 * owner's recordings, most slow rolls came one to three seconds after a move).
 */
export const NO_HINT_AFTER_MOVE_MS = 3000;

/** What the detector sees in a frame, for the lab page and the log. */
export interface TwistFeatures {
  /** The hand's roll since the starting point, about the left-right axis (degrees; + is R, top away). */
  readonly twist: number;
  /** The rest of its turn (degrees). */
  readonly swing: number;
  /** How fast the hand turns (degrees per second). */
  readonly speed: number;
}

/** A roll that counted, or one that did not and why. */
export interface TwistOutcome {
  readonly t: number;
  /** The move made, or null if the roll did not count. */
  readonly move: ViewMove | null;
  /** The roll went on to a half turn: the move just made becomes R2 (the move is the one it doubles). */
  readonly double?: boolean;
  /** Why not, in words. */
  readonly reason: string | null;
  /** The largest roll (signed degrees), the rest of the turn at the end, and how long it took from its start. */
  readonly peak: number;
  readonly swing: number;
  readonly ms: number;
}

export interface TwistInput {
  readonly t: number;
  /** The layer hand's own frame (grip.ts) while it is steadily on the cube; null otherwise. */
  readonly hand: Quat | null;
}

const DEGREE = Math.PI / 180;
/** The user's left-right axis, in the camera's coordinates: "top of the hand away" turns about it. */
const ACROSS: Point = { x: 1, y: 0, z: 0 };
/** The window for the hand's speed: long enough to even out shake, short against a roll (0.2 to 0.6 s). */
const SPEED_WINDOW_MS = 200;

/** Degrees the turn from `from` to `to` makes. */
const degreesBetween = (from: Quat, to: Quat) => angleBetween(from, to) / DEGREE;

/**
 * One more frame. Returns the new state, what was seen, and, when a roll
 * ends (counted or not) or goes on to a half turn, its outcome.
 */
export function stepTwist(
  state: TwistState,
  input: TwistInput,
  settings: TwistSettings = TWIST,
): { readonly state: TwistState; readonly features: TwistFeatures | null; readonly outcome: TwistOutcome | null } {
  const { t, hand } = input;
  if (!hand) {
    // The hand left the cube (or the picture): everything starts again; a roll under way does not count.
    const outcome: TwistOutcome | null =
      state.phase === 'twisting' ? { t, move: null, reason: 'the hand left the cube during the roll', peak: state.peak, swing: 0, ms: t - state.since } : null;
    return { state: { ...IDLE, lastMoveAt: state.lastMoveAt }, features: null, outcome };
  }

  const recent = [...state.recent.filter((s) => t - s.t <= SPEED_WINDOW_MS), { t, hand }];
  const oldest = recent[0];
  const speed = t > oldest.t ? degreesBetween(oldest.hand, hand) / ((t - oldest.t) / 1000) : 0;
  const quiet = speed < settings.quietSpeed;
  const cooled = state.lastMoveAt === null || t - state.lastMoveAt >= settings.cooldownMs;

  const measure = (reference: Quat): TwistFeatures => {
    // The hand's turn since the starting point, in the camera's coordinates, split about the left-right axis.
    const split = twistAbout(mul(hand, inverse(reference)), ACROSS);
    return { twist: split.twist / DEGREE, swing: split.swing / DEGREE, speed };
  };
  const next = (patch: Partial<TwistState>): TwistState => ({ ...state, recent, ...patch });

  switch (state.phase) {
    case 'idle':
      return { state: next({ phase: 'arming', since: t, reference: null, peak: 0 }), features: null, outcome: null };

    case 'arming': {
      if (!quiet) return { state: next({ since: t }), features: null, outcome: null };
      if (t - state.since < settings.armMs || !cooled) return { state: next({}), features: null, outcome: null };
      return { state: next({ phase: 'ready', since: t, reference: hand }), features: measure(hand), outcome: null };
    }

    case 'ready': {
      const seen = measure(state.reference!);
      if (Math.abs(seen.twist) >= settings.startDegrees) {
        return {
          state: next({ phase: 'twisting', since: t, startedAt: t, peak: seen.twist, fired: 0, doubled: false, slowFrom: null }),
          features: seen,
          outcome: null,
        };
      }
      // Quiet: the starting point follows the hand, so that slow drift never adds up.
      if (quiet) {
        // But a slow roll, mostly about the axis, as far as a move would be: it says so (once), so that the user knows why nothing happened.
        const justMoved = state.lastMoveAt !== null && t - state.lastMoveAt < NO_HINT_AFTER_MOVE_MS;
        const still = speed < STILL_SPEED || justMoved;
        const settled = speed < STILL_SPEED ? { settling: false } : {};
        const from = still ? hand : (state.slowFrom ?? hand);
        const fromSince = still || !state.slowFrom ? t : state.slowSince;
        const slow = twistAbout(mul(hand, inverse(from)), ACROSS);
        const slowTwist = slow.twist / DEGREE;
        if (Math.abs(slowTwist) >= settings.twistDegrees && slow.swing / DEGREE < Math.abs(slowTwist)) {
          return {
            state: next({ reference: hand, slowFrom: hand, slowSince: t, ...settled }),
            features: { ...seen, twist: 0, swing: 0 },
            outcome: { t, move: null, reason: TOO_SLOW, peak: slowTwist, swing: slow.swing / DEGREE, ms: t - fromSince },
          };
        }
        return { state: next({ reference: hand, slowFrom: from, slowSince: fromSince, ...settled }), features: { ...seen, twist: 0, swing: 0 }, outcome: null };
      }
      return { state: next({}), features: seen, outcome: null };
    }

    case 'twisting': {
      const seen = measure(state.reference!);
      const peak = Math.abs(seen.twist) > Math.abs(state.peak) ? seen.twist : state.peak;
      const ms = t - state.since;
      const tooSlow = state.lastMoveAt !== null && t - state.lastMoveAt < NO_HINT_AFTER_MOVE_MS ? TOO_SLOW_AFTER_MOVE : TOO_SLOW;
      const end = (move: ViewMove | null, reason: string | null): { state: TwistState; features: TwistFeatures; outcome: TwistOutcome } => ({
        state: next({ phase: 'returning', since: t, peak, lastMoveAt: move ? t : state.lastMoveAt, fired: move === 'R' ? 1 : move ? -1 : 0, doubled: false }),
        features: seen,
        outcome: { t, move, reason, peak, swing: seen.swing, ms },
      });
      if (seen.swing > settings.swingMaxDegrees) return end(null, 'the hand turned the wrong way (not a roll of the wrist)');
      if (Math.abs(seen.twist) >= settings.twistDegrees) {
        if (ms > settings.maxTwistMs) return end(null, tooSlow);
        return end(seen.twist > 0 ? 'R' : "R'", null);
      }
      if (ms > settings.maxTwistMs) return end(null, tooSlow);
      if (Math.abs(seen.twist) < settings.startDegrees) {
        // Came back before reaching the threshold: not a move; ready again.
        return {
          state: next({ phase: 'ready', since: t, reference: hand, peak: 0, settling: true }),
          features: seen,
          outcome: { t, move: null, reason: 'not far enough', peak, swing: seen.swing, ms },
        };
      }
      return { state: next({ peak }), features: seen, outcome: null };
    }

    case 'returning': {
      const seen = measure(state.reference!);
      // Going on the same way, far and fast enough: a half turn.
      if (state.fired !== 0 && !state.doubled && seen.twist * state.fired >= settings.doubleDegrees && t - state.startedAt <= settings.maxDoubleMs) {
        const move: ViewMove = state.fired > 0 ? 'R' : "R'";
        return {
          state: next({ doubled: true, lastMoveAt: t, peak: seen.twist }),
          features: seen,
          outcome: { t, move, double: true, reason: null, peak: seen.twist, swing: seen.swing, ms: t - state.startedAt },
        };
      }
      if (Math.abs(seen.twist) <= settings.returnDegrees && cooled) {
        // Back, still on the cube: ready for the next at once, measured from the same starting point (so that turns can
        // follow one another). But after a roll that made no move, with the hand standing still here, from here: a hand
        // resting between startDegrees and returnDegrees from the old one would otherwise start a roll again at once,
        // over and over (and, 3 s after a move, say "too slow" each time).
        const reference = state.fired === 0 && speed < STILL_SPEED ? hand : state.reference;
        return { state: next({ phase: 'ready', since: t, reference, peak: 0, fired: 0, doubled: false, settling: true }), features: seen, outcome: null };
      }
      return { state: next({}), features: seen, outcome: null };
    }
  }
}

/** Below this the layer is not shown turned, so that shake does not wobble it (degrees). */
export const PREVIEW_MIN_DEGREES = 8;

/**
 * How far to show the right layer turned, in degrees, beyond the moves
 * already made (+ the way of R), while the hand rolls: following the wrist
 * from PREVIEW_MIN_DEGREES (measured), scaled so that the layer is a quarter
 * turn round when the roll reaches twistDegrees, where the move lands (the
 * roll measured is less than the wrist's own, so this is about the wrist's
 * angle); nothing (so it springs back) once a roll ends without a move, nor
 * after a roll until the hand has kept still (it is going back to rest).
 * After a quarter turn, nothing while the hand goes on as an ordinary roll
 * does, then from halfway to doubleDegrees on, the second quarter, so that the
 * layer is a half turn round just as the half turn lands; after a half turn,
 * nothing more.
 */
export function layerPreview(state: TwistState, features: TwistFeatures | null, settings: TwistSettings = TWIST): number {
  if (!features || Math.abs(features.twist) < PREVIEW_MIN_DEGREES) return 0;
  const turned = (features.twist * 90) / settings.twistDegrees;
  const upTo = (degrees: number, most: number) => Math.max(-most, Math.min(most, degrees));
  switch (state.phase) {
    case 'ready':
    case 'twisting':
      // Just after a roll, the hand going back to rest is not shown, even when it goes past the starting point far enough
      // to start a roll the other way (until it keeps still).
      return state.settling ? 0 : upTo(turned, 90);
    case 'returning': {
      if (state.fired === 0 || state.doubled) return 0;
      const halfway = (settings.twistDegrees + settings.doubleDegrees) / 2;
      const beyond = ((features.twist * state.fired - halfway) * 90) / (settings.doubleDegrees - halfway);
      return beyond > 0 ? state.fired * upTo(beyond, 90) : 0;
    }
    default:
      return 0;
  }
}
