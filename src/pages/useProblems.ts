import { useEffect, useState } from 'react';
import { loadProblem, loadTracks, problemIfLoaded, tracksIfLoaded } from '../problems/load';
import type { Problem } from '../problems/types';

/**
 * Something that is fetched: on its way, here, or failed.
 *
 * After a failure there is nothing to try again within the page: a browser
 * that failed to fetch a script does not fetch it a second time for the same
 * page. So the pages offer to reload, which starts afresh (see ReloadNotice).
 */
export type Fetched<T> =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly value: T }
  | { readonly status: 'failed'; readonly message: string };

/**
 * Fetch something and follow it. `now` gives the value at once if it is here
 * already, so that a page whose data was fetched earlier never flashes a
 * loading state. `key` says when to fetch again.
 */
function useFetched<T>(key: string, now: () => T | undefined, fetch: () => Promise<T>): Fetched<T> {
  const [state, setState] = useState<{ key: string; fetched: Fetched<T> }>(() => {
    const value = now();
    return { key, fetched: value === undefined ? { status: 'loading' } : { status: 'ready', value } };
  });

  useEffect(() => {
    let current = true;
    const value = now();
    if (value !== undefined) {
      setState({ key, fetched: { status: 'ready', value } });
      return;
    }
    setState({ key, fetched: { status: 'loading' } });
    fetch().then(
      (fetchedValue) => current && setState({ key, fetched: { status: 'ready', value: fetchedValue } }),
      (error: unknown) => current && setState({ key, fetched: { status: 'failed', message: error instanceof Error ? error.message : String(error) } }),
    );
    return () => {
      current = false;
    };
    // `now` and `fetch` are made from `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Between a change of key and the effect that follows it, what is held belongs to the old key.
  if (state.key !== key) {
    const value = now();
    return value === undefined ? { status: 'loading' } : { status: 'ready', value };
  }
  return state.fetched;
}

/**
 * A problem in full, fetched when the page first needs it. The value is null
 * if the problem's track turns out not to have it.
 */
export function useProblem(id: string): Fetched<Problem | null> {
  return useFetched<Problem | null>(
    id,
    () => problemIfLoaded(id),
    async () => (await loadProblem(id)) ?? null,
  );
}

/** The problems of the given tracks in full, in the order of the problem list. */
export function useTrackProblems(puzzles: readonly string[]): Fetched<readonly Problem[]> {
  const wanted = [...new Set(puzzles)].sort();
  return useFetched<readonly Problem[]>(
    wanted.join(' '),
    () => tracksIfLoaded(wanted),
    () => loadTracks(wanted),
  );
}
