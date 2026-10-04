import { mergeSolve, type ProblemProgress, type ProgressMap, type ProgressStore, type SolveResult } from './ProgressStore';

const STORAGE_KEY = 'cubecode.progress.v1';

/** Progress kept in the browser. Falls back to memory if localStorage is unavailable. */
export class LocalStorageProgressStore implements ProgressStore {
  private memory: Record<string, ProblemProgress> = {};

  private read(): Record<string, ProblemProgress> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, ProblemProgress>) : {};
    } catch {
      return this.memory;
    }
  }

  private write(all: Record<string, ProblemProgress>): void {
    this.memory = all;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    } catch {
      // Storage full or blocked: progress lasts for this visit only.
    }
  }

  async getAll(): Promise<ProgressMap> {
    return this.read();
  }

  async recordSolve(problemId: string, result: SolveResult): Promise<ProblemProgress> {
    const all = this.read();
    const updated = mergeSolve(all[problemId], result, new Date());
    this.write({ ...all, [problemId]: updated });
    return updated;
  }
}
