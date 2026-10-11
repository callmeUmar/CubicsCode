/**
 * The problems of the 2x2 track. To add one, create a file in ../data/2x2, add it
 * to the list below, and run `npm run problem-index` so that the problem list
 * knows about it (a test fails until you do; `npm run build` does it too).
 *
 * This file is fetched by the app only when a 2x2 problem's full data is first
 * wanted (see ../load.ts). How these problems were made is in
 * scripts/starter-recipes.ts.
 */
import threeTurnsAway from '../data/2x2/61-three-turns-away';
import sixMoves from '../data/2x2/62-six-moves';
import repeatTwoTurns from '../data/2x2/63-repeat-two-turns';
import twoSwappedCorners from '../data/2x2/64-two-swapped-corners';
import random from '../data/2x2/65-random';
import type { Problem } from '../types';

const problems: readonly Problem[] = [threeTurnsAway, sixMoves, repeatTwoTurns, twoSwappedCorners, random];

export default problems;
