/**
 * The problems of the 6x6 track. To add one, create a file in ../data/6x6, add it
 * to the list below, and run `npm run problem-index` so that the problem list
 * knows about it (a test fails until you do; `npm run build` does it too).
 *
 * This file is fetched by the app only when a 6x6 problem's full data is first
 * wanted (see ../load.ts). How these problems were made is in
 * scripts/starter-recipes.ts.
 */
import threeMovesAway from '../data/6x6/76-three-moves-away';
import fourMoves from '../data/6x6/77-four-moves';
import centresExchanged from '../data/6x6/78-centres-exchanged';
import scrambled from '../data/6x6/79-scrambled';
import type { Problem } from '../types';

const problems: readonly Problem[] = [threeMovesAway, fourMoves, centresExchanged, scrambled];

export default problems;
