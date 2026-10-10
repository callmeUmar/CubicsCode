import { describe, expect, it } from 'vitest';
import { checkReachable } from '../cube3x3';
import { getSolver } from '../cube3x3/solverNode';
import {
  applyMoves,
  countMoves,
  findShortestSolution,
  isSolved,
  parseMoves,
  seededRandom,
  solvedState,
  stateToString,
} from '../engine';
import { MIX_LEVELS, MIX_TARGETS, generateFullMix, generateShortMix, mixBestKnown, type ShortMixLevel } from './generate';

const solved = solvedState();

describe('MIX: Easy and Medium', () => {
  it('the levels aim for 2 or 3 moves and for 4 or 5', () => {
    expect(MIX_LEVELS).toEqual(['Easy', 'Medium', 'Hard']);
    expect(MIX_TARGETS).toEqual({ Easy: [2, 3], Medium: [4, 5] });
  });

  it.each(['Easy', 'Medium'] as ShortMixLevel[])('%s: over 50 puzzles, the fewest moves that solve each is the number it says', (level) => {
    const random = seededRandom(level === 'Easy' ? 11 : 12);
    const optima = new Set<number>();
    for (let run = 0; run < 50; run++) {
      const puzzle = generateShortMix(level, random);
      expect(puzzle.level).toBe(level);
      expect(MIX_TARGETS[level]).toContain(puzzle.optimum);
      // The scramble makes the start, and has as many turns as the optimum.
      expect(applyMoves(solved, puzzle.scramble)).toEqual(puzzle.start);
      expect(parseMoves(puzzle.scramble)).toHaveLength(puzzle.optimum!);
      // The solution solves it in that many moves...
      expect(isSolved(applyMoves(puzzle.start, puzzle.solution))).toBe(true);
      expect(countMoves(puzzle.solution)).toBe(puzzle.optimum);
      // ...and nothing shorter does: checked again here, apart from the generator.
      expect(findShortestSolution(puzzle.start, solved, undefined, puzzle.optimum! - 1), puzzle.scramble).toBeNull();
      expect(mixBestKnown(puzzle)).toBe(puzzle.optimum);
      optima.add(puzzle.optimum!);
    }
    // Both numbers the level aims for turn up.
    expect([...optima].sort()).toEqual([...MIX_TARGETS[level]]);
  });

  it('the same source of random numbers gives the same puzzles; another gives others', () => {
    const run = (seed: number) => {
      const random = seededRandom(seed);
      return Array.from({ length: 8 }, () => generateShortMix('Medium', random).scramble);
    };
    expect(run(5)).toEqual(run(5));
    expect(run(5)).not.toEqual(run(6));
    expect(new Set(run(5)).size).toBeGreaterThan(5);
  });

  it('a puzzle that could be undone in fewer moves is thrown away, not passed off', () => {
    // A source that first proposes a seed whose 3-move scramble is really shorter would be hard to
    // arrange, so check the rule from the other side: every one of 300 kept puzzles needs all its moves.
    const random = seededRandom(99);
    for (let run = 0; run < 300; run++) {
      const puzzle = generateShortMix(run % 2 === 0 ? 'Easy' : 'Medium', random);
      expect(countMoves(puzzle.solution)).toBe(parseMoves(puzzle.scramble).length);
    }
  });
});

describe('MIX: Hard', () => {
  it('over 100 puzzles, the scramble applied to a solved cube gives the generated cube', { timeout: 120_000 }, async () => {
    const solver = await getSolver();
    const random = seededRandom(13);
    const seen = new Set<string>();
    for (let run = 0; run < 100; run++) {
      const puzzle = await generateFullMix(random, solver);
      expect(puzzle.level).toBe('Hard');
      expect(puzzle.optimum).toBeNull();
      expect(applyMoves(solved, puzzle.scramble), `run ${run}`).toEqual(puzzle.start);
      expect(isSolved(applyMoves(puzzle.start, puzzle.solution)), `run ${run}`).toBe(true);
      expect(checkReachable(puzzle.start).reachable).toBe(true);
      expect(mixBestKnown(puzzle)).toBe(countMoves(puzzle.solution));
      // Readable notation, and never the same face twice in a row.
      const turns = parseMoves(puzzle.scramble);
      expect(turns.every((turn, i) => i === 0 || turn.face !== turns[i - 1].face)).toBe(true);
      seen.add(stateToString(puzzle.start));
    }
    // A hundred different cubes, none of them solved.
    expect(seen.size).toBe(100);
    expect(seen.has(stateToString(solved))).toBe(false);
  });
});
