import { useCallback, useEffect, useState } from 'react';
import { progressStore, type ProgressMap, type SolveResult } from '.';

/** Loads saved progress and keeps it up to date as problems are solved. */
export function useProgress() {
  const [progress, setProgress] = useState<ProgressMap>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void progressStore.getAll().then((all) => {
      if (cancelled) return;
      setProgress(all);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const recordSolve = useCallback(async (problemId: string, result: SolveResult) => {
    const updated = await progressStore.recordSolve(problemId, result);
    setProgress((all) => ({ ...all, [problemId]: updated }));
  }, []);

  return { progress, loaded, recordSolve };
}
