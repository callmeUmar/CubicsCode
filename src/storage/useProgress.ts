import { useCallback, useEffect, useState } from 'react';
import { store, type AnswerProgressMap, type NewAnswer, type ProgressMap, type SolveResult } from '.';

/**
 * Loads saved progress and keeps it up to date as problems are solved.
 * `progress` is for problems solved by turning a cube, `answers` for problems
 * that are answered; `isSolved` looks in both.
 */
export function useProgress() {
  const [progress, setProgress] = useState<ProgressMap>({});
  const [answers, setAnswers] = useState<AnswerProgressMap>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([store.getAll(), store.getAnswerProgress()]).then(([all, answered]) => {
      if (cancelled) return;
      setProgress(all);
      setAnswers(answered);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const recordSolve = useCallback(async (problemId: string, result: SolveResult) => {
    const updated = await store.recordSolve(problemId, result);
    setProgress((all) => ({ ...all, [problemId]: updated }));
  }, []);

  const recordAnswer = useCallback(async (answer: NewAnswer) => {
    const updated = await store.recordAnswer(answer);
    setAnswers((all) => ({ ...all, [answer.problemId]: updated }));
    return updated;
  }, []);

  const isSolved = useCallback(
    (problemId: string) => Boolean(progress[problemId]?.solved || answers[problemId]?.solved),
    [progress, answers],
  );

  return { progress, answers, loaded, recordSolve, recordAnswer, isSolved };
}
