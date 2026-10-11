/**
 * MIX on the puzzles of the shared core (Stage 3, Step 1.7).
 *
 * The acceptance tests of the step are here: every generated MIX state is
 * reachable, and every scramble text that is shown produces its start (see
 * checkPuzzleMix). The levels that take long to prove on the big cubes are in
 * puzzleMix.slow.ts (`npm run test:slow`).
 */
import { describe, expect, it } from 'vitest';
import { allMoves, isWholeTurn } from '../core/frame';
import { isReachable } from '../core/group/toolkit';
import { countMoves } from '../core/metric';
import { applyMoves, isSolved, sameState, solvedState, type PuzzleState } from '../core/model';
import { seededRandom } from '../core/random';
import { cubeKit } from '../puzzles/cubeKit';
import { PUZZLE_IDS } from '../puzzles/registry';
import { solve3x3InNode } from '../solvers/node';
import { MIX_LEVELS, type MixLevel } from './generate';
import { generatePuzzleMix, needsAtLeast, outerBlockMoves, randomMoves, randomMovesMix, randomStateMix } from './puzzleMix';
import { checkPuzzleMix } from './puzzleMixChecks';
import { PUZZLE_MIX_PLANS, levelSays, mixPlan, type HardMix } from './puzzleMixPlan';

const make = (puzzleId: string, level: MixLevel, seed: number) => generatePuzzleMix(puzzleId, level, seededRandom(seed), solve3x3InNode);

describe('the MIX plans', () => {
  it('there is one for every puzzle but the 3x3, whose MIX is its own', () => {
    expect(Object.keys(PUZZLE_MIX_PLANS).sort()).toEqual(PUZZLE_IDS.filter((id) => id !== '3x3').sort());
    expect(mixPlan('3x3')).toBeUndefined();
    expect(mixPlan('megaminx')).toBeUndefined();
    // A name every object has is not a puzzle.
    expect(mixPlan('toString')).toBeUndefined();
  });

  it('Hard is a random state on the 2x2 and 4x4 and random moves above, as the WCA scrambles each', () => {
    expect(PUZZLE_MIX_PLANS['2x2'].hard).toEqual({ kind: 'random state', atLeast: 4, scrambleText: true });
    expect(PUZZLE_MIX_PLANS['4x4'].hard).toEqual({ kind: 'random state', atLeast: 2, scrambleText: false });
    expect(['5x5', '6x6', '7x7'].map((id) => PUZZLE_MIX_PLANS[id].hard)).toEqual([
      { kind: 'random moves', length: 60, atLeast: 2 },
      { kind: 'random moves', length: 80, atLeast: 2 },
      { kind: 'random moves', length: 100, atLeast: 2 },
    ]);
  });

  it('says what each level is', () => {
    expect(MIX_LEVELS.map((level) => levelSays(PUZZLE_MIX_PLANS['2x2'], level))).toEqual(['2 or 3 moves from solved', '4 or 5 moves from solved', 'a completely random position']);
    expect(MIX_LEVELS.map((level) => levelSays(PUZZLE_MIX_PLANS['7x7'], level))).toEqual(['2 or 3 moves from solved', '4 moves from solved', 'scrambled with 100 random moves']);
  });
});

describe('MIX on the 2x2: every level, many puzzles', () => {
  it.each(MIX_LEVELS)('%s', async (level) => {
    const optima = new Set<number | null>();
    for (let seed = 1; seed <= 25; seed++) {
      const mix = await make('2x2', level, seed);
      checkPuzzleMix(mix);
      optima.add(mix.optimum);
    }
    // Both lengths of a short level turn up, and Hard is not always the same distance.
    expect(optima.size).toBeGreaterThan(1);
  });

  it('a Hard scramble turns only the three faces that leave one corner alone, like an official one', async () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { scramble } = await make('2x2', 'Hard', seed);
      for (const name of scramble!.split(' ')) expect(name).toMatch(/^[URF]['2]?$/);
    }
  });

  it('a random state that needs fewer than 4 moves is thrown away and another is drawn (Regulation 4b3b)', async () => {
    // Only 385 of the 3,674,160 states are that close, so they are handed in here on purpose.
    const kit = cubeKit(2);
    const plan = PUZZLE_MIX_PLANS['2x2'].hard as Extract<HardMix, { kind: 'random state' }>;
    const after = (text: string) => applyMoves(kit.puzzle, solvedState(kit.puzzle), kit.notation.parse(text));
    const far = after("R U' F2 R F' U2 R'");
    const drawn = [after(''), after('x y2'), after('R'), after('R U'), after("R U F'"), far, after('F')];
    let draws = 0;
    const mix = await randomStateMix(kit, plan, () => drawn[draws++], solve3x3InNode);
    // The first five need 0, 0, 1, 2 and 3 moves; the sixth is the first that is far enough.
    expect(draws).toBe(6);
    expect(sameState(Uint16Array.from(mix.start), far)).toBe(true);
    expect(mix.optimum).toBeGreaterThanOrEqual(4);
    checkPuzzleMix(mix);
  });

  it('gives up, saying so, if nothing far enough is ever drawn', async () => {
    const kit = cubeKit(2);
    const plan = PUZZLE_MIX_PLANS['2x2'].hard as Extract<HardMix, { kind: 'random state' }>;
    const near = applyMoves(kit.puzzle, solvedState(kit.puzzle), kit.notation.parse('R U'));
    await expect(randomStateMix(kit, plan, () => near, solve3x3InNode)).rejects.toThrow('No random state of the 2x2 cube that needs at least 4 moves turned up in 1000 tries.');
  });
});

describe('MIX on the 4x4', () => {
  it('Easy: a few moves, proven', async () => {
    for (let seed = 1; seed <= 6; seed++) checkPuzzleMix(await make('4x4', 'Easy', seed));
  });

  it('Medium: 4 or 5 moves, proven', async () => {
    checkPuzzleMix(await make('4x4', 'Medium', 1));
  }, 60_000);

  it('Hard: a random state, with no scramble shown and nothing claimed about its solution', async () => {
    const starts = new Set<string>();
    for (let seed = 1; seed <= 6; seed++) {
      const mix = await make('4x4', 'Hard', seed);
      checkPuzzleMix(mix);
      starts.add(mix.start.join(' '));
    }
    expect(starts.size).toBe(6);
  });
});

describe('the "at least 2 moves" rule of the other puzzles (Regulation 4b3)', () => {
  it('4x4: a random state that is solved, or one move from solved, is thrown away', async () => {
    const kit = cubeKit(4);
    const plan = PUZZLE_MIX_PLANS['4x4'].hard as Extract<HardMix, { kind: 'random state' }>;
    const after = (text: string) => applyMoves(kit.puzzle, solvedState(kit.puzzle), kit.notation.parse(text));
    const far = after('Rw U');
    // Solved, solved and held differently, one move, one move in disguise (the two halves of an axis), then two moves.
    const drawn = [after(''), after('z'), after("2R'"), after('Rw2 Lw2 Uw'), far];
    let draws = 0;
    const mix = await randomStateMix(kit, plan, () => drawn[draws++], solve3x3InNode);
    expect(draws).toBe(5);
    expect(sameState(Uint16Array.from(mix.start), far)).toBe(true);
    expect([mix.scramble, mix.solution, mix.optimum]).toEqual([null, null, null]);
  });

  it('a puzzle with no exact solver cannot be asked for a scramble of a random state', async () => {
    const kit = cubeKit(4);
    const state = applyMoves(kit.puzzle, solvedState(kit.puzzle), kit.notation.parse('Rw U'));
    await expect(randomStateMix(kit, { kind: 'random state', atLeast: 2, scrambleText: true }, () => state, solve3x3InNode)).rejects.toThrow(
      'The 4x4 cube has no exact solver, so its random states have no scramble to show.',
    );
  });

  it('random moves that end one move from solved are thrown away', () => {
    // One random move is always one move from solved, so asking for "one move, at least two away" must fail.
    expect(() => randomMovesMix(cubeKit(5), { kind: 'random moves', length: 1, atLeast: 2 }, seededRandom(1))).toThrow(
      'No scramble of 1 random moves that needs at least 2 moves turned up on the 5x5 cube in 1000 tries.',
    );
    // And two random moves are kept as soon as they are two moves away.
    const mix = randomMovesMix(cubeKit(5), { kind: 'random moves', length: 2, atLeast: 2 }, seededRandom(1));
    expect(mix.scramble!.split(' ')).toHaveLength(2);
  });
});

describe.each(['5x5', '6x6', '7x7'])('MIX on the %s', (puzzleId) => {
  it('Easy: a few moves, proven', async () => {
    for (let seed = 1; seed <= 2; seed++) checkPuzzleMix(await make(puzzleId, 'Easy', seed));
  }, 60_000);

  it('Hard: random moves, shown as the scramble', async () => {
    for (let seed = 1; seed <= 3; seed++) checkPuzzleMix(await make(puzzleId, 'Hard', seed));
  }, 60_000);
});

describe('the same random numbers make the same puzzle', () => {
  it.each(['2x2', '4x4', '5x5'])('%s', async (puzzleId) => {
    for (const level of ['Easy', 'Hard'] as const) {
      expect(await make(puzzleId, level, 77)).toEqual(await make(puzzleId, level, 77));
      expect(await make(puzzleId, level, 77)).not.toEqual(await make(puzzleId, level, 78));
    }
  });
});

describe('no MIX for a puzzle without a plan', () => {
  it.each(['3x3', 'megaminx', '', 'toString'])('%j is refused', async (puzzleId) => {
    await expect(make(puzzleId, 'Easy', 1)).rejects.toThrow(`MIX has no puzzles for "${puzzleId}".`);
  });
});

describe('outerBlockMoves: the moves the WCA has names for', () => {
  it.each([
    [2, 9],
    [3, 18],
    [4, 27],
    [5, 36],
    [6, 45],
    [7, 54],
  ])('%ix%i has %i', (size, count) => {
    const { puzzle, notation } = cubeKit(size);
    const moves = outerBlockMoves(puzzle);
    expect(moves).toHaveLength(count);
    // Each is a face or a face with layers behind it, never an inner layer alone or the whole puzzle.
    for (const move of moves) {
      expect(notation.formatMove(move)).toMatch(/^(?:[URFDLB]|[2-9]?[URFDLB]w)['2]?$/);
      expect(isWholeTurn(puzzle, move)).toBe(false);
    }
    expect(new Set(moves.map((move) => notation.formatMove(move))).size).toBe(count);
  });

  it('no two of them are the same move with the puzzle held differently', () => {
    // A block and the rest of its axis turned the other way differ only by a turn of the whole puzzle.
    for (const size of [2, 3, 4, 5, 6, 7]) {
      const { puzzle } = cubeKit(size);
      const moves = outerBlockMoves(puzzle);
      const key = (axis: number, from: number, to: number, turns: number) => `${axis}:${from}-${to}:${turns}`;
      const listed = new Set(moves.map((move) => key(move.axis, move.from, move.to, move.turns)));
      for (const move of moves) {
        const { layerCount, order } = puzzle.axes[move.axis];
        const rest = move.from === 0 ? { from: move.to + 1, to: layerCount - 1 } : { from: 0, to: move.from - 1 };
        expect(listed.has(key(move.axis, rest.from, rest.to, order - move.turns)), `size ${size}`).toBe(false);
      }
    }
  });

  it('together they reach every state: the whole puzzle is still within their reach', () => {
    // Every single-layer turn is two of them, one undoing part of the other, so nothing is lost by using only these.
    for (const size of [4, 5, 6, 7]) {
      const { puzzle } = cubeKit(size);
      const solved = solvedState(puzzle);
      const outer = outerBlockMoves(puzzle);
      const key = (state: PuzzleState) => Array.from({ length: state.length }, (_, piece) => state[piece]).join(' ');
      const pictures = new Set(outer.flatMap((a) => outer.map((b) => key(applyMoves(puzzle, solved, [a, b])))));
      const single = allMoves(puzzle).filter((move) => move.from === move.to && move.from > 0 && move.from < puzzle.axes[move.axis].layerCount - 1);
      for (const move of single) {
        // Up to how the puzzle is held: the state itself, or the one with the other half turned instead.
        const { layerCount, order } = puzzle.axes[move.axis];
        const direct = key(applyMoves(puzzle, solved, [move]));
        const others = key(
          applyMoves(puzzle, solved, [
            { axis: move.axis, from: 0, to: move.from - 1, turns: order - move.turns },
            { axis: move.axis, from: move.from + 1, to: layerCount - 1, turns: order - move.turns },
          ]),
        );
        expect(pictures.has(direct) || pictures.has(others), `${size}x${size} layer ${move.from}`).toBe(true);
      }
    }
  });
});

describe('randomMoves', () => {
  it('gives the length asked for, with no block turned twice in a run about one axis', () => {
    const { puzzle } = cubeKit(6);
    const pool = outerBlockMoves(puzzle);
    for (let seed = 1; seed <= 20; seed++) {
      const moves = randomMoves(pool, 80, seededRandom(seed));
      expect(moves).toHaveLength(80);
      expect(countMoves(puzzle, moves)).toBe(80);
      let run: string[] = [];
      let axis = -1;
      for (const move of moves) {
        if (move.axis !== axis) run = [];
        axis = move.axis;
        const block = `${move.from}-${move.to}`;
        expect(run).not.toContain(block);
        run.push(block);
      }
    }
  });

  it('uses every move of the pool sooner or later', () => {
    const { puzzle, notation } = cubeKit(5);
    const pool = outerBlockMoves(puzzle);
    const seen = new Set(randomMoves(pool, 2000, seededRandom(3)).map((move) => notation.formatMove(move)));
    expect(seen.size).toBe(pool.length);
  });
});

describe('needsAtLeast', () => {
  const { puzzle, notation, toolkit } = cubeKit(4);
  const after = (text: string) => applyMoves(puzzle, solvedState(puzzle), notation.parse(text));

  it('counts in block turns, however the cube is held', () => {
    expect(needsAtLeast(puzzle, after(''), 1)).toBe(false);
    expect(needsAtLeast(puzzle, after('x y'), 1)).toBe(false);
    expect(needsAtLeast(puzzle, after('Rw'), 1)).toBe(true);
    expect(needsAtLeast(puzzle, after('Rw'), 2)).toBe(false);
    // Two halves of one axis turned the same way are one turn of the whole cube.
    expect(needsAtLeast(puzzle, after('Rw Lw\''), 1)).toBe(false);
    expect(needsAtLeast(puzzle, after("Rw U 2F'"), 3)).toBe(true);
    expect(needsAtLeast(puzzle, after("Rw U 2F'"), 4)).toBe(false);
    // Three turns that are two in disguise.
    expect(needsAtLeast(puzzle, after('R U R'), 3)).toBe(true);
    expect(needsAtLeast(puzzle, after('R L U'), 3)).toBe(true);
    expect(needsAtLeast(puzzle, after('R U U'), 3)).toBe(false);
  });

  it('agrees with what the states are', () => {
    expect(isReachable(toolkit(), after("Rw U 2F'"))).toBe(true);
    expect(isSolved(puzzle, after('Rw Lw\''))).toBe(true);
  });
});
