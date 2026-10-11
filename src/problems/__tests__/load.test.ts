/**
 * Fetching problems in full (Stage 3, Step 1.8a): a track's problems are a file
 * of their own, fetched when first wanted. Which track a problem is in comes
 * from the index, never from how its id is written.
 */
import { describe, expect, it, vi } from 'vitest';
import { ALL_PROBLEMS, PROBLEMS } from '..';
import { PROBLEM_INDEX } from '../catalog';
import { TRACKS_WITH_PROBLEMS, loadProblem, loadTrack, loadTracks, problemIfLoaded, trackIfLoaded, tracksIfLoaded } from '../load';

describe('fetching a track', () => {
  it('every puzzle that has problems in the index has a file to fetch, and no other does', () => {
    expect([...TRACKS_WITH_PROBLEMS].sort()).toEqual([...new Set(PROBLEM_INDEX.map((summary) => summary.puzzle))].sort());
  });

  it('a track gives exactly the problems the index lists for it, in the order of the list', async () => {
    for (const puzzle of TRACKS_WITH_PROBLEMS) {
      const fetched = await loadTrack(puzzle);
      expect(fetched.map((problem) => problem.id)).toEqual(PROBLEM_INDEX.filter((summary) => summary.puzzle === puzzle).map((summary) => summary.id));
      expect(fetched.every((problem) => problem.puzzle === puzzle)).toBe(true);
    }
  });

  it('all the tracks together are the whole set, the same problems the validator reads', async () => {
    const all = await loadTracks(TRACKS_WITH_PROBLEMS);
    expect(all).toEqual(ALL_PROBLEMS);
    // The very same objects: there is one copy of the data, not two.
    expect(all.every((problem, i) => problem === ALL_PROBLEMS[i])).toBe(true);
    // And the 3x3 track by itself is the 60 problems it always was.
    expect(await loadTrack('3x3')).toEqual(PROBLEMS);
    expect(Object.fromEntries(await Promise.all(TRACKS_WITH_PROBLEMS.map(async (puzzle) => [puzzle, (await loadTrack(puzzle)).length] as const)))).toEqual({
      '2x2': 5,
      '3x3': 60,
      '4x4': 5,
      '5x5': 5,
      '6x6': 4,
      '7x7': 4,
    });
  });

  it('is fetched once and then kept', async () => {
    const first = loadTrack('3x3');
    expect(loadTrack('3x3')).toBe(first);
    expect(trackIfLoaded('3x3')).toBe(await first);
    expect(tracksIfLoaded(['3x3', '3x3'])).toEqual(await first);
  });

  it('a puzzle there is not gives an empty list', async () => {
    expect(await loadTrack('megaminx')).toEqual([]);
    expect(await loadTrack('toString')).toEqual([]);
    expect(await loadTracks([])).toEqual([]);
  });
});

describe('fetching one problem', () => {
  it('every problem of the index can be fetched by its id', async () => {
    for (const summary of PROBLEM_INDEX) {
      const problem = await loadProblem(summary.id);
      expect(problem, summary.id).toBeDefined();
      expect([problem!.id, problem!.number, problem!.title]).toEqual([summary.id, summary.number, summary.title]);
      expect(problemIfLoaded(summary.id)).toBe(problem);
    }
  });

  it('an id that is not in the index is not a problem, whatever it looks like', async () => {
    for (const id of ['no-such-problem', '3x3-one-twist-away', '4x4-anything', '4x4', 'one-flipped-edge', '', 'toString', '__proto__']) {
      expect(await loadProblem(id), id).toBeUndefined();
      expect(problemIfLoaded(id), id).toBeUndefined();
    }
  });

  it('asking for an id that is not in the index fetches nothing', async () => {
    // A loader of its own, with nothing fetched yet.
    vi.resetModules();
    const fresh = await import('../load');
    expect(fresh.trackIfLoaded('3x3')).toBeUndefined();
    expect(await fresh.loadProblem('no-such-problem')).toBeUndefined();
    expect(await fresh.loadProblem('3x3-the-sune')).toBeUndefined();
    expect(fresh.trackIfLoaded('3x3')).toBeUndefined();
    // A real one does fetch its track, and only then is the track here.
    expect((await fresh.loadProblem('the-sune'))?.number).toBe(6);
    expect(fresh.trackIfLoaded('3x3')).toHaveLength(60);
    // Only that track: a problem of one track fetches nothing of another.
    expect(fresh.trackIfLoaded('4x4')).toBeUndefined();
    expect((await fresh.loadProblem('4x4-one-flipped-edge'))?.number).toBe(69);
    expect(fresh.trackIfLoaded('4x4')).toHaveLength(5);
    expect(fresh.trackIfLoaded('7x7')).toBeUndefined();
  });

  it('the track is found through the index, not read off the id', async () => {
    // No id of the 3x3 track names its puzzle, and every one of them is found all the same.
    expect(PROBLEM_INDEX.filter((summary) => summary.puzzle === '3x3').some((summary) => summary.id.includes('3x3'))).toBe(false);
    // An id may even name another puzzle: problem 68 is on the 4x4 and its id says "2x2" as well.
    const inside = await loadProblem('4x4-a-2x2-inside');
    expect([inside?.puzzle, inside?.number]).toEqual(['4x4', 68]);
    // The 3x3 has a problem about a 2x2x2 block, whose id starts like a puzzle's name; it is a 3x3 problem.
    const block = PROBLEM_INDEX.find((summary) => /^block-2x2x2|2x2x2/.test(summary.id));
    if (block) expect((await loadProblem(block.id))?.puzzle).toBe('3x3');
  });
});
