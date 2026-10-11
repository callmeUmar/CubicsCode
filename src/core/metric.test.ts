import { describe, expect, it } from 'vitest';
import { applyMoves, countMoves, cubeNotation, cubePuzzle, sameBlock, sameState, simplifyMoves, solvedState, turnedMove, rotateWhole, applyMove, allMoves, seededRandom } from '.';
import { randomMoves } from './testing/puzzleSuite';

const count = (size: number, text: string) => countMoves(cubePuzzle(size), cubeNotation(size).parse(text));
const simplified = (size: number, text: string) => cubeNotation(size).format(simplifyMoves(cubePuzzle(size), cubeNotation(size).parse(text)));

describe('countMoves: the block turn metric', () => {
  it('a face turn, a wide turn and a single inner layer each count 1, by any amount', () => {
    expect(count(5, 'R')).toBe(1);
    expect(count(5, "R'")).toBe(1);
    expect(count(5, 'R2')).toBe(1);
    expect(count(5, 'Rw')).toBe(1);
    expect(count(5, "3Rw'")).toBe(1);
    expect(count(5, '2R')).toBe(1);
    expect(count(5, '2-3Rw2')).toBe(1);
    expect(count(5, "R U R' U'")).toBe(4);
    expect(count(5, '')).toBe(0);
  });

  it('a turn of the whole cube counts 0', () => {
    expect(count(4, 'x')).toBe(0);
    expect(count(4, "x y2 z'")).toBe(0);
    expect(count(4, 'R x U')).toBe(2);
  });

  it('a run of turns of the same block counts 1, even if it cancels, as on the 3x3 track', () => {
    expect(count(4, 'R R')).toBe(1);
    expect(count(4, 'R2 R')).toBe(1);
    expect(count(4, "R R'")).toBe(1);
    expect(count(4, 'Rw Rw Rw')).toBe(1);
    expect(count(4, 'R U R')).toBe(3);
  });

  it('different blocks do not merge, even on the same axis', () => {
    expect(count(4, 'R Rw')).toBe(2);
    expect(count(4, 'R 2R')).toBe(2);
    expect(count(4, 'R L')).toBe(2);
    expect(sameBlock(cubeNotation(4).parse('R')[0], cubeNotation(4).parse("R'")[0])).toBe(true);
    expect(sameBlock(cubeNotation(4).parse('R')[0], cubeNotation(4).parse('Rw')[0])).toBe(false);
  });

  it('a turn of the whole cube ends a run: the same layer then holds other pieces', () => {
    expect(count(3, 'R x R')).toBe(2);
    expect(count(3, 'R R x R R')).toBe(2);
  });

  it('on the 3x3 with face turns it is the half-turn metric of the 3x3 engine', async () => {
    const engine = await import('../engine');
    const random = seededRandom(31);
    for (let i = 0; i < 100; i++) {
      // Free random face turns, so that repeated faces occur.
      const text = Array.from({ length: 1 + Math.floor(random() * 15) }, () => 'URFDLB'[Math.floor(random() * 6)] + ['', "'", '2'][Math.floor(random() * 3)]).join(' ');
      expect(count(3, text), text).toBe(engine.countMoves(text));
    }
  });
});

describe('simplifyMoves', () => {
  it('merges runs of one block and drops runs that cancel', () => {
    expect(simplified(4, 'R R')).toBe('R2');
    expect(simplified(4, "R R'")).toBe('');
    expect(simplified(4, 'R2 R2')).toBe('');
    expect(simplified(4, "Rw Rw Rw")).toBe("Rw'");
    expect(simplified(4, "R U U' R'")).toBe('');
    expect(simplified(4, "R U U' R")).toBe('R2');
    expect(simplified(4, 'R Rw')).toBe('R Rw');
    expect(simplified(4, "x x'")).toBe('');
  });

  it('never changes what a sequence does, and never counts more', () => {
    for (const size of [2, 3, 4, 5, 6, 7]) {
      const puzzle = cubePuzzle(size);
      const random = seededRandom(70 + size);
      const solved = solvedState(puzzle);
      for (let i = 0; i < 30; i++) {
        // Few layers to choose from, so that runs and cancellations really occur.
        const sequence = randomMoves(puzzle, random, 40).map((move) => ({ ...move, from: move.from % 2, to: move.from % 2 }));
        const simple = simplifyMoves(puzzle, sequence);
        expect(sameState(applyMoves(puzzle, solved, simple), applyMoves(puzzle, solved, sequence))).toBe(true);
        expect(countMoves(puzzle, simple)).toBeLessThanOrEqual(countMoves(puzzle, sequence));
        // Nothing left to merge.
        simple.forEach((move, k) => {
          if (k > 0) expect(sameBlock(move, simple[k - 1])).toBe(false);
        });
        expect(simplifyMoves(puzzle, simple)).toEqual(simple);
      }
    }
  });
});

describe('turnedMove: a move carried along by a turn of the whole puzzle', () => {
  it('doing the move and then turning the puzzle is turning the puzzle and then doing the carried move', () => {
    for (const size of [2, 3, 4, 5]) {
      const puzzle = cubePuzzle(size);
      const random = seededRandom(90 + size);
      const mixed = applyMoves(puzzle, solvedState(puzzle), randomMoves(puzzle, random, 30));
      for (const move of allMoves(puzzle)) {
        for (let r = 0; r < puzzle.rotations.size; r++) {
          const carried = turnedMove(puzzle, move, r);
          expect(sameState(applyMove(puzzle, rotateWhole(puzzle, mixed, r), carried), rotateWhole(puzzle, applyMove(puzzle, mixed, move), r))).toBe(true);
        }
      }
    }
  });

  it('for example, with the cube turned by y, what was the front face is now on the left', () => {
    const puzzle = cubePuzzle(3);
    const notation = cubeNotation(3);
    const y = puzzle.turnRotation[1][1];
    // y turns the cube like U: the front goes to the left.
    expect(notation.formatMove(turnedMove(puzzle, notation.parse('F')[0], y))).toBe('L');
    expect(notation.formatMove(turnedMove(puzzle, notation.parse("R'")[0], y))).toBe("F'");
    expect(notation.formatMove(turnedMove(puzzle, notation.parse('U2')[0], y))).toBe('U2');
    expect(notation.formatMove(turnedMove(puzzle, notation.parse('F')[0], 0))).toBe('F');
  });
});
