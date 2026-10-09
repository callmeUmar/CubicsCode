import { useCallback, useEffect, useState } from 'react';
import { store, type NewAlgorithm, type SavedAlgorithm } from '.';

/** The algorithms saved for one problem, with functions to add and remove them. */
export function useSavedAlgorithms(problemId: string) {
  const [algorithms, setAlgorithms] = useState<readonly SavedAlgorithm[]>([]);

  useEffect(() => {
    let cancelled = false;
    void store.getAlgorithms(problemId).then((saved) => {
      if (!cancelled) setAlgorithms(saved);
    });
    return () => {
      cancelled = true;
    };
  }, [problemId]);

  const save = useCallback(async (algorithm: NewAlgorithm) => {
    const saved = await store.saveAlgorithm(algorithm);
    setAlgorithms((all) => [...all, saved]);
  }, []);

  const remove = useCallback(async (id: string) => {
    await store.deleteAlgorithm(id);
    setAlgorithms((all) => all.filter((a) => a.id !== id));
  }, []);

  return { algorithms, save, remove };
}
