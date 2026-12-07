import { describe, expect, it } from 'vitest';
import { TWIST } from './config';
import { handRotation } from './grip';
import { IMAGE, NO_TURN, aboutX, aboutY, aboutZ, compose, syntheticHand, type Matrix } from './testing/syntheticHands';
import { IDLE, PREVIEW_MIN_DEGREES, layerPreview, stepTwist, type TwistFeatures, type TwistOutcome, type TwistState } from './twist';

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
    // 70 degrees of roll with 60 about the up-down axis: past the threshold, but far off its axis.
    const { moves, outcomes } = run([...still(12), ...roll(0, 70, 9, (k) => aboutY((60 * (k + 1)) / 9)), ...still(5)]);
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
    const { moves, outcomes, state } = run(steps);
    expect(moves).toEqual([]);
    expect(outcomes.map((o) => o.reason)).toEqual(['the hand left the cube during the roll']);
    expect(state.phase).toBe('idle');
    // Back on the cube already turned, and rolling at once: not armed yet, so no move.
    expect(run([...steps, ...roll(40, 100, 5), ...still(3, aboutX(100))]).moves).toEqual([]);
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
    expect(run([...still(12), ...roll(0, 180, 12), ...still(5, aboutX(180))], { ...TWIST, maxDoubleMs: 200 }).outcomes.map((o) => o.double ?? false)).toEqual([false]);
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
    expect(run(steps, { ...TWIST, maxTwistMs: 110 }).outcomes.map((o) => o.reason)).toEqual(['too slow']);
    expect(run(steps, { ...TWIST, maxTwistMs: 200 }).moves).toEqual(['R']);
  });

  it('a hand already rolling as it comes onto the cube is not a roll: it must be quiet first', () => {
    // On the cube at once, rolling steadily at 100 degrees a second for 1.2 seconds.
    const steps: Step[] = [...Array.from({ length: 36 }, (_, k): Step => aboutX((120 * (k + 1)) / 36)), ...still(5, aboutX(120))];
    const { outcomes, phases } = run(steps);
    expect(outcomes).toEqual([]);
    expect(phases).not.toContain('twisting');
  });
});

describe('the live layer: how far to show it turned', () => {
  const seen = (twist: number): TwistFeatures => ({ twist, swing: 0, speed: 0 });
  const at = (patch: Partial<TwistState>): TwistState => ({ ...IDLE, ...patch });

  it('follows the wrist while it rolls, from a few degrees on (shake below that leaves it still)', () => {
    expect(layerPreview(at({ phase: 'ready' }), seen(PREVIEW_MIN_DEGREES - 1))).toBe(0);
    expect(layerPreview(at({ phase: 'ready' }), seen(12))).toBe(12);
    expect(layerPreview(at({ phase: 'twisting' }), seen(45))).toBe(45);
    expect(layerPreview(at({ phase: 'twisting' }), seen(-45))).toBe(-45);
  });

  it('after a move, shows only the part beyond its quarter (or half) turn; nothing once the hand is back', () => {
    expect(layerPreview(at({ phase: 'returning', fired: 1 }), seen(70))).toBe(0);
    expect(layerPreview(at({ phase: 'returning', fired: 1 }), seen(120))).toBe(30);
    expect(layerPreview(at({ phase: 'returning', fired: -1 }), seen(-120))).toBe(-30);
    expect(layerPreview(at({ phase: 'returning', fired: 1, doubled: true }), seen(200))).toBe(20);
    expect(layerPreview(at({ phase: 'returning', fired: 1 }), seen(10))).toBe(0);
  });

  it('springs back when a roll ends without a move, and shows nothing while not rolling', () => {
    expect(layerPreview(at({ phase: 'returning', fired: 0 }), seen(45))).toBe(0);
    expect(layerPreview(at({ phase: 'arming' }), seen(45))).toBe(0);
    expect(layerPreview(at({ phase: 'ready' }), null)).toBe(0);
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
    expect(Math.max(...rolling)).toBeLessThan(TWIST.twistDegrees);
    expect(rolling.slice(-3)).toEqual([0, 0, 0]);
  });
});
