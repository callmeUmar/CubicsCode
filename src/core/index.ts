/**
 * Public surface of the shared puzzle core. Pure TypeScript: nothing in this
 * folder imports React, three.js, the DOM, the UI, problem data or the 3x3
 * engine in src/engine.
 */
export * from './vectors';
export * from './rotations';
export * from './geometry';
export * from './frame';
export * from './model';
export * from './metric';
export * from './goals';
export * from './random';
export * from './group';
export * from './shapes/cube';
export * from './notation/cube';
export { CUBE_DESCRIPTIONS, CUBE_SEARCH_DEPTH, CUBE_SIZES, cubeDescription, cubeFrame, cubePuzzle, type CubeDescription } from './puzzles/cubes';
