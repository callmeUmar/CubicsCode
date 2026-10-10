/** Turns a problem's data into concrete cube states the app can use. */
import {
  applyMoves,
  fullMask,
  parseMoves,
  solvedState,
  stateFromString,
  type Constraints,
  type CubeState,
  type Mask,
  type Move,
} from '../engine';
import { matchingOptions, orderByRepeating } from '../engine';
import { checkReachable, cycleStructure, type PieceCycle, type Reachability } from '../cube3x3';
import type {
  ChainProblem,
  CycleProblem,
  GoalSpec,
  MatchProblem,
  MultiProblem,
  PossibleProblem,
  PredictProblem,
  Problem,
  StartSpec,
} from './types';
import { FACES, STICKERS, pieceKind, type Face } from '../engine';

/** A match problem with its start, goal and reference worked out. */
export interface ResolvedProblem {
  readonly problem: MatchProblem;
  readonly start: CubeState;
  readonly goal: CubeState;
  readonly mask: Mask;
  readonly reference: readonly Move[];
  readonly constraints: Constraints | undefined;
}

export function resolveStart(start: StartSpec): CubeState {
  switch (start.kind) {
    case 'scramble':
      return applyMoves(solvedState(), start.moves);
    case 'state':
      return stateFromString(start.stickers);
    default:
      throw new Error(`Unknown kind of start: ${JSON.stringify((start as { kind?: unknown })?.kind)}`);
  }
}

export function resolveGoal(goal: GoalSpec): CubeState {
  switch (goal.kind) {
    case 'solved':
      return solvedState();
    case 'moves':
      return applyMoves(solvedState(), goal.moves);
    case 'state':
      return stateFromString(goal.stickers);
    default:
      throw new Error(`Unknown kind of goal: ${JSON.stringify((goal as { kind?: unknown })?.kind)}`);
  }
}

export function resolveProblem(problem: MatchProblem): ResolvedProblem {
  return {
    problem,
    start: resolveStart(problem.start),
    goal: resolveGoal(problem.goal),
    mask: problem.mask ?? fullMask(),
    reference: parseMoves(problem.referenceSolution),
    constraints: problem.constraints,
  };
}

/** A predict problem with its pictures worked out. */
export interface ResolvedPredict {
  readonly problem: PredictProblem;
  readonly start: CubeState;
  readonly sequence: readonly Move[];
  /** The start after the sequence: the picture to be picked. */
  readonly result: CubeState;
  /** The picture each option shows, in the stored order. */
  readonly options: readonly CubeState[];
  /** The options whose picture is the result. Exactly one in a valid problem. */
  readonly correct: readonly number[];
}

export function resolvePredict(problem: PredictProblem): ResolvedPredict {
  const start = resolveStart(problem.start);
  const sequence = parseMoves(problem.sequence);
  return {
    problem,
    start,
    sequence,
    result: applyMoves(start, sequence),
    options: problem.options.map((option) => applyMoves(start, option)),
    correct: matchingOptions(start, problem.sequence, problem.options),
  };
}

/** A possible problem with the checker's verdict on its position. */
export interface ResolvedPossible {
  readonly problem: PossibleProblem;
  readonly position: CubeState;
  /** What the reachability checker says, including which rules the position breaks. */
  readonly verdict: Reachability;
}

export function resolvePossible(problem: PossibleProblem): ResolvedPossible {
  const position = stateFromString(problem.position);
  return { problem, position, verdict: checkReachable(position) };
}

/** A cycle problem with its answer worked out. */
export interface ResolvedCycle {
  readonly problem: CycleProblem;
  /** A solved cube after the sequence has been done once. */
  readonly after: CubeState;
  /** The answer: how many repeats bring the cube back to solved, found by repeating. */
  readonly order: number;
  /** How the pieces move, from which the same answer follows a second way. */
  readonly cycles: readonly PieceCycle[];
}

export function resolveCycle(problem: CycleProblem): ResolvedCycle {
  const after = applyMoves(solvedState(), problem.sequence);
  return { problem, after, order: orderByRepeating(problem.sequence), cycles: cycleStructure(after) };
}

// --- Several cubes, several stages -----------------------------------------

/** One cube of a multi problem, worked out. */
export interface ResolvedMultiCube {
  readonly start: CubeState;
  readonly goal: CubeState;
  readonly mask: Mask;
  /** Which face points at the viewer; F unless the problem says otherwise. */
  readonly viewFace: Face;
}

export interface ResolvedMulti {
  readonly problem: MultiProblem;
  readonly cubes: readonly ResolvedMultiCube[];
  /** One list when the moves are shared; one per cube when they are independent. */
  readonly references: readonly (readonly Move[])[];
  readonly constraints: Constraints | undefined;
}

export function resolveMulti(problem: MultiProblem): ResolvedMulti {
  return {
    problem,
    cubes: problem.cubes.map((cube) => ({
      start: resolveStart(cube.start),
      goal: resolveGoal(cube.goal),
      mask: cube.mask ?? fullMask(),
      viewFace: cube.viewFace ?? 'F',
    })),
    references: problem.referenceSolutions.map((moves) => parseMoves(moves)),
    constraints: problem.constraints,
  };
}

export interface ResolvedChainStage {
  readonly title: string;
  readonly goal: CubeState;
  readonly mask: Mask;
  readonly reference: readonly Move[];
  /** The cube when this stage begins, if the reference solutions are followed. */
  readonly before: CubeState;
  /** The cube when this stage's reference has been played. */
  readonly after: CubeState;
}

export interface ResolvedChain {
  readonly problem: ChainProblem;
  readonly start: CubeState;
  readonly stages: readonly ResolvedChainStage[];
  readonly constraints: Constraints | undefined;
}

export function resolveChain(problem: ChainProblem): ResolvedChain {
  const start = resolveStart(problem.start);
  let cube = start;
  const stages = problem.stages.map((stage, i): ResolvedChainStage => {
    const reference = parseMoves(problem.referenceSolutions[i] ?? '');
    const before = cube;
    cube = applyMoves(before, reference);
    return { title: stage.title, goal: resolveGoal(stage.goal), mask: stage.mask ?? fullMask(), reference, before, after: cube };
  });
  return { problem, start, stages, constraints: problem.constraints };
}

// --- What the play page needs, whatever the kind ----------------------------

/** What each cube must look like for a stage to be done. One entry per cube. */
export interface StageGoals {
  readonly goals: readonly { readonly goal: CubeState; readonly mask: Mask }[];
}

/**
 * One or more cubes, all turned by the same moves, taken through one or more
 * stages. A match problem is one cube and one stage; a multi problem with
 * shared moves is several cubes and one stage; a chain is one cube and several stages.
 */
export interface PlaySetup {
  readonly starts: readonly CubeState[];
  readonly stages: readonly StageGoals[];
  readonly constraints: Constraints | undefined;
  /**
   * Set when each cube has its own moves: a turn is made on one cube, the one
   * that is selected, and the others stay as they are. Left out, every turn is
   * made on all the cubes.
   */
  readonly mode?: 'independent';
}

/** A problem that is played by turning, with everything its page needs. */
export interface Playable {
  readonly problem: MatchProblem | MultiProblem | ChainProblem;
  readonly setup: PlaySetup;
  /** A name for each cube when there are several ("Cube 1"); empty for a single cube. */
  readonly cubeLabels: readonly string[];
  /** The title of each stage when there are several; empty for a single stage. */
  readonly stageTitles: readonly string[];
  /** The reference solution from start to finish. With independent moves: each cube's reference, one cube after another. */
  readonly reference: readonly Move[];
  /** With independent moves: for each move of the reference, the cube it is made on. */
  readonly referenceTargets?: readonly number[];
  /**
   * Set when every cube's goal counts stickers of one face only: that face, for
   * each cube. The cubes can then be shown as one flat picture of those faces.
   */
  readonly faceGoals?: readonly Face[];
  /** The same, one list per stage. */
  readonly referenceByStage: readonly (readonly Move[])[];
  /** The length of the reference: the shortest way we know from start to finish. */
  readonly bestKnownMoves: number;
  readonly provenOptimal: boolean;
}

/**
 * For each mask, the one face all its counted stickers are on; or null if any
 * mask counts stickers of several faces, or of none. Centres are left out of
 * this: they never move, so counting one says nothing about what a goal asks.
 */
export function singleFaces(masks: readonly Mask[]): Face[] | null {
  const faces: Face[] = [];
  const movable = STICKERS.filter((sticker) => pieceKind(sticker.cubie) !== 'center');
  for (const mask of masks) {
    const counted = FACES.filter((face) => movable.some((sticker) => sticker.face === face && mask[sticker.index]));
    if (counted.length !== 1) return null;
    faces.push(counted[0]);
  }
  return faces;
}

/**
 * A problem as the play page takes it, or null for a problem that is not
 * played by turning cubes: the kinds that are answered.
 */
export function toPlayable(problem: Problem): Playable | null {
  switch (problem.kind) {
    case 'match': {
      const { start, goal, mask, reference, constraints } = resolveProblem(problem);
      return {
        problem,
        setup: { starts: [start], stages: [{ goals: [{ goal, mask }] }], constraints },
        cubeLabels: [],
        stageTitles: [],
        reference,
        referenceByStage: [reference],
        bestKnownMoves: problem.bestKnownMoves,
        provenOptimal: problem.provenOptimal === true,
      };
    }
    case 'multi': {
      const { cubes, references, constraints } = resolveMulti(problem);
      if (problem.moveMode === 'independent') {
        const reference = references.flat();
        return {
          problem,
          setup: {
            starts: cubes.map((cube) => cube.start),
            stages: [{ goals: cubes.map(({ goal, mask }) => ({ goal, mask })) }],
            constraints,
            mode: 'independent',
          },
          cubeLabels: cubes.map((_, i) => `Cube ${i + 1}`),
          stageTitles: [],
          reference,
          referenceTargets: references.flatMap((moves, cube) => moves.map(() => cube)),
          faceGoals: singleFaces(cubes.map((cube) => cube.mask)) ?? undefined,
          referenceByStage: [reference],
          bestKnownMoves: reference.length,
          // Cubes with their own moves do not affect each other, so the total is the fewest
          // possible exactly when every cube's own reference is.
          provenOptimal: problem.cubes.every((cube) => cube.provenOptimal === true),
        };
      }
      const reference = references[0] ?? [];
      return {
        problem,
        setup: { starts: cubes.map((cube) => cube.start), stages: [{ goals: cubes.map(({ goal, mask }) => ({ goal, mask })) }], constraints },
        cubeLabels: cubes.map((_, i) => `Cube ${i + 1}`),
        stageTitles: [],
        reference,
        referenceByStage: [reference],
        bestKnownMoves: reference.length,
        provenOptimal: false,
      };
    }
    case 'chain': {
      const { start, stages, constraints } = resolveChain(problem);
      const reference = stages.flatMap((stage) => stage.reference);
      return {
        problem,
        setup: { starts: [start], stages: stages.map(({ goal, mask }) => ({ goals: [{ goal, mask }] })), constraints },
        cubeLabels: [],
        stageTitles: stages.map((stage) => stage.title),
        reference,
        referenceByStage: stages.map((stage) => stage.reference),
        bestKnownMoves: reference.length,
        provenOptimal: false,
      };
    }
    default:
      return null;
  }
}

/**
 * The reference solution of a played problem as lines of text, for showing in
 * full: one line, or one per cube or stage with its name in front. Null for a
 * problem that has no moves to show.
 */
export function referenceLines(problem: Problem): { readonly label: string | null; readonly moves: string }[] | null {
  switch (problem.kind) {
    case 'match':
      return [{ label: null, moves: problem.referenceSolution }];
    case 'multi':
      return problem.moveMode === 'shared'
        ? [{ label: null, moves: problem.referenceSolutions[0] ?? '' }]
        : problem.referenceSolutions.map((moves, i) => ({ label: `Cube ${i + 1}`, moves }));
    case 'chain':
      return problem.referenceSolutions.map((moves, i) => ({ label: `Stage ${i + 1}: ${problem.stages[i]?.title ?? ''}`, moves }));
    default:
      return null;
  }
}
