import { describe, expect, it } from 'vitest';
import { DRAG_THRESHOLD, alongFace, chooseCandidate, dragAngle, snapAngle, tangent, type TurnCandidate } from './dragTurn';

describe('tangent', () => {
  it('is the direction a point starts to move when turned counter-clockwise about an axis', () => {
    // About the up axis, seen from above, a point on the right moves towards the back.
    expect(tangent([0, 1, 0], [1, 0, 0])).toEqual([0, 0, -1]);
    // A point on the axis does not move.
    expect(tangent([0, 1, 0], [0, 3, 0])).toEqual([0, 0, 0]);
    // Further out, it moves faster.
    expect(tangent([0, 0, 1], [2, 0, 0])).toEqual([0, 2, 0]);
  });
});

describe('alongFace', () => {
  it('keeps the part of a turn that runs along the touched face', () => {
    // A point at the left of the front face, turned about the up axis, moves to the right and also out towards
    // the viewer. Along the face, it simply moves to the right.
    const moving = tangent([0, 1, 0], [-1.5, 0.5, 2]);
    expect(moving).toEqual([2, 0, 1.5]);
    expect(alongFace(moving, [0, 0, 1])).toEqual([2, 0, 0]);
    // Whichever sticker of the row is touched, the arrow is the same: the whole row moves together.
    expect(alongFace(tangent([0, 1, 0], [1.5, -0.5, 2]), [0, 0, 1])).toEqual([2, 0, 0]);
  });

  it('is nothing for a turn about the face\'s own direction, seen at the middle of the face', () => {
    expect(alongFace(tangent([0, 0, 1], [0, 0, 2]), [0, 0, 1])).toEqual([0, 0, 0]);
  });
});

const across: TurnCandidate = { axis: 1, layer: 2, screen: [100, 0] };
const upward: TurnCandidate = { axis: 0, layer: 0, screen: [0, -80] };

describe('chooseCandidate', () => {
  it('waits until the drag is long enough to mean something', () => {
    expect(chooseCandidate([across, upward], [DRAG_THRESHOLD - 1, 0])).toBe(-1);
    expect(chooseCandidate([across, upward], [DRAG_THRESHOLD, 0])).toBe(0);
  });

  it('takes the layer whose arrow the drag follows best, in either direction', () => {
    expect(chooseCandidate([across, upward], [30, 4])).toBe(0);
    expect(chooseCandidate([across, upward], [-30, 4])).toBe(0);
    expect(chooseCandidate([across, upward], [3, 30])).toBe(1);
    expect(chooseCandidate([across, upward], [3, -30])).toBe(1);
  });

  it('judges by direction, not by how long an arrow is', () => {
    const long: TurnCandidate = { axis: 0, layer: 0, screen: [300, 0] };
    const short: TurnCandidate = { axis: 1, layer: 0, screen: [0, 20] };
    expect(chooseCandidate([long, short], [5, 20])).toBe(1);
  });

  it('skips a layer seen edge-on, and gives up if nothing can be dragged', () => {
    const edgeOn: TurnCandidate = { axis: 2, layer: 1, screen: [2, 0] };
    expect(chooseCandidate([edgeOn, upward], [40, 1])).toBe(1);
    expect(chooseCandidate([edgeOn], [40, 1])).toBe(-1);
    expect(chooseCandidate([], [40, 1])).toBe(-1);
  });
});

describe('dragAngle', () => {
  it('is the drag along the arrow, in arrow lengths', () => {
    expect(dragAngle(across, [100, 0])).toBeCloseTo(1);
    expect(dragAngle(across, [-50, 0])).toBeCloseTo(-0.5);
    // Only the part of the drag along the arrow counts.
    expect(dragAngle(across, [100, 500])).toBeCloseTo(1);
    expect(dragAngle(upward, [0, -40])).toBeCloseTo(0.5);
    expect(dragAngle(upward, [0, 40])).toBeCloseTo(-0.5);
  });

  it('never exceeds half a turn either way', () => {
    expect(dragAngle(across, [100_000, 0])).toBe(Math.PI);
    expect(dragAngle(across, [-100_000, 0])).toBe(-Math.PI);
    expect(dragAngle({ axis: 0, layer: 0, screen: [0, 0] }, [10, 10])).toBe(0);
  });
});

describe('snapAngle', () => {
  const quarter = Math.PI / 2;

  it('comes to rest on the nearest quarter turn of a cube layer', () => {
    expect(snapAngle(0.1, 4)).toEqual({ steps: 0, restAngle: 0, turns: 0 });
    expect(snapAngle(quarter * 0.49, 4).steps).toBe(0);
    expect(snapAngle(quarter * 0.51, 4).steps).toBe(1);
    expect(snapAngle(quarter * 1.6, 4).steps).toBe(2);
    expect(snapAngle(-quarter * 0.9, 4).steps).toBe(-1);
    expect(snapAngle(quarter * 1.02, 4).restAngle).toBeCloseTo(quarter);
  });

  it('gives the move: counter-clockwise steps are clockwise turns the other way round', () => {
    // A move's turns count clockwise as seen from the positive end of the axis.
    expect(snapAngle(-quarter, 4).turns).toBe(1);
    expect(snapAngle(quarter, 4).turns).toBe(3);
    expect(snapAngle(2 * quarter, 4).turns).toBe(2);
    expect(snapAngle(-2 * quarter, 4).turns).toBe(2);
    expect(snapAngle(0.2, 4).turns).toBe(0);
  });

  it('works for layers that turn in other steps', () => {
    // A layer that only turns by halves.
    expect(snapAngle(quarter, 2).steps).toBe(1);
    expect(snapAngle(quarter * 0.9, 2).steps).toBe(0);
    expect(snapAngle(Math.PI, 2).turns).toBe(1);
    // Thirds of a turn.
    const third = (2 * Math.PI) / 3;
    expect(snapAngle(third * 0.6, 3)).toMatchObject({ steps: 1, turns: 2 });
    expect(snapAngle(-third * 0.6, 3)).toMatchObject({ steps: -1, turns: 1 });
  });
});
