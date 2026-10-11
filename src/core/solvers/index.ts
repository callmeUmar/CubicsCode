/**
 * Solvers of the core. None of them is loaded by the first page: they are
 * imported where a solver is wanted, and run off the main thread in the app.
 */
export * from './search';
export * from './optimal';
export * from './threeCycles';
export * from './cubes';
