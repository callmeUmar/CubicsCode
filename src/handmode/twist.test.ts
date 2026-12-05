import { describe, expect, it } from 'vitest';
import { TWIST } from './config';
import { handRotation } from './grip';
import { IMAGE, NO_TURN, aboutX, aboutY, aboutZ, compose, syntheticHand, type Matrix } from './testing/syntheticHands';
import { IDLE, stepTwist, type TwistOutcome, type TwistState } from './twist';

const FRAME = 1000 / 30;
const handFrame = (side: 'Left' | 'Right', turn: Matrix) =>
  handRotation(
    syntheticHand({ side, at: { x: side === 'Right' ? 0.38 : 0.62, y: 0.6 }, turn: compose(turn, aboutY(side === 'Right' ? -90 : 90)), curl: 0.8 }),
    IMAGE.width,
    IMAGE.height,
  )!;

/** Each frame: each hand's turn (camera coordinates, from where the palms face each other), or null for not gripping. */
type Step = readonly [left: Matrix | null, right: Matrix | null];

function run(steps: readonly Step[], settings = TWIST) {
  let state: TwistState = IDLE;
  const outcomes: TwistOutcome[] = [];
  const phases: string[] = [];
  steps.forEach(([l, r], i) => {
    const result = stepTwist(state, { t: i * FRAME, left: l ? handFrame('Left', l) : null, right: r ? handFrame('Right', r) : null }, settings);
    state = result.state;
    phases.push(state.phase);
    if (result.outcome) outcomes.push(result.outcome);
  });
  return { outcomes, moves: outcomes.filter((o) => o.move).map((o) => o.move), phases, state };
}

const still = (n: number, left: Matrix = NO_TURN, right: Matrix = NO_TURN): Step[] => Array.from({ length: n }, () => [left, right]);
const ease = (p: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, p)));
/** The right hand rolling about its palm (the camera's x, which its palm faces along) from `from` to `to` degrees over n frames, eased. */
const roll = (from: number, to: number, n: number, left: Matrix = NO_TURN, extra: (k: number) => Matrix = () => NO_TURN): Step[] =>
  Array.from({ length: n }, (_, k) => [left, compose(extra(k), aboutX(from + (to - from) * ease((k + 1) / n)))]);

describe('layer turns from a twist of the right hand', () => {
  it('rolling the top of the right hand away from you (towards the screen) is R; towards you, R\'', () => {
    expect(run([...still(12), ...roll(0, 90, 9), ...still(5, NO_TURN, aboutX(90))]).moves).toEqual(['R']);
    expect(run([...still(12), ...roll(0, -90, 9), ...still(5, NO_TURN, aboutX(-90))]).moves).toEqual(["R'"]);
  });

  it('fires once, as the twist passes the threshold, with the twist\'s values', () => {
    const { outcomes } = run([...still(12), ...roll(0, 90, 9), ...still(5, NO_TURN, aboutX(90))]);
    expect(outcomes).toHaveLength(1);
    expect(outcomes[0].peak).toBeGreaterThanOrEqual(TWIST.twistDegrees);
    expect(outcomes[0].peak).toBeLessThan(90);
    expect(outcomes[0].swing).toBeLessThan(1);
    expect(outcomes[0].otherMoved).toBeLessThan(1);
    expect(outcomes[0].ms).toBeLessThanOrEqual(TWIST.maxTwistMs);
  });

  it('the hand coming back is never a second move; once back and quiet, the next twist counts', () => {
    const back = [...still(12), ...roll(0, 90, 9), ...still(3, NO_TURN, aboutX(90)), ...roll(90, 0, 9), ...still(12)];
    expect(run(back).moves).toEqual(['R']);
    expect(run([...back, ...roll(0, 90, 9), ...still(3, NO_TURN, aboutX(90))]).moves).toEqual(['R', 'R']);
    expect(run([...back, ...roll(0, -90, 9), ...still(3, NO_TURN, aboutX(-90))]).moves).toEqual(['R', "R'"]);
  });

  it('a twist that does not go far enough is no move', () => {
    const { moves, outcomes } = run([...still(12), ...roll(0, 45, 6), ...roll(45, 0, 6), ...still(5)]);
    expect(moves).toEqual([]);
    expect(outcomes.map((o) => o.reason)).toEqual(['not far enough']);
  });

  it('a twist that is too slow is no move, and must come back before the next', () => {
    // 90 degrees in a second, eased: from 15 to 60 degrees takes about a third of it, more than allowed here.
    const { moves, outcomes } = run([...still(12), ...roll(0, 90, 30), ...still(5, NO_TURN, aboutX(90))], { ...TWIST, maxTwistMs: 250 });
    expect(moves).toEqual([]);
    expect(outcomes.map((o) => o.reason)).toEqual(['too slow']);
  });

  it('a slow drift never adds up to a twist, however far it goes', () => {
    // 90 degrees in 6 seconds is 15 degrees a second: the hands count as quiet throughout, and the starting point follows.
    const { outcomes, phases } = run([...still(12), ...roll(0, 90, 180), ...still(5, NO_TURN, aboutX(90))]);
    expect(outcomes).toEqual([]);
    expect(phases).not.toContain('twisting');
  });

  it('a turn mostly not about the palm (waving, say) is no move', () => {
    // 70 degrees about the palm with 50 about the up-down axis: past the threshold, but far off its axis.
    const { moves, outcomes } = run([...still(12), ...roll(0, 70, 9, NO_TURN, (k) => aboutY((50 * (k + 1)) / 9)), ...still(5)]);
    expect(moves).toEqual([]);
    expect(outcomes[0]?.reason).toMatch(/wrong way/);
    // Turning only about the up-down axis never even starts a twist.
    const sideways = run([...still(12), ...Array.from({ length: 9 }, (_, k): Step => [NO_TURN, aboutY((60 * (k + 1)) / 9)]), ...still(5, NO_TURN, aboutY(60))]);
    expect(sideways.outcomes).toEqual([]);
  });

  it('if the other hand turns during the twist, it is no move', () => {
    const steps: Step[] = [...still(12), ...Array.from({ length: 9 }, (_, k): Step => [aboutZ(-4 * (k + 1)), aboutX(90 * ease((k + 1) / 9))])];
    const { moves, outcomes } = run([...steps, ...still(5, aboutZ(-36), aboutX(90))]);
    expect(moves).toEqual([]);
    expect(outcomes[0]?.reason).toBe('the other hand moved');
  });

  it('both hands turning the cube together is never a twist', () => {
    const together = Array.from({ length: 30 }, (_, k): Step => [aboutX(4 * (k + 1)), aboutX(4 * (k + 1))]);
    const { outcomes, phases } = run([...still(12), ...together, ...still(5, aboutX(120), aboutX(120))]);
    expect(outcomes).toEqual([]);
    expect(phases).not.toContain('twisting');
  });

  it('a hand letting go during a twist ends it with no move; after gripping again, both must be quiet first', () => {
    const steps: Step[] = [...still(12), ...roll(0, 40, 4), [NO_TURN, null], [NO_TURN, null]];
    const { moves, outcomes, state } = run(steps);
    expect(moves).toEqual([]);
    expect(outcomes.map((o) => o.reason)).toEqual(['a hand let go during the twist']);
    expect(state.phase).toBe('idle');
    // Gripping again already turned, and twisting at once: not armed yet, so no move.
    expect(run([...steps, ...roll(40, 100, 5), ...still(3, NO_TURN, aboutX(100))]).moves).toEqual([]);
  });

  it('no move within the cooldown, even if the hand comes back and twists again at once', () => {
    const quick: Step[] = [...still(12), ...roll(0, 90, 6), ...roll(90, 0, 3), ...roll(0, 90, 6), ...still(5, NO_TURN, aboutX(90))];
    expect(run(quick).moves).toEqual(['R']);
    // With no cooldown, no wait to arm and no need to be quiet first, the second one would count.
    expect(run(quick, { ...TWIST, cooldownMs: 0, armMs: 0, quietSpeed: 1e6 }).moves).toEqual(['R', 'R']);
    // The cooldown alone stops it too.
    expect(run(quick, { ...TWIST, armMs: 0, quietSpeed: 1e6 }).moves).toEqual(['R']);
  });

  it('a hand still settling when both grip (a change of hands) is not quiet, so it cannot start a twist', () => {
    // The right hand is still rolling as the left grips: arming waits for quiet, and the roll is over by then.
    const steps: Step[] = [...Array.from({ length: 6 }, (_, k): Step => [NO_TURN, aboutX(10 * (k + 1))]), ...still(20, NO_TURN, aboutX(60))];
    const { outcomes, phases } = run(steps);
    expect(outcomes).toEqual([]);
    expect(phases).not.toContain('twisting');
  });

  it('a twist that only passes the threshold after the time limit is no move', () => {
    // Past the start at once, then a frame to each of 30, 45, 55 and 70 degrees: the threshold is passed 133 ms in, on the
    // first frame past a limit of 110 ms.
    const steps: Step[] = [...still(12), ...[20, 30, 45, 55, 70].map((d): Step => [NO_TURN, aboutX(d)]), ...still(5, NO_TURN, aboutX(70))];
    expect(run(steps, { ...TWIST, maxTwistMs: 110 }).outcomes.map((o) => o.reason)).toEqual(['too slow']);
    expect(run(steps, { ...TWIST, maxTwistMs: 200 }).moves).toEqual(['R']);
  });

  it('a hand already twisting when both grip is not a twist: both must be quiet first', () => {
    // Both grip at once, the right hand rolling steadily at 100 degrees a second for 1.2 seconds.
    const steps: Step[] = [...Array.from({ length: 36 }, (_, k): Step => [NO_TURN, aboutX((120 * (k + 1)) / 36)]), ...still(5, NO_TURN, aboutX(120))];
    const { outcomes, phases } = run(steps);
    expect(outcomes).toEqual([]);
    expect(phases).not.toContain('twisting');
  });
});
