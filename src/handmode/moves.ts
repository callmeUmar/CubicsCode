/**
 * View-relative moves (M2): "R" means the face that is on the right as the
 * user sees the cube, wherever the hands and the mouse have turned it. This
 * turns such a move into the engine's own move, which is what gets made and
 * recorded. Pure.
 *
 * "On the right as the user sees it" is measured against the default view:
 * the 3D view first shows the cube from above, the right and the front, with
 * its R face on the right, U on top and F at the front left. A view-relative
 * face is the cube face that now points, on screen, where that face pointed
 * then. When two faces are about as close as each other (the cube turned
 * about half way between two), no move is made: guessing could make the
 * wrong one.
 */
import { FACE_NORMAL, FACES, type Face, type Move } from '../engine';
import { MOVE_MAPPING } from './config';
import { inverse, mul, rotate, type Quat } from './quat';
import type { Point } from './types';

const vector = (face: Face): Point => {
  const [x, y, z] = FACE_NORMAL[face];
  return { x, y, z };
};
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y + a.z * b.z;

/**
 * Where each face points on screen in the default view, in the camera's own
 * coordinates (x right, y up, z out of the screen): its normal seen through the
 * default camera, with the cube not turned.
 */
export function screenDirections(defaultCamera: Quat): Record<Face, Point> {
  const toView = inverse(defaultCamera);
  return Object.fromEntries(FACES.map((face) => [face, rotate(toView, vector(face))])) as Record<Face, Point>;
}

export type Mapped = { readonly move: Move; readonly face: Face } | { readonly move: null; readonly reason: string };

/**
 * The engine's move for a view-relative one.
 *
 * @param viewFace the face as the user sees it (R: the one on the right)
 * @param turns 1 clockwise, 3 counterclockwise, as seen looking at that face
 * @param cube the cube's rotation in the scene (view.ts)
 * @param camera the 3D camera's rotation now
 * @param defaultCamera the 3D camera's rotation in the default view
 */
export function engineMove(viewFace: Face, turns: 1 | 3, cube: Quat, camera: Quat, defaultCamera: Quat, minMargin: number = MOVE_MAPPING.minMargin): Mapped {
  const wanted = screenDirections(defaultCamera)[viewFace];
  // Each face's normal as now seen through the camera.
  const inView = mul(inverse(camera), cube);
  const scored = FACES.map((face) => ({ face, score: dot(rotate(inView, vector(face)), wanted) })).sort((a, b) => b.score - a.score);
  const [best, second] = scored;
  if (best.score - second.score < minMargin) {
    return { move: null, reason: `not sure which face is ${viewFace === 'R' ? 'on the right' : `the ${viewFace} face`}: ${best.face} or ${second.face} (turn the cube to show it more squarely)` };
  }
  // The engine's face points where the view-relative one does, so clockwise stays clockwise.
  return { move: { face: best.face, turns }, face: best.face };
}
