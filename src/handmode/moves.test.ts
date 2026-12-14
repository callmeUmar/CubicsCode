import { describe, expect, it } from 'vitest';
import { FACE_NORMAL, FACES, STICKERS, applyMove, solvedState, type Face } from '../engine';
import { engineMove, screenDirections } from './moves';
import { IDENTITY, STRAIGHT_TURNS, fromAxes, fromAxisAngle, mul, rotate, type Quat } from './quat';
import type { Point } from './types';

const DEGREE = Math.PI / 180;

/** The site's default camera: at (0.62, 0.55, 0.86) from the cube, looking at its middle, up the right way (as three.js's lookAt makes it). */
function defaultCamera(): Quat {
  const n = Math.hypot(0.62, 0.55, 0.86);
  const back = { x: 0.62 / n, y: 0.55 / n, z: 0.86 / n };
  const r = Math.hypot(back.z, back.x);
  const right = { x: back.z / r, y: 0, z: -back.x / r };
  const up = { x: back.y * right.z - back.z * right.y, y: back.z * right.x - back.x * right.z, z: back.x * right.y - back.y * right.x };
  return fromAxes(right, up, back);
}
const CAMERA = defaultCamera();

const normal = (face: Face): Point => {
  const [x, y, z] = FACE_NORMAL[face];
  return { x, y, z };
};
const close = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) < 1e-9;
/** For a cube turned straight by `cube`, the face that now points along a world axis (the default camera unmoved). */
const faceAlong = (cube: Quat, axis: Point): Face => FACES.find((face) => close(rotate(cube, normal(face)), axis))!;

describe('where each face is seen in the default view', () => {
  it('R on the right, U on top, F at the front', () => {
    const at = screenDirections(CAMERA);
    expect(at.R.x).toBeGreaterThan(0.8);
    expect(at.U.y).toBeGreaterThan(0.8);
    expect(at.F.z).toBeGreaterThan(0.7);
    expect(at.L.x).toBeLessThan(-0.8);
  });
});

describe('view-relative R and R\', for all 24 ways the cube can sit straight', () => {
  it('there are 24, and the unturned cube gives the engine\'s own R', () => {
    expect(STRAIGHT_TURNS).toHaveLength(24);
    expect(engineMove('R', 1, IDENTITY, CAMERA, CAMERA)).toEqual({ move: { face: 'R', turns: 1 }, face: 'R' });
    expect(engineMove('R', 3, IDENTITY, CAMERA, CAMERA)).toEqual({ move: { face: 'R', turns: 3 }, face: 'R' });
  });

  for (let i = 0; i < 24; i++) {
    it(`orientation ${i + 1}: the face on the right turns, and its front column goes up (R) or down (R')`, () => {
      const cube = STRAIGHT_TURNS[i];
      // Seen through the default camera, these faces are where R, U and F were.
      const right = faceAlong(cube, { x: 1, y: 0, z: 0 });
      const top = faceAlong(cube, { x: 0, y: 1, z: 0 });
      const front = faceAlong(cube, { x: 0, y: 0, z: 1 });
      const back = faceAlong(cube, { x: 0, y: 0, z: -1 });
      for (const [turns, from] of [
        [1, front],
        [3, back],
      ] as const) {
        const mapped = engineMove('R', turns, cube, CAMERA, CAMERA);
        expect(mapped.move?.face).toBe(right);
        // Made on a solved cube, the engine's own move takes the front's (R) or the back's (R') colour up to the top,
        // in the layer on the right: checked on the stickers, not on the mapping.
        const after = applyMove(solvedState(), mapped.move!);
        const seenAt = (cubie: readonly number[]) => rotate(cube, { x: cubie[0], y: cubie[1], z: cubie[2] });
        const onTop = STICKERS.filter((s) => s.face === top && Math.abs(seenAt(s.cubie).x - 1) < 1e-9);
        expect(onTop).toHaveLength(3);
        for (const sticker of onTop) expect(after[sticker.index]).toBe(from);
      }
    });
  }
});

describe('the camera moved by the mouse, and turns that are not clear', () => {
  it('"the face on the right" is the one seen where R was: with the camera a quarter round to the back, B', () => {
    // Moving the camera about the vertical axis looks the same as turning the cube the other way.
    const moved = mul(fromAxisAngle({ x: 0, y: 1, z: 0 }, 90 * DEGREE), CAMERA);
    expect(engineMove('R', 1, IDENTITY, moved, CAMERA).move).toEqual({ face: 'B', turns: 1 });
    const other = mul(fromAxisAngle({ x: 0, y: 1, z: 0 }, -90 * DEGREE), CAMERA);
    expect(engineMove('R', 1, IDENTITY, other, CAMERA).move).toEqual({ face: 'F', turns: 1 });
  });

  it('a cube turned a little still has a clear face on the right', () => {
    expect(engineMove('R', 1, fromAxisAngle({ x: 0, y: 1, z: 0 }, 20 * DEGREE), CAMERA, CAMERA).move?.face).toBe('R');
    expect(engineMove('R', 1, fromAxisAngle({ x: 1, y: 0, z: 0 }, -30 * DEGREE), CAMERA, CAMERA).move?.face).toBe('R');
  });

  it('half way between two faces, no move is made, and the reason says which two', () => {
    const between = engineMove('R', 1, fromAxisAngle({ x: 0, y: 1, z: 0 }, 45 * DEGREE), CAMERA, CAMERA);
    expect(between.move).toBeNull();
    expect('reason' in between && between.reason).toMatch(/not sure which face is on the right: (R or F|F or R)/);
  });
});
