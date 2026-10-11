/**
 * The validator's rules for problems on the puzzles of the shared core: every
 * puzzle but the 3x3, whose own rules stay in validate.ts.
 *
 * The rules are the 3x3's rules, asked of the core instead of the 3x3 engine:
 * the start and the goal must be reachable, the reference solution must work
 * and be counted in the puzzle's own metric, a claim of "shortest possible"
 * must be proven by the puzzle's own search or solver, constraints must be
 * kept, and an answer is always computed, never stored and trusted.
 *
 * Three kinds of problem exist on these puzzles: match, possible and cycle.
 *
 * validate.ts does not import this file (that would put the core's model and
 * solvers into the first page). Import it where problems on these puzzles are
 * validated: the validate script, tests, and pages that have loaded a puzzle.
 */
import { isWholeTurn, type PuzzleMove } from '../core/frame';
import { isPictureReachable, isReachable } from '../core/group/toolkit';
import { countMoves, sameBlock } from '../core/metric';
import { applyMoves, isSolved, picture, solvedState } from '../core/model';
import { CUBE_SEARCH_DEPTH } from '../core/puzzles/cubes';
import { createOptimalSolver, type OptimalSolver } from '../core/solvers/optimal';
import { blockMoves, blockMovesUpToRotation, findShortestSolution } from '../core/solvers/search';
import {
  resolvePuzzleCycle,
  resolvePuzzleMatch,
  resolvePuzzlePossible,
  type PuzzleContext,
  type ResolvedPuzzleCycle,
  type ResolvedPuzzleMatch,
  type ResolvedPuzzlePossible,
} from './resolvePuzzle';
import { DIFFICULTIES, difficultyForMoves, type CycleProblem, type MatchProblem, type PossibleProblem, type Problem } from './types';
import { MATCH_PROVENANCE_ITEMS, checkHandSetDifficulty, checkProvenance, installPuzzleRules, isText, plural, quoted, storedAnswerFields } from './validateShared';

/** The fields of a match problem that only the 3x3 track has, with what each is. */
const ONLY_ON_THE_3X3: readonly (readonly [keyof MatchProblem, string])[] = [
  ['pattern', 'a named pattern check'],
  ['effect', 'a start built from a written effect'],
  ['commutator', 'a reference checked as a commutator'],
];

/** The first place a sequence turns the same block twice in a row, as "Rw Rw'", or null. */
function sameBlockTwice(context: PuzzleContext, moves: readonly PuzzleMove[]): string | null {
  const repeat = moves.findIndex((move, i) => i > 0 && sameBlock(move, moves[i - 1]));
  return repeat > 0 ? `${context.notation.formatMove(moves[repeat - 1])} ${context.notation.formatMove(moves[repeat])}` : null;
}

/** The first turn of the whole puzzle in a sequence, as "x", or null. */
function wholeTurnIn(context: PuzzleContext, moves: readonly PuzzleMove[]): string | null {
  const whole = moves.find((move) => isWholeTurn(context.puzzle, move));
  return whole ? context.notation.formatMove(whole) : null;
}

const optimalSolvers = new WeakMap<object, OptimalSolver | null>();
/** The puzzle's exact solver, if it has one. */
function optimalSolverOf(context: PuzzleContext): OptimalSolver | null {
  if (context.entry.solver !== 'optimal') return null;
  if (!optimalSolvers.has(context.toolkit)) optimalSolvers.set(context.toolkit, createOptimalSolver(context.toolkit));
  return optimalSolvers.get(context.toolkit) ?? null;
}

/** How the notation writes a block turned its own plain way: the spelling of the block with no ' and no 2. */
function plainName(context: PuzzleContext, block: PuzzleMove): string {
  const order = context.puzzle.axes[block.axis].order;
  const names = [1, order - 1].map((turns) => context.notation.formatMove({ ...block, turns }));
  return names.find((name) => !name.endsWith("'")) ?? names[0];
}

/** The blocks a problem allows, as moves by one step, or null if every block is allowed. Throws on a bad list. */
function allowedBlocks(context: PuzzleContext, resolved: ResolvedPuzzleMatch): PuzzleMove[] | null {
  const allowed = resolved.constraints?.allowedMoves;
  if (allowed === undefined) return null;
  return allowed.map((name) => {
    const parsed = context.notation.parse(String(name));
    // A block is named as its plain turn is written: "R", "Rw", "2L". Not "R'" or "R2", and not a whole-puzzle turn.
    const plain = parsed.length === 1 && !isWholeTurn(context.puzzle, parsed[0]) ? plainName(context, parsed[0]) : null;
    if (plain !== String(name)) throw new Error(`${quoted(name)} is not the name of a block of layers of the ${context.puzzle.name}`);
    return parsed[0];
  });
}

function checkPuzzleMatch(problem: MatchProblem, reasons: string[]): void {
  checkProvenance(problem, MATCH_PROVENANCE_ITEMS, reasons);
  for (const [field, what] of ONLY_ON_THE_3X3) {
    if (problem[field] !== undefined) reasons.push(`"${field}" (${what}) is only available on the 3x3 for now`);
  }

  // --- Start, goal and reference must be readable ---
  let resolved: ResolvedPuzzleMatch;
  try {
    resolved = resolvePuzzleMatch(problem);
  } catch (error) {
    reasons.push(`start, goal or reference solution cannot be read: ${(error as Error).message}`);
    return;
  }
  const { context, start, goal, mask, reference, constraints, isGoal } = resolved;
  const { puzzle, notation, toolkit } = context;

  // --- The start, and a goal where every sticker counts, must be reachable ---
  if (mask.every((counts) => !counts)) reasons.push('the mask counts no sticker at all, so every state would be the goal');
  if (!isReachable(toolkit, start) && !isPictureReachable(toolkit, picture(puzzle, start))) {
    reasons.push(`the start cannot be reached by turning a real ${puzzle.name}`);
  }
  if (mask.every((counts) => counts) && !isPictureReachable(toolkit, goal)) {
    reasons.push(`the goal cannot be reached by turning a real ${puzzle.name}`);
  }

  // --- The reference solution must work, in moves that count ---
  const solves = isGoal(applyMoves(puzzle, start, reference));
  if (!solves) reasons.push('the reference solution does not take the start to the goal');
  const whole = wholeTurnIn(context, reference);
  if (whole) reasons.push(`the reference solution turns the whole puzzle (${whole}), which is not a move; leave it out`);
  const repeat = sameBlockTwice(context, reference);
  if (repeat) reasons.push(`the reference solution turns the same block of layers twice in a row (${repeat})`);

  // bestKnownMoves is counted in the puzzle's own metric.
  const counted = countMoves(puzzle, reference);
  if (problem.bestKnownMoves !== counted) {
    reasons.push(`bestKnownMoves is ${problem.bestKnownMoves} but the reference solution has ${plural(counted)} (${context.entry.metric.id} metric)`);
  }

  const trivial = isGoal(start);
  if (trivial) reasons.push('the start already matches the goal, so there is nothing to solve');

  // --- Constraints ---
  let blocks: PuzzleMove[] | null = null;
  let constraintsUsable = true;
  if (constraints !== undefined) {
    const { allowedMoves, maxMoves } = constraints;
    if (allowedMoves !== undefined && (!Array.isArray(allowedMoves) || allowedMoves.length === 0)) {
      reasons.push('constraints: allowedMoves must list at least one block of layers');
      constraintsUsable = false;
    } else {
      try {
        blocks = allowedBlocks(context, resolved);
      } catch (error) {
        reasons.push(`constraints: allowedMoves contains ${(error as Error).message}`);
        constraintsUsable = false;
      }
    }
    if (maxMoves !== undefined && (!Number.isInteger(maxMoves) || maxMoves < 1)) {
      reasons.push(`constraints: maxMoves must be a whole number of at least 1 (got ${quoted(maxMoves)})`);
      constraintsUsable = false;
    }
    if (constraintsUsable) {
      if (blocks) {
        const banned = [...new Set(reference.filter((move) => !blocks!.some((block) => sameBlock(block, move))).map((move) => notation.formatMove(move)))];
        if (banned.length > 0) {
          reasons.push(`the reference solution uses ${banned.join(', ')}, but only turns of ${constraints.allowedMoves!.join(', ')} are allowed`);
        }
      }
      if (maxMoves !== undefined && maxMoves < counted) {
        reasons.push(`maxMoves is ${maxMoves} but bestKnownMoves is ${counted}, so no known solution fits the limit`);
      }
    }
  }

  // --- What the description promises about the start must be true of the start ---
  for (const promise of problem.alreadySolved ?? []) {
    if (!isText(promise?.what) || !Array.isArray(promise.mask) || promise.mask.length !== puzzle.sites.length) {
      reasons.push('alreadySolved: each entry needs a "what" in words and a mask of the right size');
      continue;
    }
    if (!String(problem.description).toLowerCase().includes(promise.what.toLowerCase())) {
      reasons.push(`the description does not mention "${promise.what}", which the problem promises already solved at the start`);
    }
    // Judged with the puzzle held as shown: a promise names particular places.
    const shown = picture(puzzle, start);
    const solvedPicture = picture(puzzle, solvedState(puzzle));
    if (!promise.mask.every((counts, i) => !counts || shown[i] === solvedPicture[i])) {
      reasons.push(`the description promises "${promise.what}" already solved at the start, but the start does not have it solved`);
    }
  }

  // --- What the description says about the scramble ---
  if (problem.scrambleShown !== undefined) {
    if (problem.scrambleShown !== 'plain' && problem.scrambleShown !== 'shortcut') {
      reasons.push(`scrambleShown must be "plain" or "shortcut" (got ${quoted(problem.scrambleShown)})`);
    } else if (problem.start.kind !== 'scramble') {
      reasons.push('scrambleShown is set, but the start is not written as a scramble');
    } else {
      const scramble = problem.start.moves;
      if (!isText(scramble) || !String(problem.description).includes(scramble)) {
        reasons.push(`the description does not show the scramble "${scramble}"`);
      }
      const turns = countMoves(puzzle, notation.parse(scramble));
      if (problem.scrambleShown === 'shortcut' && counted >= turns) {
        reasons.push(
          `the description promises a shortcut, but the reference solution (${plural(counted)}) is not shorter than the scramble it shows (${plural(turns)})`,
        );
      }
    }
  }

  // --- Optimality: proven by the puzzle's own solver or search, or not claimed ---
  if (solves && !trivial && constraintsUsable && !whole && !repeat) {
    const exact = resolved.goalIsSolved && !blocks ? optimalSolverOf(context) : null;
    const limit = (resolved.held === 'any' ? CUBE_SEARCH_DEPTH[context.size]?.upToRotation : CUBE_SEARCH_DEPTH[context.size]?.everyBlockMove) ?? 0;
    let shorter: readonly PuzzleMove[] | null | undefined; // undefined: could not be decided
    if (exact) {
      const best = exact.solve(start);
      shorter = best.length < counted ? best : null;
    } else if (counted - 1 <= limit) {
      // With the puzzle held any way, blocks that include the first layer add nothing (see blockMovesUpToRotation).
      const every = resolved.held === 'any' ? blockMovesUpToRotation(puzzle) : blockMoves(puzzle);
      const moves = blocks ? blockMoves(puzzle).filter((move) => blocks!.some((block) => sameBlock(block, move))) : every;
      shorter = findShortestSolution(puzzle, start, isGoal, { maxDepth: counted - 1, moves });
    }
    if (shorter) {
      reasons.push(`the reference solution is not the shortest: ${notation.format(shorter)} (${plural(shorter.length)}) also reaches the goal`);
    } else if (shorter === null && problem.provenOptimal !== true) {
      reasons.push(`${exact ? 'the exact solver' : 'the search'} shows no shorter solution exists, so this should be marked provenOptimal: true`);
    } else if (shorter === undefined && problem.provenOptimal === true) {
      reasons.push(
        `provenOptimal can only be claimed up to ${limit + 1} moves on the ${puzzle.name}, where the search can check it (this has ${counted})`,
      );
    }
  }

  // --- Level rule: by the number of moves, as on the 3x3 ---
  const expected = difficultyForMoves(counted);
  if (DIFFICULTIES.includes(problem.difficulty) && problem.difficulty !== expected && !isText(problem.difficultyNote)) {
    reasons.push(`difficulty is ${problem.difficulty} but ${plural(counted)} means ${expected} by the rule; change it or give the reason in difficultyNote`);
  }
}

function checkPuzzlePossible(problem: PossibleProblem, reasons: string[]): void {
  const hasReference = problem.referenceSolution !== undefined;
  checkProvenance(problem, hasReference ? ['position', 'reference'] : ['position'], reasons);
  checkHandSetDifficulty(problem, reasons);
  if (!isText(problem.explanation)) reasons.push('explanation is missing');
  if (problem.answer !== 'possible' && problem.answer !== 'impossible') {
    reasons.push(`answer must be "possible" or "impossible" (got ${quoted(problem.answer)})`);
  }

  let resolved: ResolvedPuzzlePossible;
  try {
    resolved = resolvePuzzlePossible(problem);
  } catch (error) {
    reasons.push(`the position cannot be read: ${(error as Error).message}`);
    return;
  }
  const { context, state, reachable } = resolved;
  const { puzzle, notation } = context;
  if (!state) {
    // The rules about what turning can reach only apply to a puzzle made of its real pieces.
    reasons.push(`the position is not the ${puzzle.name} put together from its real pieces`);
    return;
  }
  if (isSolved(puzzle, state)) reasons.push(`the position is the solved ${puzzle.name}, so there is nothing to decide`);

  // --- The stored answer must be the checker's ---
  if (reachable && problem.answer === 'impossible') {
    reasons.push('the stored answer is "impossible", but the checker says this position can be reached by turning the puzzle');
  }
  if (!reachable && problem.answer === 'possible') {
    reasons.push('the stored answer is "possible", but the checker says this position cannot be reached by turning the puzzle');
  }

  // --- A reachable position proves itself with a solution; an unreachable one has none ---
  if (!reachable) {
    if (hasReference) reasons.push('an impossible position cannot have a reference solution');
    return;
  }
  if (!isText(problem.referenceSolution)) {
    reasons.push('a possible position needs a reference solution that solves it');
    return;
  }
  let reference: PuzzleMove[];
  try {
    reference = notation.parse(problem.referenceSolution);
  } catch (error) {
    reasons.push(`the reference solution cannot be read: ${(error as Error).message}`);
    return;
  }
  if (!isSolved(puzzle, applyMoves(puzzle, state, reference))) reasons.push('the reference solution does not solve the position');
  const whole = wholeTurnIn(context, reference);
  if (whole) reasons.push(`the reference solution turns the whole puzzle (${whole}), which is not a move; leave it out`);
  const repeat = sameBlockTwice(context, reference);
  if (repeat) reasons.push(`the reference solution turns the same block of layers twice in a row (${repeat})`);
}

function checkPuzzleCycle(problem: CycleProblem, reasons: string[]): void {
  checkProvenance(problem, ['sequence'], reasons);
  checkHandSetDifficulty(problem, reasons);
  for (const field of storedAnswerFields(problem)) {
    reasons.push(`a cycle problem must not store its answer; it is computed from the sequence (remove "${field}")`);
  }

  let resolved: ResolvedPuzzleCycle;
  try {
    resolved = resolvePuzzleCycle(problem);
  } catch (error) {
    reasons.push(`the sequence cannot be read: ${(error as Error).message}`);
    return;
  }
  const { context, sequence, order } = resolved;
  if (sequence.length === 0) {
    reasons.push('the sequence has no moves');
    return;
  }
  const whole = wholeTurnIn(context, sequence);
  if (whole) reasons.push(`the sequence turns the whole puzzle (${whole}), which is not a move; leave it out`);
  const repeat = sameBlockTwice(context, sequence);
  if (repeat) reasons.push(`the sequence turns the same block of layers twice in a row (${repeat})`);
  if (order === 1) reasons.push('the sequence leaves the puzzle as it was after one go, so there is nothing to count');
}

/** Every reason a problem on a puzzle of the core is not acceptable, added to `reasons`. */
export function checkPuzzleProblem(problem: Problem, reasons: string[]): void {
  if (problem.kind === 'match') checkPuzzleMatch(problem, reasons);
  else if (problem.kind === 'possible') checkPuzzlePossible(problem, reasons);
  else if (problem.kind === 'cycle') checkPuzzleCycle(problem, reasons);
}

/**
 * What makes two problems on a puzzle of the core the same puzzle (see
 * puzzleKey in validate.ts). Null if the problem cannot be read.
 */
export function puzzleProblemKey(problem: Problem): { readonly key: string; readonly same: string } | null {
  try {
    switch (problem.kind) {
      case 'match': {
        const { context, start, goal, mask, held } = resolvePuzzleMatch(problem);
        const shown = picture(context.puzzle, start).join('');
        return {
          key: `${problem.puzzle} match ${shown}>${goal.map((colour, i) => (mask[i] ? colour : '.')).join('')} ${held}`,
          same: 'has the same start, goal and mask as',
        };
      }
      case 'possible':
        return { key: `${problem.puzzle} possible ${resolvePuzzlePossible(problem).position.join('')}`, same: 'shows the same position as' };
      case 'cycle': {
        const { context, sequence } = resolvePuzzleCycle(problem);
        const after = applyMoves(context.puzzle, solvedState(context.puzzle), sequence);
        return {
          key: `${problem.puzzle} cycle ${Array.from({ length: after.length }, (_, piece) => after[piece]).join(',')}`,
          same: 'has a sequence that does the same to the puzzle as the one in',
        };
      }
      default:
        return null;
    }
  } catch {
    return null;
  }
}

/** The answer the core computes for a problem that is answered and not played (see computedAnswer in validate.ts). */
export function puzzleAnswer(problem: Problem): string {
  switch (problem.kind) {
    case 'possible': {
      const { state, reachable } = resolvePuzzlePossible(problem);
      return !state ? '?' : reachable ? 'possible' : 'impossible';
    }
    case 'cycle': {
      const { order, looksTheSameAfter } = resolvePuzzleCycle(problem);
      // The answer is when every piece is back. If the puzzle looks the same sooner, say so beside it.
      return looksTheSameAfter === order ? String(order) : `${order} (looks the same after ${looksTheSameAfter})`;
    }
    default:
      return '-';
  }
}

/** The number in the "moves" column of the summary, for a problem on a puzzle of the core. */
export function puzzleReferenceMoves(problem: Problem): string {
  return problem.kind === 'match' ? String(problem.bestKnownMoves) : '-';
}

// Importing this file is what makes validate.ts able to check problems on these puzzles (see validateShared.ts).
installPuzzleRules({ check: checkPuzzleProblem, key: puzzleProblemKey, answer: puzzleAnswer, moves: puzzleReferenceMoves });
