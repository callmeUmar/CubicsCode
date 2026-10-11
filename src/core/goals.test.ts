import { describe, expect, it } from 'vitest';
import {
  CUBE_SIZES,
  applyMove,
  applyMoves,
  buildToolkit,
  cubeNotation,
  cubePuzzle,
  isPictureReachable,
  isSolved,
  lookAlikes,
  picture,
  pictureGoalTest,
  randomState,
  rotateWhole,
  sameState,
  seededRandom,
  sequenceOrder,
  solvedState,
  stateFromPicture,
  type PuzzleState,
} from '.';
import { orderByRepeating } from '../engine';
import { exchanged, turnedInPlace } from './testing/assemblies';
import { randomMoves } from './testing/puzzleSuite';

const state = (size: number, text: string) => applyMoves(cubePuzzle(size), solvedState(cubePuzzle(size)), cubeNotation(size).parse(text));

describe('pictureGoalTest', () => {
  it('with every place counting and the puzzle held any way, the solved picture is the solved rule', () => {
    for (const size of CUBE_SIZES) {
      const puzzle = cubePuzzle(size);
      const test = pictureGoalTest(puzzle, picture(puzzle, solvedState(puzzle)), undefined);
      const random = seededRandom(800 + size);
      for (let i = 0; i < 20; i++) {
        const candidate = applyMoves(puzzle, solvedState(puzzle), randomMoves(puzzle, random, i % 4));
        expect(test(candidate)).toBe(isSolved(puzzle, candidate));
      }
    }
  });

  it('held any way: a goal is reached whichever way round the puzzle is', () => {
    const puzzle = cubePuzzle(4);
    const goalState = state(4, "Rw U2 F'");
    const test = pictureGoalTest(puzzle, picture(puzzle, goalState), undefined);
    for (let r = 0; r < puzzle.rotations.size; r++) expect(test(rotateWhole(puzzle, goalState, r))).toBe(true);
    expect(test(state(4, "Rw U2 F"))).toBe(false);
    expect(test(solvedState(puzzle))).toBe(false);
  });

  it('as shown: only the way round in the picture counts', () => {
    const puzzle = cubePuzzle(4);
    const goalState = state(4, "Rw U2 F'");
    const test = pictureGoalTest(puzzle, picture(puzzle, goalState), undefined, 'asShown');
    expect(test(goalState)).toBe(true);
    let others = 0;
    for (let r = 1; r < puzzle.rotations.size; r++) if (test(rotateWhole(puzzle, goalState, r))) others++;
    expect(others).toBe(0);
  });

  it('a mask counts only some places', () => {
    const puzzle = cubePuzzle(4);
    const solvedPicture = picture(puzzle, solvedState(puzzle));
    // Only the top face counts: the 16 places of U.
    const topOnly = solvedPicture.map((_, i) => i < 16);
    const top = pictureGoalTest(puzzle, solvedPicture, topOnly, 'asShown');
    expect(top(solvedState(puzzle))).toBe(true);
    // A turn of the bottom face leaves the top face alone; a turn of the right face does not.
    expect(top(state(4, 'D'))).toBe(true);
    expect(top(state(4, 'R'))).toBe(false);
    // The top face itself turned: still all one colour.
    expect(top(state(4, 'U'))).toBe(true);
    // Held any way, the cube turned over still has a face of the top colour to offer once it is turned back.
    const any = pictureGoalTest(puzzle, solvedPicture, topOnly);
    expect(any(state(4, 'x2 D'))).toBe(true);
    expect(top(state(4, 'x2'))).toBe(false);
    expect(any(state(4, 'R'))).toBe(false);
  });

  it('look-alike pieces stand in for each other, and unseen turns do not matter', () => {
    const puzzle = cubePuzzle(5);
    const toolkit = buildToolkit(puzzle);
    const solved = solvedState(puzzle);
    const test = pictureGoalTest(puzzle, picture(puzzle, solved), undefined, 'asShown');
    const [a, b] = lookAlikes(toolkit).groups[0];
    expect(test(exchanged(solved, a, b))).toBe(true);
    expect(test(turnedInPlace(toolkit, solved, puzzle.reference[0], 1))).toBe(true);
    expect(sameState(exchanged(solved, a, b), solved)).toBe(false);
  });

  it('with nothing counting, everything matches', () => {
    const puzzle = cubePuzzle(2);
    const test = pictureGoalTest(puzzle, picture(puzzle, solvedState(puzzle)), new Array(24).fill(false));
    expect(test(state(2, "R U F'"))).toBe(true);
  });

  it('refuses a picture or a mask of the wrong size', () => {
    const puzzle = cubePuzzle(3);
    expect(() => pictureGoalTest(puzzle, ['U'], undefined)).toThrow(/has 54 stickers \(got 1\)/);
    expect(() => pictureGoalTest(puzzle, picture(puzzle, solvedState(puzzle)), [true])).toThrow(/has 54 entries \(got 1\)/);
  });
});

describe('stateFromPicture', () => {
  it('gives a state that shows the picture, for random states of every size', () => {
    for (const size of CUBE_SIZES) {
      const puzzle = cubePuzzle(size);
      const toolkit = buildToolkit(puzzle);
      const random = seededRandom(820 + size);
      for (let i = 0; i < 10; i++) {
        const shown = picture(puzzle, rotateWhole(puzzle, randomState(toolkit, random), i));
        const rebuilt = stateFromPicture(toolkit, shown) as PuzzleState;
        expect(rebuilt).not.toBeNull();
        expect(picture(puzzle, rebuilt)).toEqual(shown);
        // What a sequence does to the picture does not depend on which of the look-alike states was built.
        const moves = randomMoves(puzzle, random, 10);
        expect(isPictureReachable(toolkit, picture(puzzle, applyMoves(puzzle, rebuilt, moves)))).toBe(true);
      }
    }
  });

  it('gives null for a picture no assembly of the pieces shows', () => {
    const toolkit = buildToolkit(cubePuzzle(3));
    const solvedPicture = picture(toolkit.puzzle, solvedState(toolkit.puzzle));
    const recoloured = [...solvedPicture];
    recoloured[0] = 'D';
    expect(stateFromPicture(toolkit, recoloured)).toBeNull();
    expect(stateFromPicture(toolkit, solvedPicture.slice(2))).toBeNull();
    // An unreachable picture of real pieces is still a state.
    const corner = toolkit.puzzle.pieces.find((piece) => piece.stickers.length === 3)!;
    const twisted = picture(toolkit.puzzle, turnedInPlace(toolkit, solvedState(toolkit.puzzle), corner.index, 1));
    expect(stateFromPicture(toolkit, twisted)).not.toBeNull();
    expect(isPictureReachable(toolkit, twisted)).toBe(false);
  });
});

describe('sequenceOrder', () => {
  it('a single turn has the order of its angle', () => {
    for (const size of CUBE_SIZES) {
      const puzzle = cubePuzzle(size);
      const n = cubeNotation(size);
      expect(sequenceOrder(puzzle, n.parse('R'))).toBe(4);
      expect(sequenceOrder(puzzle, n.parse('U2'))).toBe(2);
      expect(sequenceOrder(puzzle, n.parse('x'))).toBe(4);
      expect(sequenceOrder(puzzle, [])).toBe(1);
    }
  });

  it('is the number of repeats that really brings the identical state back, and no fewer', () => {
    for (const size of CUBE_SIZES) {
      const puzzle = cubePuzzle(size);
      const random = seededRandom(840 + size);
      const mixed = applyMoves(puzzle, solvedState(puzzle), randomMoves(puzzle, random, 20));
      for (let i = 0; i < 6; i++) {
        const sequence = randomMoves(puzzle, random, 1 + Math.floor(random() * 3));
        const order = sequenceOrder(puzzle, sequence);
        if (order > 3000) continue;
        let current = mixed;
        let first = 0;
        for (let repeat = 1; repeat <= order; repeat++) {
          for (const move of sequence) current = applyMove(puzzle, current, move);
          if (first === 0 && sameState(current, mixed)) first = repeat;
        }
        expect(first).toBe(order);
      }
    }
  });

  it('on the 3x3 it can be longer than what the stickers show, because centres turn unseen', () => {
    const puzzle = cubePuzzle(3);
    const n = cubeNotation(3);
    // R U: the stickers are back after 105 repeats (the 3x3 engine's count); the pieces need more, because
    // the two face centres have by then been turned 105 quarter turns each, which is not a whole turn.
    const stickers = orderByRepeating('R U');
    const pieces = sequenceOrder(puzzle, n.parse('R U'));
    expect(stickers).toBe(105);
    expect(pieces % stickers).toBe(0);
    expect(pieces).toBe(420);
    // A sequence that turns each centre a whole number of times agrees with the stickers.
    expect(sequenceOrder(puzzle, n.parse("R U R' U'"))).toBe(orderByRepeating("R U R' U'"));
  });
});
