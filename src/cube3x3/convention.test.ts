/**
 * An independent check of how pieces and their turning are described.
 *
 * Our own tests cannot catch a convention that is merely consistent with
 * itself: the code that builds a state from pieces and the code that reads
 * pieces from a state would agree with each other either way. cubejs keeps its
 * own description of the cube as pieces (which piece is where, and how it is
 * twisted or flipped), worked out by its own code from its own move tables. If
 * ours matches it, "twist 1" and "flipped" mean here what they mean there.
 */
import { describe, expect, it } from 'vitest';
import Cube from 'cubejs';
import { ALL_MOVES, FACES, applyMoves, formatMove, formatMoves, seededRandom, solvedState, stateToString, type Move } from '../engine';
import {
  CORNER_NAMES,
  EDGE_NAMES,
  buildEffect,
  describeEffect,
  describeEffectCubies,
  fromCubies,
  randomState,
  toCubies,
  type CubieState,
} from '.';

const solved = solvedState();

/** cubejs's own description of a cube as pieces, in our shape. No values are converted. */
const cubejsPieces = (cube: Cube): CubieState => ({
  corners: cube.cp.map((piece, i) => ({ piece, twist: cube.co[i] as 0 | 1 | 2 })),
  edges: cube.ep.map((piece, i) => ({ piece, flip: cube.eo[i] as 0 | 1 })),
});

describe('our description of the pieces matches cubejs', () => {
  it('the positions are listed in the same order', () => {
    // cubejs documents these orders; ours are the same names in the same places.
    expect(CORNER_NAMES).toEqual(['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB']);
    expect(EDGE_NAMES).toEqual(['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR']);
    expect(cubejsPieces(new Cube())).toEqual(toCubies(solved));
  });

  it('for each of the 18 single moves: same piece in every position, same twist, same flip', () => {
    for (const move of ALL_MOVES) {
      const notation = formatMove(move);
      // cubejs makes the move with its own piece-level move tables.
      expect(toCubies(applyMoves(solved, notation)), notation).toEqual(cubejsPieces(new Cube().move(notation)));
    }
  });

  it('for 300 seeded random move sequences', () => {
    const turns = [1, 2, 3] as const;
    for (let seed = 1; seed <= 300; seed++) {
      const random = seededRandom(seed);
      const moves: Move[] = Array.from({ length: 1 + Math.floor(random() * 40) }, () => ({
        face: FACES[Math.floor(random() * FACES.length)],
        turns: turns[Math.floor(random() * 3)],
      }));
      const notation = formatMoves(moves);
      expect(toCubies(applyMoves(solved, notation)), `seed ${seed}`).toEqual(cubejsPieces(new Cube().move(notation)));
    }
  });

  it('for 300 seeded random states, read by cubejs from their stickers', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const state = randomState(seed);
      // cubejs works the pieces out from the 54 stickers with its own reader.
      const theirs = cubejsPieces(Cube.fromString(stateToString(state)));
      expect(toCubies(state), `seed ${seed}`).toEqual(theirs);
      // So the effect we read is the effect cubejs's pieces describe, and building it gives the state back.
      expect(describeEffect(state)).toEqual(describeEffectCubies(theirs));
      expect(buildEffect(describeEffectCubies(theirs))).toEqual(state);
    }
  });

  it('and the other way: a cube that cubejs writes out from our pieces is the cube we write', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const cubies = toCubies(randomState(seed + 1000));
      const cube = new Cube();
      cube.cp = cubies.corners.map((c) => c.piece);
      cube.co = cubies.corners.map((c) => c.twist);
      cube.ep = cubies.edges.map((e) => e.piece);
      cube.eo = cubies.edges.map((e) => e.flip);
      expect(cube.asString(), `seed ${seed}`).toBe(stateToString(fromCubies(cubies)));
    }
  });
});
