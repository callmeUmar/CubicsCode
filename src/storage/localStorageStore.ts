/**
 * Everything the app keeps in the browser. This is the only file that touches
 * localStorage; the rest of the app talks to the store interfaces.
 */
import type { AlgorithmStore, NewAlgorithm, SavedAlgorithm } from './AlgorithmStore';
import {
  MAX_STORED_ANSWERS,
  mergeAnswer,
  type AnswerProgress,
  type AnswerProgressMap,
  type AnswerRecord,
  type AnswerStore,
  type NewAnswer,
} from './AnswerStore';
import { MAX_STORED_ATTEMPTS, type Attempt, type AttemptStore, type NewAttempt } from './AttemptStore';
import { mergeMix, type MixStats, type MixStatsMap, type MixStore, type NewMixAttempt } from './MixStore';
import { mergeSolve, type ProblemProgress, type ProgressMap, type ProgressStore, type SolveResult } from './ProgressStore';

const KEYS = {
  progress: 'cubecode.progress.v1',
  attempts: 'cubecode.attempts.v1',
  algorithms: 'cubecode.algorithms.v1',
  solutionViewed: 'cubecode.solutionViewed.v1',
  answers: 'cubecode.answers.v1',
  answerProgress: 'cubecode.answerProgress.v1',
  mix: 'cubecode.mix.v1',
} as const;

/** The part of the browser's Storage this store needs. Tests pass in a fake. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type AppStore = ProgressStore & AttemptStore & AlgorithmStore & AnswerStore & MixStore;

type Dictionary<T> = Record<string, T>;

const isDictionary = (value: unknown): value is Dictionary<unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Keeps progress, attempts, answers, saved algorithms and MIX stats in localStorage. If storage is
 * missing, blocked, full or holds something unreadable, it carries on in memory
 * for the rest of the visit instead of failing.
 */
export class LocalStorageStore implements AppStore {
  /** The last value written for each key, used whenever storage cannot be. */
  private readonly memory = new Map<string, unknown>();
  /** Keys whose last write did not reach storage, so memory holds the newer value. */
  private readonly memoryOnly = new Set<string>();

  /**
   * @param storage where to keep the data. Leave it out for the browser's
   *   localStorage (looked up on first use); pass `null` for memory only.
   * @param now the clock, replaceable in tests
   */
  constructor(
    private storage?: KeyValueStorage | null,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private backend(): KeyValueStorage | null {
    if (this.storage === undefined) this.storage = browserStorage();
    return this.storage;
  }

  private read<T>(key: string, isValid: (value: unknown) => boolean, empty: T): T {
    const remembered = () => (this.memory.has(key) ? (this.memory.get(key) as T) : empty);
    const storage = this.backend();
    if (!storage || this.memoryOnly.has(key)) return remembered();
    try {
      // Read storage every time, so changes made in another tab are seen.
      const raw = storage.getItem(key);
      const parsed: unknown = raw ? JSON.parse(raw) : empty;
      return isValid(parsed) ? (parsed as T) : empty;
    } catch {
      return remembered();
    }
  }

  private write(key: string, value: unknown): void {
    this.memory.set(key, value);
    const storage = this.backend();
    if (!storage) return;
    try {
      storage.setItem(key, JSON.stringify(value));
      this.memoryOnly.delete(key);
    } catch {
      // Storage full or blocked: the data lasts for this visit only.
      this.memoryOnly.add(key);
    }
  }

  // --- Progress ---

  async getAll(): Promise<ProgressMap> {
    return this.read<Dictionary<ProblemProgress>>(KEYS.progress, isDictionary, {});
  }

  async recordSolve(problemId: string, result: SolveResult): Promise<ProblemProgress> {
    const all = await this.getAll();
    const updated = mergeSolve(all[problemId], result, this.now());
    this.write(KEYS.progress, { ...all, [problemId]: updated });
    return updated;
  }

  // --- Attempts ---

  async saveAttempt(attempt: NewAttempt): Promise<Attempt> {
    const saved: Attempt = { ...attempt, id: newId() };
    const all = [...(await this.getAttempts()), saved];
    this.write(KEYS.attempts, all.slice(-MAX_STORED_ATTEMPTS));
    return saved;
  }

  async getAttempts(problemId?: string): Promise<readonly Attempt[]> {
    const all = this.read<Attempt[]>(KEYS.attempts, Array.isArray, []);
    return problemId === undefined ? all : all.filter((a) => a.problemId === problemId);
  }

  async markSolutionViewed(problemId: string): Promise<void> {
    const viewed = this.read<Dictionary<string>>(KEYS.solutionViewed, isDictionary, {});
    if (viewed[problemId]) return;
    this.write(KEYS.solutionViewed, { ...viewed, [problemId]: this.now().toISOString() });
  }

  async wasSolutionViewed(problemId: string): Promise<boolean> {
    return Boolean(this.read<Dictionary<string>>(KEYS.solutionViewed, isDictionary, {})[problemId]);
  }

  // --- Answers ---

  async recordAnswer(answer: NewAnswer): Promise<AnswerProgress> {
    const saved: AnswerRecord = { ...answer, id: newId(), answeredAt: this.now().toISOString() };
    const all = [...(await this.getAnswers()), saved];
    this.write(KEYS.answers, all.slice(-MAX_STORED_ANSWERS));

    const progress = await this.getAnswerProgress();
    const updated = mergeAnswer(progress[answer.problemId], answer.correct, this.now());
    this.write(KEYS.answerProgress, { ...progress, [answer.problemId]: updated });
    return updated;
  }

  async getAnswerProgress(): Promise<AnswerProgressMap> {
    return this.read<Dictionary<AnswerProgress>>(KEYS.answerProgress, isDictionary, {});
  }

  async getAnswers(problemId?: string): Promise<readonly AnswerRecord[]> {
    const all = this.read<AnswerRecord[]>(KEYS.answers, Array.isArray, []);
    return problemId === undefined ? all : all.filter((a) => a.problemId === problemId);
  }

  // --- MIX practice ---

  async recordMix(attempt: NewMixAttempt): Promise<MixStats> {
    const all = await this.getMixStats();
    const updated = mergeMix(all[attempt.level], attempt, this.now());
    this.write(KEYS.mix, { ...all, [attempt.level]: updated });
    return updated;
  }

  async getMixStats(): Promise<MixStatsMap> {
    return this.read<Dictionary<MixStats>>(KEYS.mix, isDictionary, {});
  }

  // --- Saved algorithms ---

  private allAlgorithms(): SavedAlgorithm[] {
    return this.read<SavedAlgorithm[]>(KEYS.algorithms, Array.isArray, []);
  }

  async saveAlgorithm(algorithm: NewAlgorithm): Promise<SavedAlgorithm> {
    const saved: SavedAlgorithm = { ...algorithm, id: newId(), savedAt: this.now().toISOString() };
    this.write(KEYS.algorithms, [...this.allAlgorithms(), saved]);
    return saved;
  }

  async getAlgorithms(problemId: string): Promise<readonly SavedAlgorithm[]> {
    return this.allAlgorithms().filter((a) => a.problemId === problemId);
  }

  async deleteAlgorithm(id: string): Promise<void> {
    this.write(
      KEYS.algorithms,
      this.allAlgorithms().filter((a) => a.id !== id),
    );
  }
}

/** The browser's localStorage, or nothing where it does not exist or is blocked. */
function browserStorage(): KeyValueStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
