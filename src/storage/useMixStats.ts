import { useCallback, useEffect, useState } from 'react';
import { FIRST_MIX_PUZZLE, store, type MixStatsMap, type NewMixAttempt } from '.';

/** Loads the MIX stats of one puzzle (the 3x3 if none is named) and keeps them up to date as puzzles are finished. */
export function useMixStats(puzzle: string = FIRST_MIX_PUZZLE) {
  const [stats, setStats] = useState<MixStatsMap>({});

  useEffect(() => {
    let cancelled = false;
    setStats({});
    void store.getMixStats(puzzle).then((all) => {
      if (!cancelled) setStats(all);
    });
    return () => {
      cancelled = true;
    };
  }, [puzzle]);

  const record = useCallback(
    async (attempt: NewMixAttempt) => {
      const updated = await store.recordMix(attempt);
      // An attempt that ends after the page has moved to another puzzle is stored, and not shown here.
      if ((attempt.puzzle ?? FIRST_MIX_PUZZLE) === puzzle) setStats((all) => ({ ...all, [attempt.level]: updated }));
    },
    [puzzle],
  );

  return { stats, record };
}
