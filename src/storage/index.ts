import { LocalStorageStore, type AppStore } from './localStorageStore';

/**
 * The store the app uses for progress, attempts, answers and saved algorithms.
 * Swap this one line to move them to a backend.
 */
export const store: AppStore = new LocalStorageStore();

export type { AppStore } from './localStorageStore';
export * from './ProgressStore';
export * from './AttemptStore';
export * from './AlgorithmStore';
export * from './AnswerStore';
