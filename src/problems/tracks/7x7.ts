/**
 * The problems of the 7x7 track. To add one, create a file in ../data/7x7, add it
 * to the list below, and run `npm run problem-index` so that the problem list
 * knows about it (a test fails until you do; `npm run build` does it too).
 *
 * This file is fetched by the app only when a 7x7 problem's full data is first
 * wanted (see ../load.ts). How these problems were made is in
 * scripts/starter-recipes.ts.
 */
import threeMovesAway from '../data/7x7/80-three-moves-away';
import fourMoves from '../data/7x7/81-four-moves';
import centresExchanged from '../data/7x7/82-centres-exchanged';
import scrambled from '../data/7x7/83-scrambled';
import type { Problem } from '../types';

const problems: readonly Problem[] = [threeMovesAway, fourMoves, centresExchanged, scrambled];

export default problems;
