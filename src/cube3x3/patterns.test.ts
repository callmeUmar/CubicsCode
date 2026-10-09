import { describe, expect, it } from 'vitest';
import {
  FACES,
  OPPOSITE_FACE,
  STICKERS,
  applyMoves,
  flipAllEdges,
  pieceKind,
  solvedState,
  type Color,
  type CubeState,
  type Face,
  type StickerInfo,
} from '../engine';
import { PATTERN_CHECKS, isPatternId } from './patterns';

const solved = solvedState();

/** Paint a cube sticker by sticker. These need not be reachable cubes: a check only looks at colours. */
const paint = (color: (s: StickerInfo) => Color): CubeState => STICKERS.map(color);
const kind = (s: StickerInfo) => pieceKind(s.cubie);
/** The same state with one sticker changed to another colour. */
const withOneChanged = (state: CubeState, index: number): CubeState =>
  state.map((c, i) => (i === index ? FACES.find((f) => f !== c && f !== STICKERS[i].face)! : c));

// The 2x2 block of each of the faces U, R and F that touches the corner where they meet.
const inBlockAtURF = (s: StickerInfo) => s.cubie.every((x, k) => s.normal[k] !== 0 || x >= 0);
const aroundURF = (s: StickerInfo) => ['U', 'R', 'F'].includes(s.face);
const next: Record<Face, Face> = { U: 'R', R: 'F', F: 'U', D: 'L', L: 'B', B: 'D' };

describe('pattern checks', () => {
  it('every check says in words what it tests', () => {
    for (const [id, check] of Object.entries(PATTERN_CHECKS)) {
      expect(check.says.length, id).toBeGreaterThan(30);
      expect(isPatternId(id)).toBe(true);
    }
    expect(isPatternId('not-a-pattern')).toBe(false);
    expect(isPatternId('toString')).toBe(false);
  });

  it('no check accepts the solved cube', () => {
    for (const [id, check] of Object.entries(PATTERN_CHECKS)) expect(check.test(solved), id).toBe(false);
  });

  it('checkerboard: corners and centre own colour, edges the opposite colour', () => {
    const board = paint((s) => (kind(s) === 'edge' ? OPPOSITE_FACE[s.face] : s.face));
    expect(PATTERN_CHECKS.checkerboard.test(board)).toBe(true);
    expect(PATTERN_CHECKS.checkerboard.test(withOneChanged(board, 1))).toBe(false);
    // Edges in a neighbouring colour instead of the opposite one is not a checkerboard.
    expect(PATTERN_CHECKS.checkerboard.test(paint((s) => (kind(s) === 'edge' ? next[s.face] : s.face)))).toBe(false);
  });

  it('superflip: exactly every edge flipped in place', () => {
    const superflip = flipAllEdges(solved);
    expect(PATTERN_CHECKS.superflip.test(superflip)).toBe(true);
    // Flip one edge back (swap its two stickers): no longer the superflip.
    const [a, b] = STICKERS.filter((s) => s.cubie.join() === '0,1,1').map((s) => s.index);
    const oneBack = superflip.map((c, i) => (i === a ? superflip[b] : i === b ? superflip[a] : c));
    expect(PATTERN_CHECKS.superflip.test(oneBack)).toBe(false);
  });

  it('six spots: eight outer stickers of one other colour on all six faces', () => {
    const spots = paint((s) => (kind(s) === 'center' ? s.face : next[s.face]));
    expect(PATTERN_CHECKS['six-spots'].test(spots)).toBe(true);
    expect(PATTERN_CHECKS['six-spots'].test(withOneChanged(spots, 0))).toBe(false);
    // Only four spotted faces is not six spots.
    const four = paint((s) => (kind(s) === 'center' || 'UD'.includes(s.face) ? s.face : OPPOSITE_FACE[s.face]));
    expect(PATTERN_CHECKS['six-spots'].test(four)).toBe(false);
  });

  it('four spots: four spotted faces and two opposite solved faces', () => {
    const four = paint((s) => (kind(s) === 'center' || 'UD'.includes(s.face) ? s.face : OPPOSITE_FACE[s.face]));
    expect(PATTERN_CHECKS['four-spots'].test(four)).toBe(true);
    expect(PATTERN_CHECKS['four-spots'].test(withOneChanged(four, 0))).toBe(false);
    // Six spots has no solved face.
    expect(PATTERN_CHECKS['four-spots'].test(paint((s) => (kind(s) === 'center' ? s.face : next[s.face])))).toBe(false);
    // Two solved faces that are neighbours, not opposites, do not count.
    const neighbours = paint((s) => (kind(s) === 'center' || 'UF'.includes(s.face) ? s.face : OPPOSITE_FACE[s.face]));
    expect(PATTERN_CHECKS['four-spots'].test(neighbours)).toBe(false);
  });

  it('cross on every face: plus sign in the own colour, corners in other colours', () => {
    const crosses = paint((s) => (kind(s) === 'corner' ? next[s.face] : s.face));
    expect(PATTERN_CHECKS['cross-on-every-face'].test(crosses)).toBe(true);
    // One corner sticker showing its face's colour spoils that face's cross.
    const corner = STICKERS.find((s) => kind(s) === 'corner')!.index;
    expect(PATTERN_CHECKS['cross-on-every-face'].test(crosses.map((c, i) => (i === corner ? STICKERS[i].face : c)))).toBe(false);
    // An edge sticker in another colour breaks the plus sign.
    expect(PATTERN_CHECKS['cross-on-every-face'].test(withOneChanged(crosses, 1))).toBe(false);
  });

  it('cube in a cube: 2x2 block in the own colour and a one-colour L, on the three faces of a corner', () => {
    const nested = paint((s) => (aroundURF(s) && !inBlockAtURF(s) ? next[s.face] : s.face));
    expect(PATTERN_CHECKS['cube-in-a-cube'].test(nested)).toBe(true);
    // An L made of two colours fails.
    const border = STICKERS.find((s) => s.face === 'U' && !inBlockAtURF(s))!.index;
    expect(PATTERN_CHECKS['cube-in-a-cube'].test(nested.map((c, i) => (i === border ? 'D' : c)))).toBe(false);
    // The pattern on only two of the three faces fails.
    const twoFaces = paint((s) => ('UR'.includes(s.face) && !inBlockAtURF(s) ? next[s.face] : s.face));
    expect(PATTERN_CHECKS['cube-in-a-cube'].test(twoFaces)).toBe(false);
    // It is found at whichever corner it sits: turn the whole picture over.
    const atAnotherCorner = paint((s) => {
      const around = ['D', 'L', 'B'].includes(s.face);
      const inBlock = s.cubie.every((x, k) => s.normal[k] !== 0 || x <= 0);
      return around && !inBlock ? next[s.face] : s.face;
    });
    expect(PATTERN_CHECKS['cube-in-a-cube'].test(atAnotherCorner)).toBe(true);
  });

  it('cube in a cube in a cube: three nested regions in three colours', () => {
    const colorAt = (s: StickerInfo): Color => {
      if (!aroundURF(s)) return s.face;
      if (!inBlockAtURF(s)) return next[s.face];
      return kind(s) === 'corner' ? next[next[s.face]] : s.face;
    };
    const nested = paint(colorAt);
    expect(PATTERN_CHECKS['cube-in-a-cube-in-a-cube'].test(nested)).toBe(true);
    // With the corner sticker in the face's own colour it is only a cube in a cube.
    const twoLevels = paint((s) => (aroundURF(s) && !inBlockAtURF(s) ? next[s.face] : s.face));
    expect(PATTERN_CHECKS['cube-in-a-cube-in-a-cube'].test(twoLevels)).toBe(false);
    expect(PATTERN_CHECKS['cube-in-a-cube'].test(nested)).toBe(false);
    // Corner sticker and L in the same colour: only two colours, so it fails.
    const sameColours = paint((s) => (aroundURF(s) && (kind(s) === 'corner' || !inBlockAtURF(s)) && !(inBlockAtURF(s) && kind(s) !== 'corner') ? next[s.face] : s.face));
    expect(PATTERN_CHECKS['cube-in-a-cube-in-a-cube'].test(sameColours)).toBe(false);
  });

  it('vertical stripes: single-colour columns on the four side faces, middle one in the own colour', () => {
    const side = (s: StickerInfo) => 'FRBL'.includes(s.face);
    const stripes = paint((s) => (side(s) && s.col !== 1 ? OPPOSITE_FACE[s.face] : s.face));
    expect(PATTERN_CHECKS['vertical-stripes'].test(stripes)).toBe(true);
    // Stripes running sideways are not vertical.
    const sideways = paint((s) => (side(s) && s.row !== 1 ? OPPOSITE_FACE[s.face] : s.face));
    expect(PATTERN_CHECKS['vertical-stripes'].test(sideways)).toBe(false);
    // One side face left plain fails.
    const three = paint((s) => ('FRB'.includes(s.face) && s.col !== 1 ? OPPOSITE_FACE[s.face] : s.face));
    expect(PATTERN_CHECKS['vertical-stripes'].test(three)).toBe(false);
    // What the top and bottom look like is not part of the check.
    expect(PATTERN_CHECKS['vertical-stripes'].test(stripes.map((c, i) => (STICKERS[i].face === 'U' && i !== 4 ? 'D' : c)))).toBe(true);
  });

  it('a real cube state can pass: the checkerboard made by six half turns', () => {
    expect(PATTERN_CHECKS.checkerboard.test(applyMoves(solved, 'R2 L2 U2 D2 F2 B2'))).toBe(true);
  });
});
