import { describe, expect, it } from 'vitest';
import { NOT_HOLDING, holdProblem, measureHold, stepClutch, type ClutchState, type HoldMeasure, type NoHold } from './clutch';
import { CLUTCH } from './config';
import { dot, handNormal, palmCentre, unit } from './palm';
import { aboutX, aboutY, aboutZ, compose, holdingPoses, syntheticFrame, turnedHold } from './testing/syntheticHands';

const measure = (frame: ReturnType<typeof syntheticFrame>) => {
  const measured = measureHold(frame);
  if ('reason' in measured) throw new Error(`no measure: ${measured.reason}`);
  return measured;
};

describe('what a frame says about the hold', () => {
  it('holding a cube: palms exactly opposite, each pointing at the other hand, about two hand lengths apart', () => {
    const m = measure(syntheticFrame(0, ...holdingPoses()));
    expect(m.facing).toBeCloseTo(1, 6);
    expect(m.toward).toBeGreaterThan(0.99);
    expect(m.gap).toBeGreaterThan(1.5);
    expect(m.gap).toBeLessThan(2.5);
    expect(holdProblem(m, CLUTCH.enter)).toBeNull();
  });

  it('hands tilted 25 degrees towards the camera still hold; tilted 45, the palms no longer face each other', () => {
    expect(holdProblem(measure(syntheticFrame(0, ...holdingPoses({ tilt: 25 }))), CLUTCH.enter)).toBeNull();
    const tilted = measure(syntheticFrame(0, ...holdingPoses({ tilt: 45 })));
    // Each palm is 45 degrees off the line between the hands, so they are 90 degrees apart.
    expect(tilted.facing).toBeCloseTo(0, 6);
    expect(holdProblem(tilted, CLUTCH.enter)).toBe('Palms are not facing each other');
  });

  it('"pointing at the other hand" is the lower of the two palms\' values', () => {
    // The left hand lower than the right; the right palm aimed straight at it, the left palm level.
    const right = { side: 'Right' as const, at: { x: 0.38, y: 0.5 }, turn: compose(aboutZ(Math.atan2(0.2 * 480, 0.24 * 640) * (180 / Math.PI)), aboutY(-90)) };
    const left = { side: 'Left' as const, at: { x: 0.62, y: 0.7 }, turn: aboutY(90) };
    const frame = syntheticFrame(0, right, left);
    const m = measure(frame);
    // Each palm's own value, worked out here from the public pieces.
    const [r, l] = frame.hands;
    const [cr, cl] = [palmCentre(r, frame.width, frame.height), palmCentre(l, frame.width, frame.height)];
    const across = unit({ x: cl.x - cr.x, y: cl.y - cr.y, z: 0 })!;
    const rightValue = dot(handNormal(r, frame.width, frame.height)!, across);
    const leftValue = dot(handNormal(l, frame.width, frame.height)!, { x: -across.x, y: -across.y, z: 0 });
    expect(rightValue - leftValue).toBeGreaterThan(0.1);
    expect(m.toward).toBeCloseTo(leftValue, 9);
  });

  it('both palms towards the camera is not a hold', () => {
    const m = measure(syntheticFrame(0, { side: 'Right', at: { x: 0.38, y: 0.6 } }, { side: 'Left', at: { x: 0.62, y: 0.6 } }));
    expect(m.facing).toBeCloseTo(-1, 6);
    expect(holdProblem(m, CLUTCH.enter)).toBe('Palms are not facing each other');
  });

  it('palms facing each other with the hands crossed over point away from each other', () => {
    const m = measure(syntheticFrame(0, ...holdingPoses({ crossed: true })));
    expect(m.facing).toBeCloseTo(1, 6);
    expect(m.toward).toBeLessThan(-0.99);
    expect(holdProblem(m, CLUTCH.enter)).toBe('Palms are not pointing at each other');
  });

  it('the same hold further from the camera has the same gap, in hand lengths', () => {
    const near = measure(syntheticFrame(0, ...holdingPoses()));
    const far = measure(syntheticFrame(0, ...holdingPoses({ distance: 2 })));
    expect(far.gap).toBeCloseTo(near.gap, 9);
    expect(holdProblem(far, CLUTCH.enter)).toBeNull();
  });

  it('too close together, and too far apart', () => {
    expect(holdProblem(measure(syntheticFrame(0, ...holdingPoses({ gap: 0.06 }))), CLUTCH.enter)).toBe('Hands are too close together');
    expect(holdProblem(measure(syntheticFrame(0, ...holdingPoses({ gap: 0.8 }))), CLUTCH.enter)).toBe('Hands are too far apart');
  });

  it('unsure which hand is which', () => {
    const [right, left] = holdingPoses();
    expect(holdProblem(measure(syntheticFrame(0, { ...right, sideScore: 0.55 }, left)), CLUTCH.enter)).toBe('Not sure which hand is which');
  });

  it('no hand, one hand, or two hands taken for the same hand cannot be a hold', () => {
    const [right, left] = holdingPoses();
    expect((measureHold(syntheticFrame(0)) as NoHold).reason).toBe('No hands in view');
    expect((measureHold(syntheticFrame(0, right)) as NoHold).reason).toBe('Only one hand in view');
    expect((measureHold(syntheticFrame(0, right, { ...left, side: 'Right' })) as NoHold).reason).toBe('Both hands are taken for the same hand');
  });
});

describe("the gap's ruler while holding", () => {
  it('reports the hands\' size, and measures the gap with a given ruler instead of it', () => {
    const frame = syntheticFrame(0, ...holdingPoses());
    const own = measure(frame) as ReturnType<typeof measure> & { handSize: number };
    expect(own.handSize).toBeGreaterThan(50);
    const ruled = measureHold(frame, own.handSize * 2);
    if ('reason' in ruled) throw new Error(ruled.reason);
    expect(ruled.gap).toBeCloseTo(own.gap / 2, 9);
    expect(ruled.handSize).toBe(own.handSize);
    // Nothing else changes.
    expect({ ...ruled, gap: 0 }).toEqual({ ...own, gap: 0 });
  });

  it('a hold tipped 80 degrees reads "too far apart" by its own shortened hands, and holds by their size at the start', () => {
    const straight = measureHold(syntheticFrame(0, ...turnedHold(aboutX(0))));
    if ('reason' in straight) throw new Error(straight.reason);
    for (const tip of [80, -80]) {
      const tipped = syntheticFrame(0, ...turnedHold(aboutX(tip)));
      expect(holdProblem(measure(tipped), CLUTCH.exit)).toBe('Hands are too far apart');
      const ruled = measureHold(tipped, straight.handSize);
      if ('reason' in ruled) throw new Error(ruled.reason);
      expect(ruled.gap).toBeCloseTo(straight.gap, 1);
      expect(holdProblem(ruled, CLUTCH.exit)).toBeNull();
    }
  });
});

describe('the clutch over time', () => {
  const good: HoldMeasure = { sideScore: 0.95, facing: 0.9, toward: 0.9, gap: 2 };
  /** Between the two sets of limits: not enough to start holding, enough to keep holding. */
  const middling: HoldMeasure = { ...good, facing: 0.4 };
  const bad: HoldMeasure = { ...good, facing: 0 };
  const run = (start: ClutchState, steps: [number, HoldMeasure | NoHold][]) => steps.reduce((state, [t, m]) => stepClutch(state, m, t), start);

  it('starts holding only after the hold has lasted enterMs', () => {
    expect(CLUTCH.enterMs).toBeGreaterThan(0);
    let state = stepClutch(NOT_HOLDING, good, 1000);
    expect(state.holding).toBe(false);
    expect(state.reason).toBe('Keep still for a moment');
    state = stepClutch(state, good, 1000 + CLUTCH.enterMs - 1);
    expect(state.holding).toBe(false);
    state = stepClutch(state, good, 1000 + CLUTCH.enterMs);
    expect(state).toEqual({ holding: true, changingSince: null, reason: null });
  });

  it('a bad frame while starting begins the wait again', () => {
    const state = run(NOT_HOLDING, [
      [0, good],
      [150, bad],
      [160, good],
      [160 + CLUTCH.enterMs - 1, good],
    ]);
    expect(state.holding).toBe(false);
  });

  it('a moment of lost tracking does not drop the hold; losing it for exitMs does', () => {
    const holding = run(NOT_HOLDING, [
      [0, good],
      [CLUTCH.enterMs, good],
    ]);
    expect(holding.holding).toBe(true);
    const brief = run(holding, [
      [500, { reason: 'Only one hand in view' }],
      [500 + CLUTCH.exitMs - 1, { reason: 'Only one hand in view' }],
      [600 + CLUTCH.exitMs, good],
    ]);
    expect(brief.holding).toBe(true);
    const lost = run(holding, [
      [500, { reason: 'Only one hand in view' }],
      [500 + CLUTCH.exitMs, { reason: 'Only one hand in view' }],
    ]);
    expect(lost).toEqual({ holding: false, changingSince: null, reason: 'Only one hand in view' });
  });

  it('a hold that is only middling neither starts nor stops: the two sets of limits keep it from flickering', () => {
    expect(holdProblem(middling, CLUTCH.enter)).not.toBeNull();
    expect(holdProblem(middling, CLUTCH.exit)).toBeNull();
    const notStarted = run(NOT_HOLDING, Array.from({ length: 20 }, (_, i) => [i * 50, middling] as [number, HoldMeasure]));
    expect(notStarted.holding).toBe(false);
    const kept = run({ holding: true, changingSince: null, reason: null }, Array.from({ length: 20 }, (_, i) => [i * 50, middling] as [number, HoldMeasure]));
    expect(kept.holding).toBe(true);
  });

  it('the strict limits really are stricter than the loose ones', () => {
    expect(CLUTCH.enter.minSideScore).toBeGreaterThanOrEqual(CLUTCH.exit.minSideScore);
    expect(CLUTCH.enter.minFacing).toBeGreaterThan(CLUTCH.exit.minFacing);
    expect(CLUTCH.enter.minToward).toBeGreaterThan(CLUTCH.exit.minToward);
    expect(CLUTCH.enter.minGap).toBeGreaterThan(CLUTCH.exit.minGap);
    expect(CLUTCH.enter.maxGap).toBeLessThan(CLUTCH.exit.maxGap);
  });
});
