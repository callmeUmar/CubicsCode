/**
 * The problems of the 4x4 track. To add one, create a file in ../data/4x4, add it
 * to the list below, and run `npm run problem-index` so that the problem list
 * knows about it (a test fails until you do; `npm run build` does it too).
 *
 * This file is fetched by the app only when a 4x4 problem's full data is first
 * wanted (see ../load.ts). How these problems were made is in
 * scripts/starter-recipes.ts.
 */
import wideAndInnerLayers from '../data/4x4/66-wide-and-inner-layers';
import fiveMoves from '../data/4x4/67-five-moves';
import a2x2Inside from '../data/4x4/68-a-2x2-inside';
import oneFlippedEdge from '../data/4x4/69-one-flipped-edge';
import random from '../data/4x4/70-random';
import type { Problem } from '../types';

const problems: readonly Problem[] = [wideAndInnerLayers, fiveMoves, a2x2Inside, oneFlippedEdge, random];

export default problems;
