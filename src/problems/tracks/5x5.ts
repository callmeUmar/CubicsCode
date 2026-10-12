/**
 * The problems of the 5x5 track. To add one, create a file in ../data/5x5, add it
 * to the list below, and run `npm run problem-index` so that the problem list
 * knows about it (a test fails until you do; `npm run build` does it too).
 *
 * This file is fetched by the app only when a 5x5 problem's full data is first
 * wanted (see ../load.ts). How these problems were made is in
 * scripts/starter-recipes.ts.
 */
import threeMovesAway from '../data/5x5/71-three-moves-away';
import fourMoves from '../data/5x5/72-four-moves';
import middleOfAnEdgeFlipped from '../data/5x5/73-middle-of-an-edge-flipped';
import endsOfAnEdgeSwapped from '../data/5x5/74-ends-of-an-edge-swapped';
import scrambled from '../data/5x5/75-scrambled';
import type { Problem } from '../types';

const problems: readonly Problem[] = [threeMovesAway, fourMoves, middleOfAnEdgeFlipped, endsOfAnEdgeSwapped, scrambled];

export default problems;
