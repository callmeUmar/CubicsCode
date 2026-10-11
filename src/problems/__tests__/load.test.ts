/**
 * Fetching problems in full (Stage 3, Step 1.8a): a track's problems are a file
 * of their own, fetched when first wanted. Which track a problem is in comes
 * from the index, never from how its id is written.
 */
import { describe, expect, it, vi } from 'vitest';
import { PROBLEMS } from '..';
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
    expect(all).toEqual(PROBLEMS);
    // The very same objects: there is one copy of the data, not two.
    expect(all.every((problem, i) => problem === PROBLEMS[i])).toBe(true);
  });

  it('is fetched once and then kept', async () => {
    const first = loadTrack('3x3');
    expect(loadTrack('3x3')).toBe(first);
    expect(trackIfLoaded('3x3')).toBe(await first);
    expect(tracksIfLoaded(['3x3', '3x3'])).toEqual(await first);
  });

  it('a track with no problems, or a puzzle there is not, gives an empty list', async () => {
    expect(await loadTrack('7x7')).toEqual([]);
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
    for (const id of ['no-such-problem', '3x3-one-twist-away', '4x4-anything', '', 'toString', '__proto__']) {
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
  });

  it('the track is found through the index, not read off the id', () => {
    // No id of the 3x3 track names its puzzle, and every one of them is found all the same.
    expect(PROBLEM_INDEX.filter((summary) => summary.puzzle === '3x3').some((summary) => summary.id.includes('3x3'))).toBe(false);
  });
});
