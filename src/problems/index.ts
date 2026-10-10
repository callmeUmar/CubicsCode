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
import aHalfTurn from './data/11-a-half-turn';
import oppositeFaces from './data/12-opposite-faces';
import threeFaces from './data/13-three-faces';
import playItBackwards from './data/14-play-it-backwards';
import hiddenCancellation from './data/15-hidden-cancellation';
import fewerThanItTook from './data/16-fewer-than-it-took';
import sixSpots from './data/17-six-spots';
import fourSpots from './data/18-four-spots';
import crossOnEveryFace from './data/19-cross-on-every-face';
import cubeInACube from './data/20-cube-in-a-cube';
import cubeInACubeInACube from './data/21-cube-in-a-cube-in-a-cube';
import verticalStripes from './data/22-vertical-stripes';
import tetris from './data/23-tetris';
import anaconda from './data/24-anaconda';
import python from './data/25-python';
import daisy from './data/26-daisy';
import crossPlusOneCorner from './data/27-cross-plus-one-corner';
import block2x2x2 from './data/28-block-2x2x2';
import block2x2x3 from './data/29-block-2x2x3';
import firstTwoLayers from './data/30-first-two-layers';
import middleLayerEdgeInsertion from './data/31-middle-layer-edge-insertion';
import yellowCross from './data/32-yellow-cross';
import yellowFace from './data/33-yellow-face';
import theAntiSune from './data/34-the-anti-sune';
import theYPerm from './data/35-the-y-perm';
import theJPerm from './data/36-the-j-perm';
import uPermCounterclockwise from './data/37-u-perm-counterclockwise';
import uPermClockwise from './data/38-u-perm-clockwise';
import theHPerm from './data/39-the-h-perm';
import theZPerm from './data/40-the-z-perm';
import flipTwoEdges from './data/41-flip-two-edges';
import twistTwoCorners from './data/42-twist-two-corners';
import cornerCommutator from './data/43-corner-commutator';
import afterTwoHalfTurns from './data/44-after-two-half-turns';
import afterTheTrigger from './data/45-after-the-trigger';
import afterFiveTurns from './data/46-after-five-turns';
import afterTheSune from './data/47-after-the-sune';
import oneTwistedCorner from './data/48-one-twisted-corner';
import twoFlippedEdges from './data/49-two-flipped-edges';
import twoSwappedEdges from './data/50-two-swapped-edges';
import repeatTheTrigger from './data/51-repeat-the-trigger';
import repeatTwoTurns from './data/52-repeat-two-turns';
import repeatFiveTurns from './data/53-repeat-five-turns';
import fullSolveHeadStart from './data/54-full-solve-head-start';
import fullSolveRandom from './data/55-full-solve-random';
import rightAndTopOnly from './data/56-right-and-top-only';
import sixMovesNoMore from './data/57-six-moves-no-more';
import twinCubes from './data/58-twin-cubes';
import fiveStages from './data/59-five-stages';
import mosaicSmiley from './data/60-mosaic-smiley';
import { SKILL_TAGS, isMatchProblem, type MatchProblem, type Problem, type SkillTag } from './types';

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
  aHalfTurn,
  oppositeFaces,
  threeFaces,
  playItBackwards,
  hiddenCancellation,
  fewerThanItTook,
  sixSpots,
  fourSpots,
  crossOnEveryFace,
  cubeInACube,
  cubeInACubeInACube,
  verticalStripes,
  tetris,
  anaconda,
  python,
  daisy,
  crossPlusOneCorner,
  block2x2x2,
  block2x2x3,
  firstTwoLayers,
  middleLayerEdgeInsertion,
  yellowCross,
  yellowFace,
  theAntiSune,
  theYPerm,
  theJPerm,
  uPermCounterclockwise,
  uPermClockwise,
  theHPerm,
  theZPerm,
  flipTwoEdges,
  twistTwoCorners,
  cornerCommutator,
  afterTwoHalfTurns,
  afterTheTrigger,
  afterFiveTurns,
  afterTheSune,
  oneTwistedCorner,
  twoFlippedEdges,
  twoSwappedEdges,
  repeatTheTrigger,
  repeatTwoTurns,
  repeatFiveTurns,
  fullSolveHeadStart,
  fullSolveRandom,
  rightAndTopOnly,
  sixMovesNoMore,
  twinCubes,
  fiveStages,
  mosaicSmiley,
].sort((a, b) => a.number - b.number);

export function getProblem(id: string): Problem | undefined {
  return PROBLEMS.find((p) => p.id === id);
}

/** Like getProblem, but only for problems of kind "match". */
export function getMatchProblem(id: string): MatchProblem | undefined {
  const problem = getProblem(id);
  return problem && isMatchProblem(problem) ? problem : undefined;
}

/** The skill tags that at least one problem uses, in the order of the closed set. */
export const ALL_TAGS: readonly SkillTag[] = SKILL_TAGS.filter((tag) => PROBLEMS.some((p) => p.tags.includes(tag)));

/** The problems that are played by turning a cube until it matches a goal. */
export const MATCH_PROBLEMS: readonly MatchProblem[] = PROBLEMS.filter(isMatchProblem);

export * from './types';
export * from './resolve';
export * from './validate';
