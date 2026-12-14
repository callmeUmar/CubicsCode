/**
 * Synthetic hands for tests: the 21 landmarks of a hand in any pose, placed in
 * a camera image. Only tests import this.
 *
 * The hand is built in the camera's coordinates (x right, y down, z away from
 * the camera), in metres. The reference pose is a right hand held up, fingers
 * pointing up, palm towards the camera: seen by the camera, its thumb is on the
 * image's right. A left hand is its mirror image. Other poses are rotations of
 * the reference pose.
 */
import type { HandsFrame, Point, Side, TrackedHand } from '../types';

/** A right hand, palm towards the camera, wrist at the origin. Index: the tracker's landmark numbers. */
const RIGHT_HAND: readonly Point[] = [
  { x: 0, y: 0, z: 0 }, // 0 wrist
  { x: 0.025, y: -0.02, z: -0.01 }, // 1-4 thumb
  { x: 0.045, y: -0.04, z: -0.015 },
  { x: 0.06, y: -0.055, z: -0.02 },
  { x: 0.07, y: -0.07, z: -0.02 },
  { x: 0.03, y: -0.08, z: 0 }, // 5-8 index finger
  { x: 0.032, y: -0.115, z: 0 },
  { x: 0.033, y: -0.14, z: 0 },
  { x: 0.034, y: -0.16, z: 0 },
  { x: 0.01, y: -0.085, z: 0 }, // 9-12 middle finger
  { x: 0.01, y: -0.125, z: 0 },
  { x: 0.01, y: -0.15, z: 0 },
  { x: 0.01, y: -0.17, z: 0 },
  { x: -0.01, y: -0.08, z: 0 }, // 13-16 ring finger
  { x: -0.012, y: -0.115, z: 0 },
  { x: -0.013, y: -0.14, z: 0 },
  { x: -0.014, y: -0.16, z: 0 },
  { x: -0.03, y: -0.07, z: 0 }, // 17-20 little finger
  { x: -0.033, y: -0.095, z: 0 },
  { x: -0.035, y: -0.11, z: 0 },
  { x: -0.036, y: -0.125, z: 0 },
];

type Matrix = readonly [readonly [number, number, number], readonly [number, number, number], readonly [number, number, number]];

const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** Turn about the camera's vertical (y) axis: x' = x cos + z sin, z' = -x sin + z cos. (+90 turns +x to -z, towards the camera.) */
export function aboutY(degrees: number): Matrix {
  const c = Math.cos(rad(degrees));
  const s = Math.sin(rad(degrees));
  return [
    [c, 0, s],
    [0, 1, 0],
    [-s, 0, c],
  ];
}

/** Turn about the camera's across (x) axis: y' = y cos - z sin, z' = y sin + z cos. (-90 turns -y, up, to +z, away from the camera.) */
export function aboutX(degrees: number): Matrix {
  const c = Math.cos(rad(degrees));
  const s = Math.sin(rad(degrees));
  return [
    [1, 0, 0],
    [0, c, -s],
    [0, s, c],
  ];
}

/** Turn about the camera's viewing (z) axis. (-90 turns +x to -y: the image's right side up.) */
export function aboutZ(degrees: number): Matrix {
  const c = Math.cos(rad(degrees));
  const s = Math.sin(rad(degrees));
  return [
    [c, -s, 0],
    [s, c, 0],
    [0, 0, 1],
  ];
}

/** One turn after another: `first`, then `then`. */
export function compose(then: Matrix, first: Matrix): Matrix {
  const row = (i: number) => [0, 1, 2].map((j) => then[i][0] * first[0][j] + then[i][1] * first[1][j] + then[i][2] * first[2][j]) as [number, number, number];
  return [row(0), row(1), row(2)];
}

export type { Matrix };

export const NO_TURN: Matrix = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

const apply = (m: Matrix, p: Point): Point => ({
  x: m[0][0] * p.x + m[0][1] * p.y + m[0][2] * p.z,
  y: m[1][0] * p.x + m[1][1] * p.y + m[1][2] * p.z,
  z: m[2][0] * p.x + m[2][1] * p.y + m[2][2] * p.z,
});

export interface HandPose {
  readonly side: Side;
  /** Where the wrist is in the image, from 0 to 1 across and down. */
  readonly at: { readonly x: number; readonly y: number };
  /** The turn from the reference pose (palm towards the camera, fingers up). */
  readonly turn?: Matrix;
  readonly sideScore?: number;
  /** Pixels per metre at the hand's distance from the camera (default 940): smaller is further away. */
  readonly pixelsPerMetre?: number;
  /**
   * How curled the four fingers are, 0 (straight, the default) to 1 (a fist):
   * each finger bends towards the palm by 70, 100 and 70 degrees times this at
   * its three joints. The thumb does not move.
   */
  readonly curl?: number;
  /** How curled the index finger is, if not as the others (the layer hand on the cube keeps it free: 0). */
  readonly indexCurl?: number;
}

/** The reference right hand with its four fingers bent by `curl`, the index by `indexCurl` (see HandPose). */
function curled(curl: number, indexCurl: number = curl): readonly Point[] {
  if (curl === 0 && indexCurl === 0) return RIGHT_HAND;
  const points = [...RIGHT_HAND];
  for (const knuckle of [5, 9, 13, 17]) {
    const bends = [70, 100, 70].map((d) => d * (knuckle === 5 ? indexCurl : curl));
    let at = RIGHT_HAND[knuckle];
    let bent = 0;
    for (let j = 0; j < 3; j++) {
      const from = RIGHT_HAND[knuckle + j];
      const to = RIGHT_HAND[knuckle + j + 1];
      bent += bends[j];
      const segment = apply(aboutX(bent), { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z });
      at = { x: at.x + segment.x, y: at.y + segment.y, z: at.z + segment.z };
      points[knuckle + j + 1] = at;
    }
  }
  return points;
}

export const IMAGE = { width: 640, height: 480 } as const;
/** Pixels per metre at the hand's distance: a wrist-to-knuckle length of 8.5 cm is about 80 pixels. */
const PIXELS_PER_METRE = 940;

export function syntheticHand(pose: HandPose): TrackedHand {
  const mirror = pose.side === 'Left' ? -1 : 1;
  const world = curled(pose.curl ?? 0, pose.indexCurl ?? pose.curl ?? 0).map((p) => apply(pose.turn ?? NO_TURN, { x: p.x * mirror, y: p.y, z: p.z }));
  const scale = pose.pixelsPerMetre ?? PIXELS_PER_METRE;
  const image = world.map((p) => ({
    x: pose.at.x + (p.x * scale) / IMAGE.width,
    y: pose.at.y + (p.y * scale) / IMAGE.height,
    // The tracker's image z is on the scale of x.
    z: (p.z * scale) / IMAGE.width,
  }));
  return { side: pose.side, sideScore: pose.sideScore ?? 0.97, image, world };
}

export function syntheticFrame(t: number, ...poses: HandPose[]): HandsFrame {
  return { t, width: IMAGE.width, height: IMAGE.height, hands: poses.map(syntheticHand) };
}

/**
 * Holding a cube in front of the camera: the user's right hand on the image's
 * left (the camera's picture is not mirrored), palms turned to face each other,
 * each tilted `tilt` degrees towards the camera, a cube's width or so apart.
 */
export function holdingPoses(options: { readonly tilt?: number; readonly gap?: number; readonly crossed?: boolean; readonly distance?: number } = {}): [HandPose, HandPose] {
  const tilt = options.tilt ?? 0;
  // Further from the camera, everything in the picture shrinks towards its middle.
  const shrink = 1 / (options.distance ?? 1);
  const half = ((options.gap ?? 0.24) / 2) * shrink;
  const [rightX, leftX] = options.crossed ? [0.5 + half, 0.5 - half] : [0.5 - half, 0.5 + half];
  const pixelsPerMetre = PIXELS_PER_METRE * shrink;
  return [
    { side: 'Right', at: { x: rightX, y: 0.6 }, turn: aboutY(-90 + tilt), pixelsPerMetre },
    { side: 'Left', at: { x: leftX, y: 0.6 }, turn: aboutY(90 - tilt), pixelsPerMetre },
  ];
}

/** A seeded source of roughly normal numbers (standard deviation 1), so that tests with shake repeat exactly. */
export function seededNormal(seed: number): () => number {
  let state = seed;
  const uniform = () => {
    state = (state * 1103515245 + 12345) % 2 ** 31;
    return state / 2 ** 31;
  };
  return () => {
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += uniform();
    return sum - 6;
  };
}

/**
 * The frame with shake on every landmark: `metres` on the world landmarks and
 * the same at the hand's scale (PIXELS_PER_METRE) on the image ones.
 */
export function shaken(frame: HandsFrame, metres: number, normal: () => number): HandsFrame {
  const px = metres * PIXELS_PER_METRE;
  return {
    ...frame,
    hands: frame.hands.map((hand) => ({
      ...hand,
      world: hand.world.map((p) => ({ x: p.x + metres * normal(), y: p.y + metres * normal(), z: p.z + metres * normal() })),
      image: hand.image.map((p) => ({ x: p.x + (px / IMAGE.width) * normal(), y: p.y + (px / IMAGE.height) * normal(), z: p.z + (px / IMAGE.width) * normal() })),
    })),
  };
}
