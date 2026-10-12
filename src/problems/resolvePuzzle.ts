/**
 * Turns the data of a problem on a puzzle of the shared core (every puzzle but
 * the 3x3 track) into states, pictures and moves.
 *
 * The data has the same shape as a 3x3 problem's: a start is a scramble or a
 * string of sticker colours, a goal is the solved puzzle, a sequence from
 * solved or a string of sticker colours, and a mask is one true or false per
 * sticker place. Only the sizes and the notation are the puzzle's own.
 *
 * This file brings in the core's model and group tools, so it is for the
 * validator, scripts and pages that have loaded a puzzle, never the first page.
 */
import { isWholeTurn, type PuzzleMove } from '../core/frame';
import { pictureGoalTest, sequenceOrder, type Held } from '../core/goals';
import { brokenInvariants, isPictureReachable, stateFromPicture, type BrokenInvariant, type GroupToolkit } from '../core/group/toolkit';
import { applyMoves, isSolved, picture, solvedState, type Puzzle, type PuzzleState } from '../core/model';
import type { Notation } from '../core/notation/cube';
import type { Constraints } from '../engine';
import { cubeKit } from '../puzzles/cubeKit';
import { puzzleEntry, type PuzzleEntry } from '../puzzles/registry';
import type { CycleProblem, GoalSpec, MatchProblem, PossibleProblem, StartSpec } from './types';

/** A puzzle of the core with what is needed to work on its problems. */
export interface PuzzleContext {
  readonly entry: PuzzleEntry;
  readonly puzzle: Puzzle;
  readonly notation: Notation;
  readonly toolkit: GroupToolkit;
  /** Layers along an edge, for a cube. */
  readonly size: number;
}

export function puzzleContext(puzzleId: unknown): PuzzleContext {
  const entry = puzzleEntry(puzzleId);
  if (!entry) throw new Error(`There is no puzzle called ${JSON.stringify(puzzleId)}.`);
  // Every puzzle in the registry so far is a cube; the family says how its kit is made.
  const size = Number(entry.id[0]);
  const kit = cubeKit(size);
  return { entry, puzzle: kit.puzzle, notation: kit.notation, toolkit: kit.toolkit(), size };
}

/**
 * A string of sticker colours as the picture it is, checked for length. As on
 * the 3x3, spaces and line breaks are ignored, so the faces can be written apart.
 */
function pictureFromStickers(context: PuzzleContext, stickers: unknown, what: string): string[] {
  const wanted = context.puzzle.sites.length;
  const letters = typeof stickers === 'string' ? stickers.replace(/\s+/g, '') : null;
  if (letters === null || letters.length !== wanted) {
    throw new Error(`${what} of the ${context.puzzle.name} needs ${wanted} stickers, got ${letters === null ? JSON.stringify(stickers) : letters.length}.`);
  }
  return [...letters];
}

/** The state a problem starts from. Throws if it cannot be read or is not the puzzle put together. */
export function resolvePuzzleStart(context: PuzzleContext, start: StartSpec): PuzzleState {
  switch (start?.kind) {
    case 'scramble':
      return applyMoves(context.puzzle, solvedState(context.puzzle), context.notation.parse(start.moves));
    case 'state': {
      const state = stateFromPicture(context.toolkit, pictureFromStickers(context, start.stickers, 'A state'));
      if (!state) throw new Error(`The start is not the ${context.puzzle.name} put together from its real pieces.`);
      return state;
    }
    default:
      throw new Error(`Unknown kind of start: ${JSON.stringify((start as { kind?: unknown })?.kind)}`);
  }
}

/** The picture a problem's goal asks for. */
export function resolvePuzzleGoal(context: PuzzleContext, goal: GoalSpec): string[] {
  const { puzzle, notation } = context;
  switch (goal?.kind) {
    case 'solved':
      return picture(puzzle, solvedState(puzzle));
    case 'moves':
      return picture(puzzle, applyMoves(puzzle, solvedState(puzzle), notation.parse(goal.moves)));
    case 'state':
      return pictureFromStickers(context, goal.stickers, 'A state');
    default:
      throw new Error(`Unknown kind of goal: ${JSON.stringify((goal as { kind?: unknown })?.kind)}`);
  }
}

/** How the notation writes a block turned its own plain way: the spelling of the block with no ' and no 2. */
export function plainBlockName(context: Pick<PuzzleContext, 'puzzle' | 'notation'>, block: PuzzleMove): string {
  const order = context.puzzle.axes[block.axis].order;
  const names = [1, order - 1].map((turns) => context.notation.formatMove({ ...block, turns }));
  return names.find((name) => !name.endsWith("'")) ?? names[0];
}

/**
 * The blocks of layers a problem allows to be turned, as moves by one step,
 * or null if every block is allowed. Throws on a list that cannot be read.
 * The validator and the play page both read the list through this.
 */
export function allowedBlocks(context: Pick<PuzzleContext, 'puzzle' | 'notation'>, constraints: Constraints | undefined): PuzzleMove[] | null {
  const allowed = constraints?.allowedMoves;
  if (allowed === undefined) return null;
  return allowed.map((name) => {
    const parsed = context.notation.parse(String(name));
    // A block is named as its plain turn is written: "R", "Rw", "2L". Not "R'" or "R2", and not a whole-puzzle turn.
    const plain = parsed.length === 1 && !isWholeTurn(context.puzzle, parsed[0]) ? plainBlockName(context, parsed[0]) : null;
    if (plain !== String(name)) throw new Error(`${JSON.stringify(name)} is not the name of a block of layers of the ${context.puzzle.name}`);
    return parsed[0];
  });
}

export interface ResolvedPuzzleMatch {
  readonly context: PuzzleContext;
  readonly start: PuzzleState;
  readonly goal: readonly string[];
  /** One entry per sticker place: does it count. */
  readonly mask: readonly boolean[];
  readonly held: Held;
  readonly reference: readonly PuzzleMove[];
  readonly constraints: Constraints | undefined;
  /** True for a state that shows the goal on the places that count. */
  readonly isGoal: (state: PuzzleState) => boolean;
  /** True if the goal is simply "the puzzle solved". */
  readonly goalIsSolved: boolean;
  /**
   * False for a problem whose reference is only proof that it can be solved
   * (`target: 'none'`): no move target is shown and the reference is never
   * called the best known solution.
   */
  readonly showsTarget: boolean;
}

export function resolvePuzzleMatch(problem: MatchProblem): ResolvedPuzzleMatch {
  const context = puzzleContext(problem.puzzle);
  const start = resolvePuzzleStart(context, problem.start);
  const goal = resolvePuzzleGoal(context, problem.goal);
  const sites = context.puzzle.sites.length;
  const mask = problem.mask ?? new Array<boolean>(sites).fill(true);
  if (!Array.isArray(mask) || mask.length !== sites) {
    throw new Error(`The mask must have ${sites} entries for the ${context.puzzle.name} (got ${Array.isArray(mask) ? mask.length : JSON.stringify(mask)}).`);
  }
  const held: Held = problem.held ?? 'any';
  if (held !== 'any' && held !== 'asShown') throw new Error(`held must be "any" or "asShown" (got ${JSON.stringify(held)}).`);
  return {
    context,
    start,
    goal,
    mask,
    held,
    reference: context.notation.parse(problem.referenceSolution),
    constraints: problem.constraints,
    isGoal: pictureGoalTest(context.puzzle, goal, mask, held),
    goalIsSolved: problem.goal?.kind === 'solved' && mask.every((counts) => counts) && held === 'any',
    showsTarget: problem.target !== 'none',
  };
}

export interface ResolvedPuzzlePossible {
  readonly context: PuzzleContext;
  readonly position: readonly string[];
  /** The position as a state, or null if it is not the puzzle put together from its real pieces. */
  readonly state: PuzzleState | null;
  /** The checker's verdict. False when `state` is null. */
  readonly reachable: boolean;
  /** For a position that cannot be reached: the rules of the puzzle it breaks, as the checker works them out. Empty otherwise. */
  readonly broken: readonly BrokenInvariant[];
}

export function resolvePuzzlePossible(problem: PossibleProblem): ResolvedPuzzlePossible {
  const context = puzzleContext(problem.puzzle);
  const position = pictureFromStickers(context, problem.position, 'A position');
  const state = stateFromPicture(context.toolkit, position);
  const reachable = state !== null && isPictureReachable(context.toolkit, position);
  return { context, position, state, reachable, broken: state !== null && !reachable ? (brokenInvariants(context.toolkit, position) ?? []) : [] };
}

/** "8 corners", "12 pieces with 2 stickers": the pieces a rule is about, counted, as the checker found them. */
const piecesOf = (rule: BrokenInvariant) => `${rule.pieces} pieces with ${rule.stickers} ${rule.stickers === 1 ? 'sticker' : 'stickers'}`;

/**
 * A broken rule in the short form a problem stores in `breaks`. It is made
 * only from what the checker computed, so two people cannot word it two ways.
 */
export function brokenRuleName(rule: BrokenInvariant): string {
  if (rule.kind === 'frame') return `the ${piecesOf(rule)} that are held still`;
  return rule.kind === 'twist' ? `the total twist of the ${piecesOf(rule)}` : `the shuffle of the ${piecesOf(rule)}`;
}

/** The rules a position breaks as one name: what `breaks` must say. */
export function brokenRulesName(rules: readonly BrokenInvariant[]): string {
  return rules.map(brokenRuleName).join(' and ');
}

/** What a cube's pieces with this many stickers are called. */
const cubePieces = (rule: BrokenInvariant): string => {
  if (rule.stickers === 3) return 'corners';
  if (rule.stickers === 2) return rule.pieces === 12 ? 'middle edge pieces' : 'edge pieces of one kind';
  return rule.kind === 'frame' ? 'pieces in the very middle of the faces' : 'centre pieces of one kind';
};

/**
 * A broken rule in a sentence or two for the reader, with the numbers the
 * checker computed. (The words for the pieces are a cube's; every puzzle in
 * the registry so far is one.)
 */
export function brokenRuleSays(rule: BrokenInvariant): string {
  const pieces = `${rule.pieces} ${cubePieces(rule)}`;
  if (rule.kind === 'frame') {
    return `The ${pieces} are fixed to the core: however the layers are turned, they never move against each other. In this position they are arranged in a way that no way of holding the cube gives.`;
  }
  if (rule.kind === 'twist' && rule.modulus === 2) {
    return `Each of the ${pieces} sits in its place either the right way round or flipped. Every turn flips an even number of them, so the number that are flipped is always even. In this position it is odd.`;
  }
  if (rule.kind === 'twist') {
    return `Each of the ${pieces} can sit in its place turned ${rule.modulus} ways. However the layers are turned, the turns of all ${rule.pieces} add up to a whole number of full turns. In this position they are off by ${rule.value} out of ${rule.modulus}.`;
  }
  return `Turning layers can only shuffle the ${pieces} in step with the other pieces: an exchange of two of them never comes alone. In this position it does.`;
}

export interface ResolvedPuzzleCycle {
  readonly context: PuzzleContext;
  readonly sequence: readonly PuzzleMove[];
  /**
   * The answer: how many times the sequence must be done before the puzzle is
   * back in the identical state (every piece in place and turned as it was).
   */
  readonly order: number;
  /**
   * How many times it must be done, from solved, before the puzzle LOOKS as it
   * did. Less than `order` when pieces that look alike have changed places, or
   * a piece has been turned in a way that cannot be seen.
   */
  readonly looksTheSameAfter: number;
  /**
   * How many times it must be done, from solved, before the puzzle is solved
   * by its own solved rule (however it is then held). A cycle problem is only
   * acceptable when this is `order`: the answer must not depend on how it is
   * judged.
   */
  readonly solvedAfter: number;
}

/** No sequence is repeated more often than this to find when the picture comes back. */
const REPEAT_LIMIT = 200_000;

export function resolvePuzzleCycle(problem: CycleProblem): ResolvedPuzzleCycle {
  const context = puzzleContext(problem.puzzle);
  const { puzzle } = context;
  const sequence = context.notation.parse(problem.sequence);
  const order = sequenceOrder(puzzle, sequence);
  // The picture comes back, and the puzzle is solved again, after numbers of repeats that divide the order.
  let looksTheSameAfter = order;
  let solvedAfter = order;
  if (order <= REPEAT_LIMIT) {
    const before = picture(puzzle, solvedState(puzzle)).join('');
    let state = solvedState(puzzle);
    let [looks, solved] = [false, false];
    for (let repeat = 1; repeat <= order && !(looks && solved); repeat++) {
      state = applyMoves(puzzle, state, sequence);
      if (order % repeat !== 0) continue;
      if (!solved && isSolved(puzzle, state)) [solved, solvedAfter] = [true, repeat];
      if (!looks && picture(puzzle, state).join('') === before) [looks, looksTheSameAfter] = [true, repeat];
    }
  }
  return { context, sequence, order, looksTheSameAfter, solvedAfter };
}
