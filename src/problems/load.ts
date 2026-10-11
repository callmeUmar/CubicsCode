/**
 * Fetching a problem's full data: its start, goal, hints, reference and
 * provenance. None of it is part of the first page's load. A track's problems
 * are one file, fetched the first time any of them is wanted, and then kept.
 *
 * Which track a problem belongs to comes from the index (./catalog.ts), never
 * from how its id is written.
 */
import { summaryOf } from './catalog';
import type { Problem } from './types';

type TrackFile = { readonly default: readonly Problem[] };

/**
 * One loader per track that has problems. Each is a dynamic import, which is
 * what makes a track's problems a file of their own. A test checks that every
 * puzzle in the index has its loader here and that the two agree.
 */
const TRACK_FILES: Readonly<Record<string, () => Promise<TrackFile>>> = {
  '2x2': () => import('./tracks/2x2'),
  '3x3': () => import('./tracks/3x3'),
  '4x4': () => import('./tracks/4x4'),
  '5x5': () => import('./tracks/5x5'),
  '6x6': () => import('./tracks/6x6'),
  '7x7': () => import('./tracks/7x7'),
};

/** The puzzles whose problems can be fetched. */
export const TRACKS_WITH_PROBLEMS: readonly string[] = Object.keys(TRACK_FILES);

const fetching = new Map<string, Promise<readonly Problem[]>>();
const fetched = new Map<string, readonly Problem[]>();

/**
 * The problems of a track, in the order of the problem list. A track with no
 * problems gives an empty list. If fetching fails the promise rejects, and the
 * failure is not kept, so the next call starts again. (In a browser that next
 * call fails too: a script that failed to arrive is not fetched twice for one
 * page. The pages therefore offer to reload.)
 */
export function loadTrack(puzzle: string): Promise<readonly Problem[]> {
  const known = fetching.get(puzzle);
  if (known) return known;
  const file = Object.hasOwn(TRACK_FILES, puzzle) ? TRACK_FILES[puzzle] : null;
  const started: Promise<readonly Problem[]> = file
    ? file().then((module) => {
        const problems = [...module.default].sort((a, b) => a.number - b.number);
        fetched.set(puzzle, problems);
        return problems;
      })
    : Promise.resolve([]);
  fetching.set(puzzle, started);
  // A failure is not kept: the next call starts again.
  started.catch(() => {
    if (fetching.get(puzzle) === started) fetching.delete(puzzle);
  });
  return started;
}

/** The problems of a track if they have been fetched already, without waiting; otherwise undefined. */
export function trackIfLoaded(puzzle: string): readonly Problem[] | undefined {
  return fetched.get(puzzle);
}

/** The problems of several tracks together, in the order of the problem list. */
export async function loadTracks(puzzles: readonly string[]): Promise<readonly Problem[]> {
  const tracks = await Promise.all([...new Set(puzzles)].map(loadTrack));
  return tracks.flat().sort((a, b) => a.number - b.number);
}

/** The same without waiting, or undefined unless every one of the tracks has been fetched. */
export function tracksIfLoaded(puzzles: readonly string[]): readonly Problem[] | undefined {
  const tracks = [...new Set(puzzles)].map(trackIfLoaded);
  return tracks.every((track) => track !== undefined) ? (tracks as (readonly Problem[])[]).flat().sort((a, b) => a.number - b.number) : undefined;
}

/** A problem in full, or undefined if there is no problem with that id. */
export async function loadProblem(id: string): Promise<Problem | undefined> {
  const summary = summaryOf(id);
  if (!summary) return undefined;
  return (await loadTrack(summary.puzzle)).find((problem) => problem.id === id);
}

/** The same without waiting, or undefined if the problem's track has not been fetched (or there is no such problem). */
export function problemIfLoaded(id: string): Problem | undefined {
  const summary = summaryOf(id);
  return summary ? trackIfLoaded(summary.puzzle)?.find((problem) => problem.id === id) : undefined;
}
