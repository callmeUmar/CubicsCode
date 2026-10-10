import { LocalStorageStore, type AppStore } from './localStorageStore';

/**
 * The store the app uses for progress, attempts, answers, saved algorithms and MIX stats.
 * Swap this one line to move them to a backend.
 */
export const store: AppStore = new LocalStorageStore();

export type { AppStore } from './localStorageStore';
export * from './ProgressStore';
export * from './AttemptStore';
export * from './AlgorithmStore';
export * from './AnswerStore';
export * from './MixStore';
