/**
 * How the problems that are answered instead of played (numbers 44 to 53) were
 * made. Dev-only: `npm run answer-problems` prints what these recipes give, and
 * a test checks every problem file against its recipe.
 *
 *  - predict: the sequence, and the seed that fixes the order of the options.
 *    The options themselves come from predictOptions in the engine.
 *  - possible: the position as an effect on a solved cube, and what the owner
 *    expected the answer to be. The reachability checker decides.
 *  - cycle: the sequence, and the number of repeats it is usually quoted as
 *    taking. The engine computes the answer; the quoted number is only compared
 *    with it, and appears nowhere in the problem.
 */
import type { Effect } from '../src/cube3x3';

export interface PredictRecipe {
  readonly id: string;
  readonly sequence: string;
  readonly seed: number;
}

export const PREDICT_RECIPES: readonly PredictRecipe[] = [
  { id: 'after-two-half-turns', sequence: 'R2 L2', seed: 7 },
  { id: 'after-the-trigger', sequence: "R U R' U'", seed: 10 },
  { id: 'after-five-turns', sequence: "F R U R' U'", seed: 1 },
  { id: 'after-the-sune', sequence: "R U R' U R U2 R'", seed: 5 },
];

export interface PossibleRecipe {
  readonly id: string;
  /** What has been done to a solved cube, in the form the effect builder takes. */
  readonly effect: Effect;
  readonly ownerExpects: 'possible' | 'impossible';
}

export const POSSIBLE_RECIPES: readonly PossibleRecipe[] = [
  { id: 'one-twisted-corner', effect: { cornerTwists: { URF: 'clockwise' } }, ownerExpects: 'impossible' },
  { id: 'two-flipped-edges', effect: { edgeFlips: ['UF', 'UR'] }, ownerExpects: 'possible' },
  { id: 'two-swapped-edges', effect: { edgeCycles: [['UF', 'UR']] }, ownerExpects: 'impossible' },
];

export interface CycleRecipe {
  readonly id: string;
  readonly sequence: string;
  /** The number of repeats usually quoted for this sequence. A claim to be checked, not a fact. */
  readonly quoted: number;
}

export const CYCLE_RECIPES: readonly CycleRecipe[] = [
  { id: 'repeat-the-trigger', sequence: "R U R' U'", quoted: 6 },
  { id: 'repeat-two-turns', sequence: 'R U', quoted: 105 },
  { id: 'repeat-five-turns', sequence: "R U2 D' B D'", quoted: 1260 },
];
