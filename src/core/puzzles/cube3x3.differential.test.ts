/**
 * The 3x3 built by the core against the 3x3 engine as it was before Stage 3:
 * the same sticker numbering, the same 18 face turns, and the same sticker
 * states after random sequences of face turns.
 *
 * The two share no code. The old engine derived its tables from its own layout
 * table; the core derives its own from the cube shape. Since Step 1.2 the old
 * derivation lives on, frozen, in src/oracle/engine3x3, and that is what this
 * test compares with. (src/engine itself now takes its tables from the core, so
 * comparing with it would compare the core with itself.) Notation, scrambles
 * and printing still come from src/engine: they never depended on the tables.
 */
import { describe, expect, it } from 'vitest';
import { formatMove, parseMoves, randomScramble, seededRandom, solvedState as engineSolved, stateToString, type Move, type Turns } from '../../engine';
import { FACES, MOVE_TABLES, STICKERS, applyMove as engineApplyMove } from '../../oracle/engine3x3';
import { applyMove, cubeNotation, cubePuzzle, picture, solvedState, stickerTable, type PuzzleMove } from '..';

const puzzle = cubePuzzle(3);
const notation = cubeNotation(3);

/** An engine move as a core move, through the notation both of them read. */
const toCore = (move: Move): PuzzleMove => notation.parse(formatMove(move))[0];

const EVERY_FACE_TURN: readonly Move[] = FACES.flatMap((face) => ([1, 2, 3] as Turns[]).map((turns) => ({ face, turns })));

describe('core 3x3 against the 3x3 engine as it was before Stage 3', () => {
  it('numbers the stickers the same way', () => {
    expect(puzzle.sites.length).toBe(STICKERS.length);
    puzzle.sites.forEach((site, index) => {
      const sticker = STICKERS[index];
      expect(site.face).toBe(sticker.face);
      // The core's grid is the engine's with every coordinate doubled.
      expect(site.position).toEqual(sticker.cubie.map((v) => v * 2));
      expect(site.normal).toEqual(sticker.normal);
    });
  });

  it('shows the same solved cube', () => {
    expect(picture(puzzle, solvedState(puzzle)).join('')).toBe(stateToString(engineSolved()));
  });

  it('has 18 face turns', () => {
    expect(EVERY_FACE_TURN.length).toBe(18);
    expect(new Set(EVERY_FACE_TURN.map(formatMove)).size).toBe(18);
  });

  it('all 18 face turns give identical sticker states, from solved and from a scrambled cube', () => {
    const scramble = parseMoves(randomScramble(25, 20261010));
    let engineMixed = engineSolved();
    let coreMixed = solvedState(puzzle);
    for (const move of scramble) {
      engineMixed = engineApplyMove(engineMixed, move);
      coreMixed = applyMove(puzzle, coreMixed, toCore(move));
    }
    for (const move of EVERY_FACE_TURN) {
      const name = formatMove(move);
      expect(picture(puzzle, applyMove(puzzle, solvedState(puzzle), toCore(move))).join(''), name).toBe(
        stateToString(engineApplyMove(engineSolved(), move)),
      );
      expect(picture(puzzle, applyMove(puzzle, coreMixed, toCore(move))).join(''), name).toBe(stateToString(engineApplyMove(engineMixed, move)));
    }
  });

  it('all 18 face turns have identical sticker tables', () => {
    for (const move of EVERY_FACE_TURN) {
      expect(Array.from(stickerTable(puzzle, toCore(move))), formatMove(move)).toEqual([...MOVE_TABLES[move.face][move.turns]]);
    }
  });

  it('300 seeded random face-turn sequences give identical sticker states after every move', () => {
    const random = seededRandom(31337);
    let compared = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const length = 1 + Math.floor(random() * 40);
      const sequence = parseMoves(randomScramble(length, seed));
      expect(sequence.length).toBe(length);
      let engineState = engineSolved();
      let coreState = solvedState(puzzle);
      for (const move of sequence) {
        engineState = engineApplyMove(engineState, move);
        coreState = applyMove(puzzle, coreState, toCore(move));
        expect(picture(puzzle, coreState).join('')).toBe(stateToString(engineState));
        compared++;
      }
    }
    // Every one of the 18 turns is used, and the sequences are not all short.
    expect(compared).toBeGreaterThan(300 * 10);
  });

  it('300 sequences of free random turns (the same face may repeat) agree as well', () => {
    const random = seededRandom(424242);
    const used = new Set<string>();
    for (let i = 0; i < 300; i++) {
      let engineState = engineSolved();
      let coreState = solvedState(puzzle);
      const length = 1 + Math.floor(random() * 40);
      for (let k = 0; k < length; k++) {
        const move = EVERY_FACE_TURN[Math.floor(random() * EVERY_FACE_TURN.length)];
        used.add(formatMove(move));
        engineState = engineApplyMove(engineState, move);
        coreState = applyMove(puzzle, coreState, toCore(move));
      }
      expect(picture(puzzle, coreState).join('')).toBe(stateToString(engineState));
    }
    expect(used.size).toBe(18);
  });
});
