import { describe, expect, it } from 'vitest';
import { FACES, STICKERS, solvedState, stateToString, type Face } from '../engine';
import { checkReachable, cubeShowingFace, faceRows, piecesOnFace, readCubies } from '.';

const solved = solvedState();

describe('faceRows and piecesOnFace', () => {
  it('reads a face as three rows of three, head on', () => {
    for (const face of FACES) expect(faceRows(solved, face)).toEqual([face.repeat(3), face.repeat(3), face.repeat(3)]);
    // A face has four corners and four edges around its centre.
    expect(piecesOnFace('F')).toEqual(['URF', 'UFL', 'DFR', 'DLF', 'UF', 'DF', 'FR', 'FL']);
    for (const face of FACES) expect(piecesOnFace(face)).toHaveLength(8);
  });
});

describe('cubeShowingFace', () => {
  const smileCorner = ['FUU', 'UFF', 'UUU'];

  it('builds a cube that shows the wanted stickers on the face and can be reached by turning', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const cube = cubeShowingFace('F', smileCorner, seed);
      expect(faceRows(cube, 'F'), `seed ${seed}`).toEqual(smileCorner);
      expect(checkReachable(cube), `seed ${seed}`).toMatchObject({ physical: true, reachable: true });
      expect(readCubies(cube).ok).toBe(true);
      // Every colour still appears nine times and every centre is in place.
      for (const face of FACES) {
        expect(cube.filter((color) => color === face), `seed ${seed}`).toHaveLength(9);
        expect(faceRows(cube, face)[1][1]).toBe(face);
      }
    }
  });

  it('the same seed gives the same cube, and other seeds fill in the rest differently', () => {
    expect(cubeShowingFace('F', smileCorner, 7)).toEqual(cubeShowingFace('F', smileCorner, 7));
    const cubes = new Set(Array.from({ length: 30 }, (_, i) => stateToString(cubeShowingFace('F', smileCorner, i + 1))));
    expect(cubes.size).toBe(30);
  });

  it('works for every face, for any mix of colours around the centre', () => {
    const others = (face: Face) => FACES.filter((f) => f !== face);
    for (const face of FACES) {
      const [a, b, c, d, e] = others(face);
      // One colour all round; five colours mixed; the face's own colour (the solved face).
      for (const rows of [
        [a + a + a, a + face + a, a + a + a],
        [a + b + c, d + face + e, e + a + b],
        [face.repeat(3), face.repeat(3), face.repeat(3)],
      ]) {
        for (const seed of [1, 2, 3]) {
          const cube = cubeShowingFace(face, rows, seed);
          expect(faceRows(cube, face), `${face} ${rows.join('/')}`).toEqual(rows);
          expect(checkReachable(cube).reachable, `${face} ${rows.join('/')}`).toBe(true);
        }
      }
    }
  });

  it('eight stickers of one colour use all four corners and all four edges of that colour', () => {
    const cube = cubeShowingFace('F', ['UUU', 'UFU', 'UUU'], 5);
    const reading = readCubies(cube);
    if (!reading.ok) throw new Error('not a cube');
    // No yellow sticker is left anywhere but on the front face and the top centre.
    const yellow = STICKERS.filter((sticker) => cube[sticker.index] === 'U').map((sticker) => sticker.face);
    expect(yellow.filter((face) => face === 'F')).toHaveLength(8);
    expect(yellow.filter((face) => face === 'U')).toHaveLength(1);
  });

  it('refuses a face that is not three rows of three face letters, or whose centre is wrong', () => {
    expect(() => cubeShowingFace('F', ['UUU', 'UFU'], 1)).toThrow('A face is three rows of three letters');
    expect(() => cubeShowingFace('F', ['UUU', 'UFU', 'UUX'], 1)).toThrow('A face is three rows of three letters');
    expect(() => cubeShowingFace('F', ['UUU', 'UUU', 'UUU'], 1)).toThrow('The middle of face F must be F: centres never move.');
  });
});
