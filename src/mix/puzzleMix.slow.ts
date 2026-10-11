/**
 * Slow checks of MIX on the puzzles of the core (`npm run test:slow`): the
 * levels whose proof takes seconds on the big cubes, and many more puzzles of
 * every level than the quick tests make.
 */
import { describe, expect, it } from 'vitest';
import { seededRandom } from '../core/random';
import { solve3x3InNode } from '../solvers/node';
import { MIX_LEVELS, type MixLevel } from './generate';
import { generatePuzzleMix } from './puzzleMix';
import { checkPuzzleMix } from './puzzleMixChecks';
import { PUZZLE_MIX_PLANS } from './puzzleMixPlan';

const make = (puzzleId: string, level: MixLevel, seed: number) => generatePuzzleMix(puzzleId, level, seededRandom(seed), solve3x3InNode);

/** How many puzzles of each level are made per puzzle. The big cubes' Medium takes seconds each. */
const HOW_MANY: Readonly<Record<string, Readonly<Record<MixLevel, number>>>> = {
  '2x2': { Easy: 200, Medium: 200, Hard: 200 },
  '4x4': { Easy: 60, Medium: 16, Hard: 60 },
  '5x5': { Easy: 40, Medium: 10, Hard: 30 },
  '6x6': { Easy: 30, Medium: 6, Hard: 20 },
  '7x7': { Easy: 24, Medium: 4, Hard: 12 },
};

describe.each(Object.keys(PUZZLE_MIX_PLANS))('MIX on the %s, every level', (puzzleId) => {
  it.each(MIX_LEVELS)('%s: every puzzle made is reachable, and what is shown about it is true', async (level) => {
    const optima = new Map<number | null, number>();
    for (let seed = 1; seed <= HOW_MANY[puzzleId][level]; seed++) {
      const mix = await make(puzzleId, level, 1000 + seed);
      checkPuzzleMix(mix);
      optima.set(mix.optimum, (optima.get(mix.optimum) ?? 0) + 1);
    }
    // Every length a short level aims for turns up.
    if (level !== 'Hard') expect([...optima.keys()].sort()).toEqual([...PUZZLE_MIX_PLANS[puzzleId].targets[level]].sort());
  });
});

describe('2x2 Hard: the distances of the states drawn', () => {
  it('none is under 4, and they spread as the distances of all the states do', async () => {
    // Of the 3,674,160 states, 3,673,775 need 4 moves or more, and of those 2,514,192 (68.4%) need 9 or more
    // (the full list of distances is checked in solvers.slow.ts).
    let far = 0;
    const total = 600;
    for (let seed = 1; seed <= total; seed++) {
      const { optimum } = await make('2x2', 'Hard', 5000 + seed);
      expect(optimum).toBeGreaterThanOrEqual(4);
      expect(optimum).toBeLessThanOrEqual(11);
      if (optimum! >= 9) far++;
    }
    // 68.4% of 600 is 410; five standard deviations either side is about 57.
    expect(far).toBeGreaterThan(410 - 57);
    expect(far).toBeLessThan(410 + 57);
  });
});
