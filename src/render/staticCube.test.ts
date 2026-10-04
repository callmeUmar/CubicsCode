import { describe, expect, it } from 'vitest';
import { STICKERS } from '../engine';
import { STATIC_VIEWS, VIEW_SIZE } from './staticCube';

describe('static cube views', () => {
  it('front shows U, F and R; back shows D, B and L; 27 stickers each', () => {
    const facesOf = (view: 'front' | 'back') =>
      [...new Set(STATIC_VIEWS[view].stickers.map((s) => STICKERS[s.index].face))].sort().join('');
    expect(facesOf('front')).toBe('FRU');
    expect(facesOf('back')).toBe('BDL');
    expect(STATIC_VIEWS.front.stickers).toHaveLength(27);
    expect(STATIC_VIEWS.back.stickers).toHaveLength(27);
  });

  it('together the two views show every sticker exactly once', () => {
    const shown = [...STATIC_VIEWS.front.stickers, ...STATIC_VIEWS.back.stickers].map((s) => s.index).sort((a, b) => a - b);
    expect(shown).toEqual(STICKERS.map((s) => s.index));
  });

  it('everything fits inside the view box', () => {
    for (const view of Object.values(STATIC_VIEWS)) {
      for (const point of [...view.body.flat(), ...view.stickers.flatMap((s) => s.corners)]) {
        expect(point.x).toBeGreaterThanOrEqual(0);
        expect(point.x).toBeLessThanOrEqual(VIEW_SIZE);
        expect(point.y).toBeGreaterThanOrEqual(0);
        expect(point.y).toBeLessThanOrEqual(VIEW_SIZE);
      }
    }
  });

  it('in the front view the top face is drawn above the front face', () => {
    const y = (face: string) => STATIC_VIEWS.front.letters.find((l) => l.face === face)!.at.y;
    expect(y('U')).toBeLessThan(y('F'));
    const x = (face: string) => STATIC_VIEWS.front.letters.find((l) => l.face === face)!.at.x;
    expect(x('F')).toBeLessThan(x('R'));
  });
});
