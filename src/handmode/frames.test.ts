import { describe, expect, it } from 'vitest';
import { toHandsFrame } from './frames';

const points = (n: number, base: number) => Array.from({ length: n }, (_, i) => ({ x: base + i, y: base - i, z: i / 10, visibility: 0.9 }));
const category = (categoryName: string, score: number) => ({ categoryName, score, index: 0, displayName: '' });

describe("the tracker's result in our terms", () => {
  it('each hand with its side, its score and both sets of landmarks', () => {
    const frame = toHandsFrame(
      { landmarks: [points(21, 0), points(21, 100)], worldLandmarks: [points(21, 1), points(21, 2)], handedness: [[category('Right', 0.97)], [category('Left', 0.88)]] },
      1234,
      640,
      480,
    );
    expect(frame.t).toBe(1234);
    expect([frame.width, frame.height]).toEqual([640, 480]);
    expect(frame.hands.map((hand) => [hand.side, hand.sideScore])).toEqual([
      ['Right', 0.97],
      ['Left', 0.88],
    ]);
    expect(frame.hands[1].image[3]).toEqual({ x: 103, y: 97, z: 0.3 });
    expect(frame.hands[0].world[20]).toEqual({ x: 21, y: -19, z: 2 });
  });

  it('takes the most likely side, and leaves out a hand with none', () => {
    const frame = toHandsFrame(
      { landmarks: [points(21, 0), points(21, 0)], worldLandmarks: [points(21, 0), points(21, 0)], handedness: [[category('Left', 0.6), category('Right', 0.4)], []] },
      0,
      640,
      480,
    );
    expect(frame.hands.map((hand) => hand.side)).toEqual(['Left']);
  });

  it('no world landmarks gives an empty list, not a failure', () => {
    const frame = toHandsFrame({ landmarks: [points(21, 0)], worldLandmarks: [], handedness: [[category('Right', 0.9)]] }, 0, 640, 480);
    expect(frame.hands[0].world).toEqual([]);
  });
});
