/**
 * A still picture of the cube from a fixed angle, as plain 2D shapes for SVG.
 * The gallery shows many cubes at once, and browsers only allow a handful of
 * WebGL canvases per page, so these are drawn without three.js.
 *
 * Each view shows the three faces turned towards the camera. Because a cube is
 * convex, those stickers never overlap and no depth sorting is needed.
 */
import { FACES, FACE_NORMAL, STICKERS, pieceKind, type Face, type Vec3 } from '../engine';

export type CubeView = 'front' | 'back';

/** Camera direction for each view. "front" matches the default angle of the interactive cube. */
const VIEW_DIRECTION: Record<CubeView, Vec3> = {
  front: [0.62, 0.55, 0.86],
  back: [-0.62, -0.55, -0.86],
};

export const VIEW_FACES: Record<CubeView, string> = {
  front: 'top, front and right',
  back: 'bottom, back and left',
};

const CAMERA_DISTANCE = 9.4;
const STICKER_HALF = 0.43;
/** Pictures are fitted into a square of this size, with a small margin. */
export const VIEW_SIZE = 100;
const MARGIN = 4;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface StaticCubeShapes {
  /** The dark plastic of the three visible faces. */
  readonly body: readonly Point[][];
  /** One quadrilateral per visible sticker, with its engine sticker index. */
  readonly stickers: readonly { readonly index: number; readonly corners: Point[] }[];
  /** Where to print the face letter on each visible centre. */
  readonly letters: readonly { readonly face: Face; readonly at: Point }[];
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const normalize = (a: Vec3): Vec3 => scale(a, 1 / Math.hypot(...a));

/** The four corners of a square centred at `center`, lying in the plane facing `normal`. */
function square(center: Vec3, normal: Vec3, half: number): Vec3[] {
  const [a, b] = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec3[]).filter((axis) => dot(axis, normal) === 0);
  return [
    add(center, add(scale(a, half), scale(b, half))),
    add(center, add(scale(a, half), scale(b, -half))),
    add(center, add(scale(a, -half), scale(b, -half))),
    add(center, add(scale(a, -half), scale(b, half))),
  ];
}

function buildView(view: CubeView): StaticCubeShapes {
  const direction = normalize(VIEW_DIRECTION[view]);
  const camera = scale(direction, CAMERA_DISTANCE);
  const forward = scale(direction, -1);
  const right = normalize(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);

  // Perspective projection onto the camera's image plane (y grows downwards, as in SVG).
  const project = (p: Vec3): Point => {
    const v = add(p, scale(camera, -1));
    const depth = dot(v, forward);
    return { x: dot(v, right) / depth, y: -dot(v, up) / depth };
  };

  const visibleFaces = FACES.filter((face) => dot(FACE_NORMAL[face], direction) > 0);
  const rawBody = visibleFaces.map((face) => square(scale(FACE_NORMAL[face], 1.5), FACE_NORMAL[face], 1.5).map(project));

  // Fit the cube's outline into the square view box.
  const all = rawBody.flat();
  const minX = Math.min(...all.map((p) => p.x));
  const maxX = Math.max(...all.map((p) => p.x));
  const minY = Math.min(...all.map((p) => p.y));
  const maxY = Math.max(...all.map((p) => p.y));
  const zoom = (VIEW_SIZE - 2 * MARGIN) / Math.max(maxX - minX, maxY - minY);
  const fit = (p: Point): Point => ({
    x: VIEW_SIZE / 2 + (p.x - (minX + maxX) / 2) * zoom,
    y: VIEW_SIZE / 2 + (p.y - (minY + maxY) / 2) * zoom,
  });

  const visible = STICKERS.filter((s) => dot(s.normal, direction) > 0);
  const centerOf = (s: (typeof STICKERS)[number]) => add(s.cubie, scale(s.normal, 0.5));
  return {
    body: rawBody.map((face) => face.map(fit)),
    stickers: visible.map((s) => ({
      index: s.index,
      corners: square(centerOf(s), s.normal, STICKER_HALF).map((p) => fit(project(p))),
    })),
    letters: visible
      .filter((s) => pieceKind(s.cubie) === 'center')
      .map((s) => ({ face: s.face, at: fit(project(centerOf(s))) })),
  };
}

export const STATIC_VIEWS: Record<CubeView, StaticCubeShapes> = {
  front: buildView('front'),
  back: buildView('back'),
};
