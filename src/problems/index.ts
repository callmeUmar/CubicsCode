/**
 * The problem registry. To add a problem, create a file in ./data and add it
 * to the list below. See the README for the details.
 */
import oneTwistAway from './data/01-one-twist-away';
import undoTheTrigger from './data/02-undo-the-trigger';
import checkerboard from './data/03-checkerboard';
import whiteCross from './data/04-white-cross';
import firstLayer from './data/05-first-layer';
import theSune from './data/06-the-sune';
import cornerCycle from './data/07-corner-cycle';
import theTPerm from './data/08-the-t-perm';
import superflip from './data/09-superflip';
import theFullSolve from './data/10-the-full-solve';
import type { Problem } from './types';

export const PROBLEMS: readonly Problem[] = [
  oneTwistAway,
  undoTheTrigger,
  checkerboard,
  whiteCross,
  firstLayer,
  theSune,
  cornerCycle,
  theTPerm,
  superflip,
  theFullSolve,
].sort((a, b) => a.number - b.number);

export function getProblem(id: string): Problem | undefined {
  return PROBLEMS.find((p) => p.id === id);
}

/** Every tag in use, in order of first appearance. */
export const ALL_TAGS: readonly string[] = [...new Set(PROBLEMS.flatMap((p) => p.tags))];

export * from './types';
export * from './resolve';
export * from './validate';
