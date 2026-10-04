import { LocalStorageProgressStore } from './localStorageStore';
import type { ProgressStore } from './ProgressStore';

/** The store the app uses. Swap this one line to move progress to a backend. */
export const progressStore: ProgressStore = new LocalStorageProgressStore();

export * from './ProgressStore';
