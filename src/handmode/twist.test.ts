import { describe, expect, it } from 'vitest';
import { TWIST } from './config';
import { handRotation } from './grip';
import { IMAGE, NO_TURN, aboutX, aboutY, aboutZ, compose, syntheticHand, type Matrix } from './testing/syntheticHands';
import { IDLE, PREVIEW_MIN_DEGREES, TOO_SLOW, layerPreview, stepTwist, type TwistFeatures, type TwistOutcome, type TwistState } from './twist';

const FRAME = 1000 / 30;
/** The right hand on the cube's right face (palm to the left), first turned by `base` (how the user holds it), then by `turn`. */
const handFrame = (turn: Matrix, base: Matrix = NO_TURN) =>
  handRotation(syntheticHand({ side: 'Right', at: { x: 0.38, y: 0.6 }, turn: compose(turn, compose(base, aboutY(-90))), curl: 0.8 }), IMAGE.width, IMAGE.height)!;

/** Each frame: the layer hand's turn (camera coordinates, from where it was put on the cube), or null for not on the cube. */
type Step = Matrix | null;

function run(steps: readonly Step[], settings = TWIST, base: Matrix = NO_TURN) {
  let state: TwistState = IDLE;
  const outcomes: TwistOutcome[] = [];
  const phases: string[] = [];
  steps.forEach((turn, i) => {
    const result = stepTwist(state, { t: i * FRAME, hand: turn ? handFrame(turn, base) : null }, settings);
    state = result.state;
    phases.push(state.phase);
    if (result.outcome) outcomes.push(result.outcome);
  });
  return { outcomes, moves: outcomes.filter((o) => o.move).map((o) => o.move), phases, state };
}

/**
 * The defaults before they were tuned on recorded hands (2026-12-06), which some rules were first tested with: quiet below
 * 60 degrees a second for 100 ms, a roll from 15 counting at 60, at most 50 off its axis. The tuned defaults (quiet below
 * 180, no wait, in effect no off-axis limit) take the slow start of a roll as the hand resting, which hides those rules.
 */
const QUIET_60 = { ...TWIST, armMs: 100, quietSpeed: 60, startDegrees: 15, twistDegrees: 60, swingMaxDegrees: 50 };

const still = (n: number, turn: Matrix = NO_TURN): Step[] => Array.from({ length: n }, () => turn);
const ease = (p: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, p)));
/** The hand rolling about the user's left-right axis (the camera's x) from `from` to `to` degrees over n frames, eased; `extra` turns it besides. */
const roll = (from: number, to: number, n: number, extra: (k: number) => Matrix = () => NO_TURN): Step[] =>
  Array.from({ length: n }, (_, k) => compose(extra(k), aboutX(from + (to - from) * ease((k + 1) / n))));

describe('layer turns from a roll of the layer hand\'s wrist (hand roles)', () => {
  it('rolling the top of the hand away from you (towards the screen) is R; towards you, R\'', () => {
    expect(run([...still(12), ...roll(0, 90, 9), ...still(5, aboutX(90))]).moves).toEqual(['R']);
    expect(run([...still(12), ...roll(0, -90, 9), ...still(5, aboutX(-90))]).moves).toEqual(["R'"]);
  });

  it('whatever way the hand is held on the cube, the roll is about the user\'s left-right axis', () => {
    // Palm tilted down, turned towards the camera, or leaning: the same roll of the wrist is the same move.
    for (const base of [aboutX(-30), aboutY(40), aboutZ(35), compose(aboutZ(-25), aboutY(-30))]) {
      expect(run([...still(12), ...roll(0, 90, 9), ...still(5, aboutX(90))], TWIST, base).moves).toEqual(['R']);
      expect(run([...still(12), ...roll(0, -90, 9), ...still(5, aboutX(-90))], TWIST, base).moves).toEqual(["R'"]);
    }
  });

  it('fires once, as the roll passes the threshold, with the roll\'s values', () => {
    const { outcomes } = run([...still(12), ...roll(0, 90, 9), ...still(5, aboutX(90))]);
    expect(outcomes).toHaveLength(1);
    expect(outcomes[0].peak).toBeGreaterThanOrEqual(TWIST.twistDegrees);
    expect(outcomes[0].peak).toBeLessThan(90);
    expect(outcomes[0].swing).toBeLessThan(1);
    expect(outcomes[0].ms).toBeLessThanOrEqual(TWIST.maxTwistMs);
  });

  it('the hand coming back is never a second move; once back, the next roll counts', () => {
    const back = [...still(12), ...roll(0, 90, 9), ...still(3, aboutX(90)), ...roll(90, 0, 9), ...still(12)];
    expect(run(back).moves).toEqual(['R']);
    expect(run([...back, ...roll(0, 90, 9), ...still(3, aboutX(90))]).moves).toEqual(['R', 'R']);
    expect(run([...back, ...roll(0, -90, 9), ...still(3, aboutX(-90))]).moves).toEqual(['R', "R'"]);
  });

  it('a hand that comes to rest between the start of a roll and "back" is not taken for roll after roll', () => {
    // After an R, the hand comes to rest somewhere short of, or past, where it started. Where that is between the start
    // of a roll (20) and "back" (25) from where the R was measured, it once started a roll again every 0.6 s, for good
    // (and 3 s after the move, said "too slow" each time). Now at most one, ended as too slow just after the move.
    const settings = { ...TWIST, startDegrees: 20, returnDegrees: 25 };
    for (let rest = -16; rest <= 16; rest += 2) {
      const { outcomes } = run([...still(12), ...roll(0, 90, 6), ...still(3, aboutX(90)), ...roll(90, rest, 9), ...still(180, aboutX(rest))], settings);
      expect(outcomes.filter((o) => o.move).map((o) => o.move), `resting at ${rest}`).toEqual(['R']);
      expect(outcomes.filter((o) => !o.move).length, `resting at ${rest}`).toBeLessThanOrEqual(1);
      expect(outcomes.map((o) => o.reason), `resting at ${rest}`).not.toContain(TOO_SLOW);
    }
  });

  it('a roll that does not go far enough is no move', () => {
    const { moves, outcomes } = run([...still(12), ...roll(0, 45, 6), ...roll(45, 0, 6), ...still(5)]);
    expect(moves).toEqual([]);
    expect(outcomes.map((o) => o.reason)).toEqual(['not far enough']);
  });

  it('a roll that is too slow is no move, and must come back before the next', () => {
    // 90 degrees in a second, eased: from 15 to 60 degrees takes about a third of it, more than allowed here.
    const { moves, outcomes } = run([...still(12), ...roll(0, 90, 30), ...still(5, aboutX(90))], { ...TWIST, maxTwistMs: 250 });
    expect(moves).toEqual([]);
    expect(outcomes.map((o) => o.reason)).toEqual(['too slow']);
  });

  it('a slow drift never adds up to a roll, however far it goes', () => {
    // 90 degrees in 6 seconds is 15 degrees a second: the hand counts as quiet throughout, and the starting point follows.
    const { outcomes, phases } = run([...still(12), ...roll(0, 90, 180), ...still(5, aboutX(90))]);
    expect(outcomes).toEqual([]);
    expect(phases).not.toContain('twisting');
  });

  it('a turn mostly not about the left-right axis (waving, say) is no move', () => {
    // 70 degrees of roll with 60 about the up-down axis: no move with the defaults (whose off-axis limit is in effect off)...
    const waving = [...still(12), ...roll(0, 70, 9, (k) => aboutY((60 * (k + 1)) / 9)), ...still(5)];
    expect(run(waving).moves).toEqual([]);
    // ...and with an off-axis limit set, refused for being far off its axis.
    const { moves, outcomes } = run(waving, QUIET_60);
    expect(moves).toEqual([]);
    expect(outcomes[0]?.reason).toMatch(/wrong way/);
    // Turning only about the up-down axis, or only about the axis to the screen, never even starts a roll.
    for (const about of [aboutY, aboutZ]) {
      const sideways = run([...still(12), ...Array.from({ length: 9 }, (_, k): Step => about((70 * (k + 1)) / 9)), ...still(5, about(70))]);
      expect(sideways.outcomes).toEqual([]);
    }
  });

  it('an untidy roll, turning a little off its axis as a real wrist does, still counts', () => {
    const untidy = (k: number) => compose(aboutY((25 * (k + 1)) / 9), aboutZ((-15 * (k + 1)) / 9));
    const counted = run([...still(12), ...roll(0, 90, 9, untidy), ...still(5, compose(untidy(8), aboutX(90)))]);
    expect(counted.moves).toEqual(['R']);
    expect(counted.outcomes[0].swing).toBeGreaterThan(15);
    // How far off the axis a roll may turn is a setting (calibration sets it from the user's own rolls).
    expect(run([...still(12), ...roll(0, 90, 9, untidy), ...still(5)], { ...TWIST, swingMaxDegrees: 15 }).moves).toEqual([]);
  });

  it('the hand leaving the cube during a roll ends it with no move; back on the cube, it must be quiet first', () => {
    const steps: Step[] = [...still(12), ...roll(0, 40, 4), null, null];
    const { moves, outcomes, state } = run(steps, QUIET_60);
    expect(moves).toEqual([]);
    expect(outcomes.map((o) => o.reason)).toEqual(['the hand left the cube during the roll']);
    expect(state.phase).toBe('idle');
    // Back on the cube already turned, and rolling at once: not armed yet, so no move.
    expect(run([...steps, ...roll(40, 100, 5), ...still(3, aboutX(100))], QUIET_60).moves).toEqual([]);
  });

  it('no move within the cooldown, even if the hand comes back and rolls again at once', () => {
    // R, back in 0.1 s, and R again at once: the second roll passes 60 degrees about 0.3 s after the first.
    const quick: Step[] = [...still(12), ...roll(0, 90, 6), ...roll(90, 0, 3), ...roll(0, 90, 6), ...still(5, aboutX(90))];
    expect(run(quick, { ...TWIST, cooldownMs: 400 }).moves).toEqual(['R']);
    expect(run(quick, { ...TWIST, cooldownMs: 0 }).moves).toEqual(['R', 'R']);
  });

  it('turns in a row: once the hand is back, the next roll counts at once, with no new wait while it stays on the cube', () => {
    const quick: Step[] = [...still(12), ...roll(0, 90, 6), ...roll(90, 0, 3), ...roll(0, 90, 6), ...still(5, aboutX(90))];
    expect(run(quick).moves).toEqual(['R', 'R']);
    // R, then straight on through the middle to R': one swing of the wrist, two moves.
    expect(run([...still(12), ...roll(0, 90, 6), ...roll(90, -90, 9), ...still(5, aboutX(-90))]).moves).toEqual(['R', "R'"]);
  });

  it('a roll on, the same way, to about 180 degrees is one half turn: R2', () => {
    const { outcomes } = run([...still(12), ...roll(0, 180, 12), ...still(5, aboutX(180))]);
    expect(outcomes.map((o) => [o.move, o.double ?? false])).toEqual([
      ['R', false],
      ['R', true],
    ]);
    expect(run([...still(12), ...roll(0, -180, 12), ...still(5, aboutX(-180))]).outcomes.map((o) => [o.move, o.double ?? false])).toEqual([
      ["R'", false],
      ["R'", true],
    ]);
    // 120 degrees is still a plain R; and a half turn made too slowly stays one.
    expect(run([...still(12), ...roll(0, 120, 9), ...still(5, aboutX(120))]).outcomes.map((o) => o.double ?? false)).toEqual([false]);
    expect(run([...still(12), ...roll(0, 180, 12), ...still(5, aboutX(180))], { ...QUIET_60, maxDoubleMs: 200 }).outcomes.map((o) => o.double ?? false)).toEqual([false]);
  });

  it('a hand still settling as it comes onto the cube is not quiet, so it cannot start a roll', () => {
    const steps: Step[] = [...Array.from({ length: 6 }, (_, k): Step => aboutX(10 * (k + 1))), ...still(20, aboutX(60))];
    const { outcomes, phases } = run(steps);
    expect(outcomes).toEqual([]);
    expect(phases).not.toContain('twisting');
  });

  it('a roll that only passes the threshold after the time limit is no move', () => {
    // Past the start at once, then a frame to each of 30, 45, 55 and 70 degrees: the threshold is passed 133 ms in, on the
    // first frame past a limit of 110 ms.
    const steps: Step[] = [...still(12), ...[20, 30, 45, 55, 70].map((d): Step => aboutX(d)), ...still(5, aboutX(70))];
    expect(run(steps, { ...QUIET_60, maxTwistMs: 110 }).outcomes.map((o) => o.reason)).toEqual(['too slow']);
    expect(run(steps, { ...QUIET_60, maxTwistMs: 200 }).moves).toEqual(['R']);
  });

  it('a hand already rolling as it comes onto the cube is not a roll: it must be quiet first', () => {
    // On the cube at once, rolling steadily at 100 degrees a second for 1.2 seconds.
    const steps: Step[] = [...Array.from({ length: 36 }, (_, k): Step => aboutX((120 * (k + 1)) / 36)), ...still(5, aboutX(120))];
    const strict = run(steps, QUIET_60);
    expect(strict.outcomes).toEqual([]);
    expect(strict.phases).not.toContain('twisting');
    // With the defaults, 100 degrees a second counts as the hand at rest: no roll either, but it is a roll too slow to count.
    const { moves, outcomes, phases } = run(steps);
    expect(moves).toEqual([]);
    expect(phases).not.toContain('twisting');
    expect(outcomes.map((o) => o.reason)).toEqual([TOO_SLOW]);
  });

  it('a roll too slow to count says so once (the page asks to twist a little quicker), and makes no move', () => {
    // 90 degrees in 1.2 s (about 75 a second): slower than a roll, so the starting point follows the hand.
    const slow = run([...still(12), ...roll(0, 90, 36), ...still(30, aboutX(90))]);
    expect(slow.moves).toEqual([]);
    expect(slow.phases).not.toContain('twisting');
    expect(slow.outcomes).toHaveLength(1);
    expect(slow.outcomes[0]).toMatchObject({ move: null, reason: TOO_SLOW });
    expect(Math.abs(slow.outcomes[0].peak)).toBeGreaterThanOrEqual(TWIST.twistDegrees);
    // Either way; and a quick roll after it still counts.
    expect(run([...still(12), ...roll(0, -90, 36), ...still(10, aboutX(-90))]).outcomes.map((o) => o.reason)).toEqual([TOO_SLOW]);
    expect(run([...still(12), ...roll(0, 90, 36), ...still(10, aboutX(90)), ...roll(90, 180, 6), ...still(5, aboutX(180))]).moves).toEqual(['R']);
  });

  it('says nothing of the hand going back slowly after a move, but does of a slow roll once a few seconds have passed', () => {
    const afterMove = [...still(12), ...roll(0, 90, 6), ...still(10, aboutX(90)), ...roll(90, 0, 36), ...still(10)];
    const back = run(afterMove);
    expect(back.moves).toEqual(['R']);
    expect(back.outcomes.filter((o) => o.reason === TOO_SLOW)).toEqual([]);
    // Nor of the hand going back too slowly for a roll after a move (an R, and back in 0.8 s, past the start of a roll).
    const backRoll = run([...still(12), ...roll(0, 90, 6), ...still(10, aboutX(90)), ...roll(90, 40, 24), ...still(10, aboutX(40))], QUIET_60);
    expect(backRoll.moves).toEqual(['R']);
    expect(backRoll.outcomes.map((o) => o.reason)).not.toContain(TOO_SLOW);
    // Three seconds later, a slow roll is one again.
    const later = run([...afterMove, ...still(90), ...roll(0, 90, 36), ...still(10, aboutX(90))]);
    expect(later.outcomes.filter((o) => o.reason === TOO_SLOW)).toHaveLength(1);
  });

  it('says nothing of a slow roll that stops short, a slow turn about another axis, or a hand that keeps still now and then', () => {
    expect(run([...still(12), ...roll(0, 45, 30), ...still(10, aboutX(45))]).outcomes).toEqual([]);
    const sideways = Array.from({ length: 36 }, (_, k): Step => aboutY((90 * (k + 1)) / 36));
    expect(run([...still(12), ...sideways, ...still(10, aboutY(90))]).outcomes).toEqual([]);
    // 30 degrees slowly, a still moment, 30 more: each part is short of a move.
    const steps = [...still(12), ...roll(0, 30, 15), ...still(10, aboutX(30)), ...roll(30, 60, 15), ...still(10, aboutX(60))];
    expect(run(steps).outcomes).toEqual([]);
  });
});

describe('the live layer: how far to show it turned', () => {
  const seen = (twist: number): TwistFeatures => ({ twist, swing: 0, speed: 0 });
  const at = (patch: Partial<TwistState>): TwistState => ({ ...IDLE, ...patch });

  it('follows the wrist while it rolls, from a few degrees on (shake below that leaves it still), a quarter turn round as the move lands', () => {
    const scale = 90 / TWIST.twistDegrees;
    expect(layerPreview(at({ phase: 'ready' }), seen(PREVIEW_MIN_DEGREES - 1))).toBe(0);
    expect(layerPreview(at({ phase: 'ready' }), seen(12))).toBeCloseTo(12 * scale);
    expect(layerPreview(at({ phase: 'twisting' }), seen(30))).toBeCloseTo(30 * scale);
    expect(layerPreview(at({ phase: 'twisting' }), seen(-30))).toBeCloseTo(-30 * scale);
    expect(layerPreview(at({ phase: 'twisting' }), seen(TWIST.twistDegrees))).toBeCloseTo(90);
    expect(layerPreview(at({ phase: 'twisting' }), seen(TWIST.twistDegrees + 30))).toBe(90);
    // With other settings, the same: a quarter turn where those settings make the move.
    expect(layerPreview(at({ phase: 'twisting' }), seen(30), { ...TWIST, twistDegrees: 60 })).toBeCloseTo(45);
  });

  it('after a move: still while the hand goes on as a roll does, then the second quarter, a half turn as the half turn lands', () => {
    const halfway = (TWIST.twistDegrees + TWIST.doubleDegrees) / 2;
    expect(layerPreview(at({ phase: 'returning', fired: 1 }), seen(TWIST.twistDegrees + 15))).toBe(0);
    expect(layerPreview(at({ phase: 'returning', fired: 1 }), seen(halfway))).toBe(0);
    expect(layerPreview(at({ phase: 'returning', fired: 1 }), seen((halfway + TWIST.doubleDegrees) / 2))).toBeCloseTo(45);
    expect(layerPreview(at({ phase: 'returning', fired: -1 }), seen(-(halfway + TWIST.doubleDegrees) / 2))).toBeCloseTo(-45);
    expect(layerPreview(at({ phase: 'returning', fired: 1 }), seen(TWIST.doubleDegrees + 20))).toBe(90);
    expect(layerPreview(at({ phase: 'returning', fired: 1, doubled: true }), seen(200))).toBe(0);
    expect(layerPreview(at({ phase: 'returning', fired: 1 }), seen(10))).toBe(0);
  });

  it('springs back when a roll ends without a move, and shows nothing while not rolling', () => {
    expect(layerPreview(at({ phase: 'returning', fired: 0 }), seen(45))).toBe(0);
    expect(layerPreview(at({ phase: 'arming' }), seen(45))).toBe(0);
    expect(layerPreview(at({ phase: 'ready' }), null)).toBe(0);
  });

  it('a roll short of a move, and the hand coming back from it: never shown turning the other way', () => {
    let state: TwistState = IDLE;
    const shown: number[] = [];
    const outcomes: (string | null)[] = [];
    for (const [i, turn] of [...still(12), ...roll(0, 45, 6), ...roll(45, 0, 6), ...still(5)].entries()) {
      const result = stepTwist(state, { t: i * FRAME, hand: handFrame(turn!) });
      state = result.state;
      if (result.outcome) outcomes.push(result.outcome.reason);
      shown.push(layerPreview(state, result.features));
    }
    expect(outcomes).toEqual(['not far enough']);
    expect(Math.max(...shown)).toBeGreaterThan(30);
    expect(Math.min(...shown)).toBe(0);
  });

  it('after a move, the hand going back to rest is not shown, even past where the roll was measured from, until it keeps still', () => {
    // The slow start of the roll moves the starting point on, so the hand at rest again is a little past it, the other way.
    const steps = [...still(12), ...roll(0, 90, 9), ...still(3, aboutX(90)), ...roll(90, 0, 9), ...still(30)];
    let state: TwistState = IDLE;
    const shown: number[] = [];
    let movedAt = -1;
    for (const [i, turn] of steps.entries()) {
      const result = stepTwist(state, { t: i * FRAME, hand: handFrame(turn!) });
      state = result.state;
      if (result.outcome?.move) movedAt = i;
      shown.push(layerPreview(state, result.features));
    }
    expect(movedAt).toBeGreaterThan(0);
    expect(Math.max(...shown.slice(12, movedAt))).toBeGreaterThan(40);
    expect(shown.slice(movedAt).every((x) => x === 0)).toBe(true);
    // Still: the next roll is shown again.
    expect(state.phase).toBe('ready');
    expect(state.settling).toBe(false);
    expect(layerPreview({ ...state, phase: 'ready' }, seen(15))).toBeGreaterThan(0);
  });

  it('over a whole roll: rises with the wrist, then holds at 0 once the move is made, until the next', () => {
    let state: TwistState = IDLE;
    const shown: number[] = [];
    for (const [i, turn] of [...still(12), ...roll(0, 90, 9), ...still(3, aboutX(90))].entries()) {
      const result = stepTwist(state, { t: i * FRAME, hand: handFrame(turn!) });
      state = result.state;
      shown.push(layerPreview(state, result.features));
    }
    const rolling = shown.slice(12);
    expect(Math.max(...rolling)).toBeGreaterThan(40);
    expect(Math.max(...rolling)).toBeLessThanOrEqual(90);
    expect(rolling.slice(-3)).toEqual([0, 0, 0]);
  });
});
