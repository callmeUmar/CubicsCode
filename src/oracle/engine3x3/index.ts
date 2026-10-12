/**
 * TEST ORACLE: the 3x3 engine's layout and move tables as they were at commit
 * 1099209, before Step 1.2. Imported by tests only. See the notice in each
 * file.
 */
export * from './types';
export * from './layout';
export { applyMove, MOVE_TABLES, rotateQuarter } from './moves';
