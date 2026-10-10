import { describe, expect, it } from 'vitest';
import { STICKERS, crossMask, layerMask, pieceKind } from '../engine';
import {
  CROSS,
  FIRST_LAYER,
  FIRST_TWO_LAYERS,
  MIDDLE_EDGES,
  combineMasks,
  faceMask,
  piecesMask,
  piecesTouchedBy,
  stickersOfPiece,
} from '.';

const count = (mask: readonly boolean[]) => mask.filter(Boolean).length;
const CENTERS = 6;

describe('piece masks', () => {
  it('count every sticker of the named pieces, and always the six centres', () => {
    expect(count(piecesMask([]))).toBe(CENTERS);
    expect(count(piecesMask(['DF']))).toBe(CENTERS + 2);
    expect(count(piecesMask(['DFR']))).toBe(CENTERS + 3);
    expect(count(piecesMask(['DF', 'DFR']))).toBe(CENTERS + 5);
    const mask = piecesMask(['DFR']);
    for (const s of STICKERS) {
      const isCentre = pieceKind(s.cubie) === 'center';
      const onPiece = s.cubie.join() === '1,-1,1';
      expect(mask[s.index]).toBe(isCentre || onPiece);
    }
  });

  it('accept piece names in any letter order', () => {
    expect(piecesMask(['FD', 'RFD'])).toEqual(piecesMask(['DF', 'DFR']));
    expect(stickersOfPiece('FD')).toEqual(stickersOfPiece('DF'));
    expect(() => piecesMask(['DU'])).toThrow(/is not an edge/);
  });

  it('the named groups agree with the masks the engine already has', () => {
    expect(piecesMask(CROSS)).toEqual(crossMask('D'));
    expect(piecesMask(FIRST_LAYER)).toEqual(layerMask('D'));
    expect(MIDDLE_EDGES.every((name) => !name.includes('U') && !name.includes('D'))).toBe(true);
    // Two layers: 8 corners' worth of stickers on the bottom layer, plus 12 edges' worth, plus centres.
    expect(count(piecesMask(FIRST_TWO_LAYERS))).toBe(CENTERS + 4 * 3 + 8 * 2);
    // Everything not in the top layer, and nothing in it.
    const twoLayers = piecesMask(FIRST_TWO_LAYERS);
    for (const s of STICKERS) {
      if (pieceKind(s.cubie) !== 'center') expect(twoLayers[s.index]).toBe(s.cubie[1] !== 1);
    }
  });
});

describe('face masks', () => {
  it('count only the stickers on that face, of the kinds asked for', () => {
    const petals = faceMask('U', ['edges']);
    expect(count(petals)).toBe(CENTERS + 4);
    const face = faceMask('U', ['edges', 'corners']);
    expect(count(face)).toBe(CENTERS + 8);
    const corners = faceMask('U', ['corners']);
    expect(count(corners)).toBe(CENTERS + 4);
    for (const s of STICKERS) {
      if (pieceKind(s.cubie) === 'center') continue;
      expect(face[s.index]).toBe(s.face === 'U');
      expect(petals[s.index]).toBe(s.face === 'U' && pieceKind(s.cubie) === 'edge');
    }
  });

  it('differ from piece masks: the side stickers of the same pieces do not count', () => {
    const topEdges = piecesMask(['UF', 'UR', 'UB', 'UL']);
    const petals = faceMask('U', ['edges']);
    expect(count(topEdges)).toBe(CENTERS + 8);
    expect(STICKERS.every((s) => !petals[s.index] || topEdges[s.index])).toBe(true);
  });
});

describe('combining and reading masks', () => {
  it('a combined mask counts whatever any part counts', () => {
    const both = combineMasks(piecesMask(FIRST_TWO_LAYERS), faceMask('U', ['edges']));
    expect(count(both)).toBe(CENTERS + 4 * 3 + 8 * 2 + 4);
    expect(combineMasks(piecesMask(CROSS), piecesMask(CROSS))).toEqual(piecesMask(CROSS));
    expect(combineMasks()).toEqual(STICKERS.map(() => false));
  });

  it('lists the pieces a mask touches', () => {
    expect(piecesTouchedBy(piecesMask(['DF', 'DFR']))).toEqual(['DFR', 'DF']);
    expect(piecesTouchedBy(faceMask('U', ['edges'])).sort()).toEqual(['UB', 'UF', 'UL', 'UR']);
    expect(piecesTouchedBy(piecesMask([]))).toEqual([]);
  });
});
