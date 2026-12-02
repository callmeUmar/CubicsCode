import { describe, expect, it } from 'vitest';
import { HandLandmarker } from '@mediapipe/tasks-vision';
import { handLength, handNormal, palmCentre, palmNormal } from './palm';
import { IMAGE, aboutY, aboutZ, holdingPoses, syntheticHand } from './testing/syntheticHands';
import { LANDMARK } from './types';

const close = (p: { x: number; y: number; z: number } | null, x: number, y: number, z: number) => {
  expect(p).not.toBeNull();
  expect(p!.x).toBeCloseTo(x, 6);
  expect(p!.y).toBeCloseTo(y, 6);
  expect(p!.z).toBeCloseTo(z, 6);
};

describe("the tracker's landmark numbers", () => {
  // Read from the tracker's own skeleton, so that the numbers in types.ts are not taken on trust.
  const bones = new Set(HandLandmarker.HAND_CONNECTIONS.map(({ start, end }) => `${start}-${end}`));
  const chain = (...points: number[]) => points.slice(1).every((point, i) => bones.has(`${points[i]}-${point}`));

  it('has 21 points: the wrist, then four for each finger from the thumb to the little finger', () => {
    expect(chain(0, 1, 2, 3, 4)).toBe(true);
    expect(chain(0, 5, 6, 7, 8)).toBe(true);
    expect(chain(9, 10, 11, 12)).toBe(true);
    expect(chain(13, 14, 15, 16)).toBe(true);
    expect(chain(0, 17, 18, 19, 20)).toBe(true);
  });

  it('the knuckles 5, 9, 13 and 17 are joined across the palm, and only 5 and 17 to the wrist', () => {
    expect(chain(5, 9, 13, 17)).toBe(true);
    expect(bones.has('0-9') || bones.has('0-13')).toBe(false);
  });

  it('types.ts names them accordingly', () => {
    expect(LANDMARK).toMatchObject({ WRIST: 0, INDEX_KNUCKLE: 5, MIDDLE_KNUCKLE: 9, RING_KNUCKLE: 13, PINKY_KNUCKLE: 17, INDEX_TIP: 8 });
  });
});

describe('the direction out of the palm', () => {
  it('a right hand with its palm towards the camera faces the camera (-z)', () => {
    close(palmNormal(syntheticHand({ side: 'Right', at: { x: 0.5, y: 0.5 } }).world, 'Right'), 0, 0, -1);
  });

  it('so does a left hand: the mirror image, with the cross product reversed', () => {
    close(palmNormal(syntheticHand({ side: 'Left', at: { x: 0.5, y: 0.5 } }).world, 'Left'), 0, 0, -1);
  });

  it('the same points read as the other hand face the other way: the side matters', () => {
    close(palmNormal(syntheticHand({ side: 'Right', at: { x: 0.5, y: 0.5 } }).world, 'Left'), 0, 0, 1);
  });

  it('turns with the hand', () => {
    close(palmNormal(syntheticHand({ side: 'Right', at: { x: 0.5, y: 0.5 }, turn: aboutY(-90) }).world, 'Right'), 1, 0, 0);
    close(palmNormal(syntheticHand({ side: 'Left', at: { x: 0.5, y: 0.5 }, turn: aboutY(90) }).world, 'Left'), -1, 0, 0);
    // Turning the hand about the camera's axis leaves a palm that faces the camera facing it.
    close(palmNormal(syntheticHand({ side: 'Right', at: { x: 0.5, y: 0.5 }, turn: aboutZ(40) }).world, 'Right'), 0, 0, -1);
  });

  it('is the same from the image landmarks as from the world ones', () => {
    for (const pose of holdingPoses({ tilt: 20 })) {
      const hand = syntheticHand(pose);
      const world = handNormal(hand, IMAGE.width, IMAGE.height, 'world')!;
      const image = handNormal(hand, IMAGE.width, IMAGE.height, 'image')!;
      close(image, world.x, world.y, world.z);
    }
  });

  it('is null when the wrist and the two knuckles are in a line', () => {
    const points = Array.from({ length: 21 }, (_, i) => ({ x: i, y: 2 * i, z: 0 }));
    expect(palmNormal(points, 'Right')).toBeNull();
  });
});

describe('where the palm is, and how big the hand looks', () => {
  const hand = syntheticHand({ side: 'Right', at: { x: 0.5, y: 0.6 } });

  it('the palm centre is the mean of the wrist and the four knuckles, in pixels', () => {
    const centre = palmCentre(hand, IMAGE.width, IMAGE.height);
    const xs = [0, 5, 9, 13, 17].map((i) => hand.image[i].x * IMAGE.width);
    const ys = [0, 5, 9, 13, 17].map((i) => hand.image[i].y * IMAGE.height);
    expect(centre.x).toBeCloseTo(xs.reduce((a, b) => a + b) / 5, 9);
    expect(centre.y).toBeCloseTo(ys.reduce((a, b) => a + b) / 5, 9);
  });

  it('the hand length is wrist to middle knuckle in pixels: 8.5 cm at 940 pixels a metre, about 80', () => {
    expect(handLength(hand, IMAGE.width, IMAGE.height)).toBeCloseTo(Math.hypot(0.01, 0.085) * 940, 6);
  });
});
