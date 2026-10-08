import { describe, expect, it } from 'vitest';
import { FACES, FACE_NORMAL, OPPOSITE_FACE, Z2_RELABEL, rotateQuarter, type Face, type Vec3 } from '../engine';
import { COLOR_HEX, COLOR_NAMES, STANDARD_SCHEME, STICKER_COLORS } from './colors';

/** The face a direction points at. */
const faceAlong = (direction: Vec3): Face => FACES.find((f) => FACE_NORMAL[f].every((x, i) => x === direction[i]))!;

/** Where each face ends up when the whole cube makes a half turn about the front-back axis (z2). */
const afterZ2 = (face: Face): Face => faceAlong(rotateQuarter(rotateQuarter(FACE_NORMAL[face], 'F'), 'F'));

describe('colour scheme', () => {
  it('the standard scheme is white on top, green in front, red on the right, with the usual opposites', () => {
    expect(STANDARD_SCHEME).toMatchObject({ U: 'white', F: 'green', R: 'red' });
    const opposite = { white: 'yellow', green: 'blue', red: 'orange', yellow: 'white', blue: 'green', orange: 'red' };
    for (const face of FACES) expect(STANDARD_SCHEME[OPPOSITE_FACE[face]]).toBe(opposite[STANDARD_SCHEME[face]]);
  });

  it('the app scheme is the standard scheme with the whole cube turned by z2', () => {
    // Each colour sits on the face its standard face is carried to by the turn.
    for (const face of FACES) expect(COLOR_NAMES[afterZ2(face)]).toBe(STANDARD_SCHEME[face]);
    // The geometric turn and the relabelling table used for moves agree.
    for (const face of FACES) expect(afterZ2(face)).toBe(Z2_RELABEL[face]);
  });

  it('that gives yellow on top, white underneath, green in front, blue behind, orange right, red left', () => {
    expect(COLOR_NAMES).toEqual({ U: 'yellow', D: 'white', F: 'green', B: 'blue', R: 'orange', L: 'red' });
  });

  it('is a turned cube, not a mirror image: top and bottom did not swap alone', () => {
    const onlyTopAndBottomSwapped = { ...STANDARD_SCHEME, U: STANDARD_SCHEME.D, D: STANDARD_SCHEME.U };
    expect(COLOR_NAMES).not.toEqual(onlyTopAndBottomSwapped);
    expect(COLOR_NAMES.R).toBe(STANDARD_SCHEME.L);
    expect(COLOR_NAMES.L).toBe(STANDARD_SCHEME.R);
    expect(COLOR_NAMES.F).toBe(STANDARD_SCHEME.F);
    expect(COLOR_NAMES.B).toBe(STANDARD_SCHEME.B);
  });

  it('every face has its own sticker colour, taken from its colour name', () => {
    for (const face of FACES) expect(STICKER_COLORS[face]).toBe(COLOR_HEX[COLOR_NAMES[face]]);
    expect(new Set(Object.values(STICKER_COLORS)).size).toBe(6);
  });
});
