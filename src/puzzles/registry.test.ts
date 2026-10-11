import { describe, expect, it } from 'vitest';
import { CUBE_SIZES } from '../core';
import { createCubeSolver } from '../core/solvers';
import { DIFFICULTIES, KINDS } from '../problems';
import { CUBE_IDS } from './kits';
import { PUZZLE_IDS, PUZZLE_REGISTRY, RATINGS, puzzleEntry } from './registry';

describe('the puzzle registry', () => {
  it('lists the six cubes, each once, in order of size', () => {
    expect([...PUZZLE_IDS]).toEqual(['2x2', '3x3', '4x4', '5x5', '6x6', '7x7']);
    expect([...PUZZLE_IDS]).toEqual([...CUBE_IDS]);
    expect(PUZZLE_IDS.map((id) => Number(id[0]))).toEqual([...CUBE_SIZES]);
    expect(new Set(PUZZLE_IDS).size).toBe(PUZZLE_IDS.length);
  });

  it('gives every track the rating of the Stage 3 plan, section 4', () => {
    // "Wave 0 (built): 3x3 – Medium. Wave 1: 2x2 – Easy; 4x4, 5x5, 6x6, 7x7 – Medium."
    expect(PUZZLE_REGISTRY.map((entry) => [entry.id, entry.rating])).toEqual([
      ['2x2', 'Easy'],
      ['3x3', 'Medium'],
      ['4x4', 'Medium'],
      ['5x5', 'Medium'],
      ['6x6', 'Medium'],
      ['7x7', 'Medium'],
    ]);
    // A rating is one of the same three words as a problem's level.
    expect([...RATINGS]).toEqual([...DIFFICULTIES]);
  });

  it('marks all six as WCA puzzles, in the cube family', () => {
    for (const entry of PUZZLE_REGISTRY) expect(entry).toMatchObject({ wca: true, family: 'cube' });
  });

  it('the 3x3 track has every kind of problem and its face-turn metric; the others have three kinds and the block turn metric', () => {
    expect(puzzleEntry('3x3')).toMatchObject({ kinds: [...KINDS], metric: { id: 'half-turn' } });
    for (const entry of PUZZLE_REGISTRY.filter((e) => e.id !== '3x3')) {
      expect(entry.kinds).toEqual(['match', 'possible', 'cycle']);
      expect(entry.metric.id).toBe('block-turn');
    }
    for (const entry of PUZZLE_REGISTRY) {
      for (const kind of entry.kinds) expect(KINDS).toContain(kind);
      expect(entry.metric.says.length).toBeGreaterThan(30);
      expect(entry.notation).toMatch(/U D L R F B/);
    }
  });

  it('labels each solver as the solver labels itself', () => {
    const solve3x3 = async () => '';
    for (const entry of PUZZLE_REGISTRY) expect(entry.solver, entry.id).toBe(createCubeSolver(Number(entry.id[0]), { solve3x3 }).label);
    // Nothing but the 2x2 is called optimal.
    expect(PUZZLE_REGISTRY.filter((entry) => entry.solver === 'optimal').map((entry) => entry.id)).toEqual(['2x2']);
  });

  it('loads each puzzle on request', async () => {
    for (const entry of PUZZLE_REGISTRY) {
      const kit = await entry.load();
      expect(kit.puzzle.id).toBe(entry.id);
      expect(kit.puzzle.name).toBe(entry.name);
    }
  });

  it('finds an entry by id, and nothing for an id it does not have', () => {
    expect(puzzleEntry('4x4')?.name).toBe('4x4 cube');
    expect(puzzleEntry('megaminx')).toBeUndefined();
    expect(puzzleEntry(undefined)).toBeUndefined();
    expect(puzzleEntry(4)).toBeUndefined();
  });
});
