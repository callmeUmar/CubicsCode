import { useCallback, useEffect, useState } from 'react';
import { store, type MixStatsMap, type NewMixAttempt } from '.';

/** Loads the MIX stats and keeps them up to date as puzzles are finished. */
export function useMixStats() {
  const [stats, setStats] = useState<MixStatsMap>({});

  useEffect(() => {
    let cancelled = false;
    void store.getMixStats().then((all) => {
      if (!cancelled) setStats(all);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const record = useCallback(async (attempt: NewMixAttempt) => {
    const updated = await store.recordMix(attempt);
    setStats((all) => ({ ...all, [attempt.level]: updated }));
  }, []);

  return { stats, record };
}
