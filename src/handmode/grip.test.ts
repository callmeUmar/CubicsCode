import { describe, expect, it } from 'vitest';
import { GRIP, LAYER_GRIP } from './config';
import { LAYER_TIPS, OPEN, curlOf, fingertipReach, gripsSteadily, handRotation, stepGrip, type HandGrip } from './grip';
import { angleBetween, fromAxes, inverse, mul, type Quat } from './quat';
import { IMAGE, NO_TURN, aboutX, aboutY, aboutZ, compose, syntheticHand, type HandPose, type Matrix } from './testing/syntheticHands';

const W = IMAGE.width;
const H = IMAGE.height;
const hand = (pose: Partial<HandPose>) => syntheticHand({ side: 'Right', at: { x: 0.5, y: 0.6 }, ...pose });
const curl = (pose: Partial<HandPose>) => curlOf(hand(pose), W, H)!;
/** The layer hand's curl: its middle, ring and little fingers only. */
const layerCurl = (pose: Partial<HandPose>) => curlOf(hand(pose), W, H, LAYER_GRIP, LAYER_TIPS)!;
const quatOf = (m: Matrix): Quat =>
  fromAxes({ x: m[0][0], y: m[1][0], z: m[2][0] }, { x: m[0][1], y: m[1][1], z: m[2][1] }, { x: m[0][2], y: m[1][2], z: m[2][2] });

describe('how curled a hand is', () => {
  it('reads 0 for a flat open hand and 1 for a fist, rising in between', () => {
    expect(fingertipReach(hand({ curl: 0 }), W, H)).toBeCloseTo(GRIP.openReach, 1);
    expect(curl({ curl: 0 })).toBe(0);
    expect(curl({ curl: 1 })).toBe(1);
    const curls = [0, 0.2, 0.4, 0.5, 0.6, 0.8, 1].map((c) => curl({ curl: c }));
    for (let i = 1; i < curls.length; i++) expect(curls[i]).toBeGreaterThanOrEqual(curls[i - 1]);
    // Fingers bent about half way read as gripping; slightly bent, as open.
    expect(curl({ curl: 0.6 })).toBeGreaterThan(GRIP.enterCurl);
    expect(curl({ curl: 0.3 })).toBeLessThan(GRIP.exitCurl);
  });

  it('is the same whichever way the hand is turned, however far from the camera, and for either hand', () => {
    const base = curl({ curl: 0.6 });
    for (const turn of [aboutY(-90), aboutZ(70), compose(aboutX(50), aboutY(30))]) expect(curl({ curl: 0.6, turn })).toBeCloseTo(base, 9);
    expect(curl({ curl: 0.6, pixelsPerMetre: 400 })).toBeCloseTo(base, 9);
    expect(curl({ curl: 0.6, side: 'Left' })).toBeCloseTo(base, 9);
  });
});

describe('a hand\'s grip over time', () => {
  const run = (start: HandGrip, steps: [number, number | null][]) => steps.reduce((state, [t, c]) => stepGrip(state, c, t), start);
  const held = run(OPEN, [
    [0, 0.8],
    [GRIP.enterMs, 0.8],
  ]);

  it('starts gripping only after a curl of enterCurl or more has lasted enterMs', () => {
    let state = stepGrip(OPEN, 0.8, 0);
    expect(state.gripping).toBe(false);
    state = stepGrip(state, 0.8, GRIP.enterMs - 1);
    expect(state.gripping).toBe(false);
    expect(held).toEqual({ gripping: true, changingSince: null, curl: 0.8 });
    expect(gripsSteadily(held)).toBe(true);
  });

  it('a curl between the two limits neither starts nor stops a grip: the margin keeps it from flickering', () => {
    const middling = (GRIP.enterCurl + GRIP.exitCurl) / 2;
    const steps = Array.from({ length: 20 }, (_, i) => [i * 50, middling] as [number, number]);
    expect(run(OPEN, steps).gripping).toBe(false);
    expect(run(held, steps.map(([t, c]) => [t + 1000, c] as [number, number])).gripping).toBe(true);
  });

  it('a moment of open fingers or lost tracking does not let go; exitMs of it does', () => {
    const brief = run(held, [
      [500, 0.1],
      [500 + GRIP.exitMs - 1, null],
      [600 + GRIP.exitMs, 0.8],
    ]);
    expect(brief.gripping).toBe(true);
    expect(gripsSteadily(brief)).toBe(true);
    // While it might be letting go, it is not gripping steadily.
    expect(gripsSteadily(stepGrip(held, 0.1, 500))).toBe(false);
    expect(run(held, [
      [500, 0.1],
      [500 + GRIP.exitMs, 0.2],
    ]).gripping).toBe(false);
    expect(run(held, [
      [500, null],
      [500 + GRIP.exitMs, null],
    ])).toEqual({ gripping: false, changingSince: null, curl: null });
  });
});

describe("a hand's own frame", () => {
  const base = aboutY(-90);
  const frame = (turn: Matrix, c = 0) => handRotation(hand({ turn: compose(turn, base), curl: c }), W, H)!;

  it('turns exactly as the hand turns', () => {
    const start = frame(NO_TURN);
    for (const turn of [aboutZ(-90), aboutY(60), aboutX(45), compose(aboutZ(30), aboutX(-50))]) {
      expect(angleBetween(mul(frame(turn), inverse(start)), quatOf(turn))).toBeLessThan(1e-9);
    }
  });

  it('does not change as the fingers curl', () => {
    for (const turn of [NO_TURN, aboutZ(40)]) expect(angleBetween(frame(turn, 0), frame(turn, 0.9))).toBeLessThan(1e-9);
  });
});

describe('the layer hand on the cube: its middle, ring and little fingers', () => {
  it('reads 0 open and 1 as a fist, rising in between', () => {
    expect(fingertipReach(hand({ curl: 0 }), W, H, LAYER_TIPS)).toBeCloseTo(LAYER_GRIP.openReach, 1);
    expect(layerCurl({ curl: 0 })).toBeCloseTo(0, 2);
    expect(layerCurl({ curl: 1 })).toBeCloseTo(1, 2);
    const curls = [0, 0.2, 0.4, 0.6, 0.8, 1].map((c) => layerCurl({ curl: c }));
    for (let i = 1; i < curls.length; i++) expect(curls[i]).toBeGreaterThanOrEqual(curls[i - 1]);
  });

  it('the index finger plays no part: free or curled, the hand is on the cube the same', () => {
    for (const c of [0.3, 0.6, 0.8]) {
      expect(layerCurl({ curl: c, indexCurl: 0 })).toBeCloseTo(layerCurl({ curl: c }), 9);
      expect(layerCurl({ curl: c, indexCurl: 1 })).toBeCloseTo(layerCurl({ curl: c }), 9);
    }
    // Three fingers curled with the index free is on the cube, with a margin; the same hand read from all four fingers is less curled.
    expect(layerCurl({ curl: 0.7, indexCurl: 0 })).toBeGreaterThan(LAYER_GRIP.enterCurl + 0.1);
    expect(curl({ curl: 0.7, indexCurl: 0 })).toBeLessThan(layerCurl({ curl: 0.7, indexCurl: 0 }));
    // Fingers slightly bent, as a hand at rest: off the cube, with a margin.
    expect(layerCurl({ curl: 0.25, indexCurl: 0 })).toBeLessThan(LAYER_GRIP.exitCurl);
  });

  it('is the same whichever way the hand is turned, however far from the camera, and for either hand', () => {
    const base = layerCurl({ curl: 0.7, indexCurl: 0 });
    for (const turn of [aboutY(-90), aboutZ(70), compose(aboutX(50), aboutY(30))]) expect(layerCurl({ curl: 0.7, indexCurl: 0, turn })).toBeCloseTo(base, 9);
    expect(layerCurl({ curl: 0.7, indexCurl: 0, pixelsPerMetre: 400 })).toBeCloseTo(base, 9);
    expect(layerCurl({ curl: 0.7, indexCurl: 0, side: 'Left' })).toBeCloseTo(base, 9);
  });
});
