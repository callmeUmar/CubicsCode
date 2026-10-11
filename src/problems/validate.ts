/**
 * Checks that every problem is well formed and that its solution really works.
 * Used by `npm run validate` (scripts/validate.ts), by the test suite and by
 * the dev-only review mode, so a broken problem fails in all three.
 */
import {
  FACES,
  applyMoves,
  commutator,
  constraintViolations,
  countMoves,
  findShortestSolution,
  formatMove,
  formatMoves,
  matchesGoal,
  parseMoves,
  solvedState,
  stateToString,
  STICKERS,
  STICKER_COUNT,
  type Constraints,
  type CubeState,
  type Mask,
  type Move,
} from '../engine';
import {
  EFFECT_SHAPES,
  INVARIANT_RULE,
  PATTERN_CHECKS,
  buildEffect,
  isEffectShapeId,
  isPatternId,
  reachabilityProblems,
} from '../cube3x3';
import {
  resolveChain,
  resolveCycle,
  resolveMulti,
  resolvePossible,
  resolvePredict,
  resolveProblem,
  type ResolvedChain,
  type ResolvedCycle,
  type ResolvedMulti,
  type ResolvedPossible,
  type ResolvedPredict,
  type ResolvedProblem,
} from './resolve';
import { PUZZLE_IDS, puzzleEntry } from '../puzzles/registry';
import {
  MATCH_PROVENANCE_ITEMS,
  RULES_NOT_LOADED,
  checkHandSetDifficulty,
  checkProvenance,
  isText,
  plural,
  puzzleRules,
  quoted,
  storedAnswerFields,
  type ValidationFailure,
} from './validateShared';
import {
  DIFFICULTIES,
  IMPLEMENTED_KINDS,
  KINDS,
  SKILL_TAGS,
  ratingOf,
  difficultyForMoves,
  expectedDifficulty,
  type ChainProblem,
  type CycleProblem,
  type MatchProblem,
  type MultiProblem,
  type PossibleProblem,
  type PredictProblem,
  type Problem,
} from './types';

/**
 * Reference solutions up to this many moves are checked for true optimality:
 * an exhaustive search of every shorter sequence (so up to one move less) must
 * find nothing. Longer ones would take too long, so they stay "best known".
 */
export const PROVABLE_MOVES = 7;

export type { ValidationFailure };

/** Checks on the fields every kind of problem has. */
function checkCommonFields(problem: Problem, reasons: string[]): void {
  if (!isText(problem.id) || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(problem.id)) {
    reasons.push('id must be lowercase letters, digits and hyphens');
  }
  if (!isText(problem.title)) reasons.push('title is missing');
  // Rating = track rating: a problem takes its rating from its puzzle's track, so the puzzle must be one.
  if (!puzzleEntry(problem.puzzle)) {
    reasons.push(`puzzle must be one of ${PUZZLE_IDS.join(', ')} (got ${quoted(problem.puzzle)})`);
  }
  if (!DIFFICULTIES.includes(problem.difficulty)) {
    reasons.push(`difficulty must be one of ${DIFFICULTIES.join(', ')} (got ${quoted(problem.difficulty)})`);
  }
  if (!Array.isArray(problem.tags) || problem.tags.length === 0) {
    reasons.push('needs at least one tag');
  } else {
    for (const tag of problem.tags) {
      if (!SKILL_TAGS.includes(tag)) {
        reasons.push(`tag ${quoted(tag)} is not a skill tag (allowed: ${SKILL_TAGS.join(', ')})`);
      }
    }
  }
  if (!isText(problem.description)) reasons.push('description is missing');
  for (const tier of ['nudge', 'firstSteps', 'explanation'] as const) {
    if (!isText(problem.hints?.[tier])) reasons.push(`hint tier "${tier}" is missing`);
  }
}

/** Problems with the constraints themselves, before any sequence is checked against them. */
function checkConstraintShape(constraints: Constraints | undefined, reasons: string[]): boolean {
  if (constraints === undefined) return true;
  const before = reasons.length;
  const { allowedMoves, maxMoves } = constraints;
  if (allowedMoves !== undefined) {
    if (!Array.isArray(allowedMoves) || allowedMoves.length === 0) {
      reasons.push('constraints: allowedMoves must list at least one face');
    } else {
      for (const face of allowedMoves) {
        if (!FACES.includes(face)) reasons.push(`constraints: allowedMoves contains ${quoted(face)}, which is not a face`);
      }
    }
  }
  if (maxMoves !== undefined && (!Number.isInteger(maxMoves) || maxMoves < 1)) {
    reasons.push(`constraints: maxMoves must be a whole number of at least 1 (got ${quoted(maxMoves)})`);
  }
  return reasons.length === before;
}

function checkMatch(problem: MatchProblem, reasons: string[]): void {
  checkProvenance(problem, MATCH_PROVENANCE_ITEMS, reasons);

  // --- Start, goal and reference must be readable ---
  let resolved: ResolvedProblem;
  try {
    resolved = resolveProblem(problem);
  } catch (error) {
    reasons.push(`start, goal or reference solution cannot be read: ${(error as Error).message}`);
    return;
  }
  const { start, goal, mask, reference, constraints } = resolved;
  if (mask.length !== STICKER_COUNT) {
    reasons.push(`mask must have ${STICKER_COUNT} entries (got ${mask.length})`);
    return;
  }

  // --- The start, and a goal where every sticker counts, must be real cubes ---
  // (A masked goal only says what some stickers must show, so the rest need not make a real cube.)
  for (const problem of reachabilityProblems(start)) reasons.push(`the start ${problem}`);
  if (mask.every((counts) => counts)) {
    for (const problem of reachabilityProblems(goal)) reasons.push(`the goal ${problem}`);
  }

  // --- The reference solution must work ---
  const solves = matchesGoal(applyMoves(start, reference), goal, mask);
  if (!solves) reasons.push('the reference solution does not take the start to the goal');

  const repeat = reference.findIndex((move, i) => i > 0 && move.face === reference[i - 1].face);
  if (repeat > 0) {
    reasons.push(
      `the reference solution turns the same face twice in a row (${formatMove(reference[repeat - 1])} ${formatMove(reference[repeat])})`,
    );
  }

  if (problem.bestKnownMoves !== reference.length) {
    reasons.push(
      `bestKnownMoves is ${problem.bestKnownMoves} but the reference solution has ${plural(reference.length)}`,
    );
  }

  const trivial = matchesGoal(start, goal, mask);
  if (trivial) reasons.push('the start already matches the goal, so there is nothing to solve');

  // --- Constraints ---
  const constraintsUsable = checkConstraintShape(constraints, reasons);
  if (constraintsUsable && constraints) {
    for (const violation of constraintViolations(reference, constraints)) {
      reasons.push(`the reference solution ${violation}`);
    }
    if (constraints.maxMoves !== undefined && constraints.maxMoves < problem.bestKnownMoves) {
      reasons.push(
        `maxMoves is ${constraints.maxMoves} but bestKnownMoves is ${problem.bestKnownMoves}, so no known solution fits the limit`,
      );
    }
  }

  // --- A start that is built from a written effect must be exactly what that effect builds ---
  const written = problem.effect;
  if (written !== undefined) {
    if (!isText(written.says)) reasons.push('effect: "says" must describe the effect in words');
    let built: ReturnType<typeof buildEffect> | undefined;
    try {
      built = buildEffect(written.effect);
    } catch (error) {
      reasons.push(`the written effect cannot be built: ${(error as Error).message}`);
    }
    if (built && stateToString(built) !== stateToString(start)) {
      reasons.push('the start is not the state its written effect builds');
    }
    if (written.shape !== undefined) {
      if (!isEffectShapeId(written.shape)) {
        reasons.push(`effect shape ${quoted(written.shape)} does not exist (known: ${Object.keys(EFFECT_SHAPES).join(', ')})`);
      } else if (!EFFECT_SHAPES[written.shape].test(start)) {
        reasons.push(`the start is not of the kind "${written.shape}". It should be: ${EFFECT_SHAPES[written.shape].says}`);
      }
    }
  }

  // --- A reference that is a commutator must be exactly S A B A' B' S' ---
  if (problem.commutator !== undefined) {
    const { a, b, setup } = problem.commutator;
    let expected: string | undefined;
    try {
      if (!isText(a) || !isText(b)) throw new Error('parts a and b must both be given');
      expected = formatMoves(parseMoves(commutator(a, b, setup)));
    } catch (error) {
      reasons.push(`the commutator parts cannot be read: ${(error as Error).message}`);
    }
    if (expected !== undefined && expected !== formatMoves(reference)) {
      reasons.push(`the reference solution is not the commutator of its parts; that would be ${expected}`);
    }
    if (written?.shape === undefined) {
      reasons.push('a commutator problem must build its start from a written effect and say what kind of effect it is');
    }
  }

  // --- What the description promises about the start must be true of the start ---
  for (const promise of problem.alreadySolved ?? []) {
    if (!isText(promise?.what) || !Array.isArray(promise.mask) || promise.mask.length !== STICKER_COUNT) {
      reasons.push('alreadySolved: each entry needs a "what" in words and a mask of the right size');
      continue;
    }
    if (!String(problem.description).toLowerCase().includes(promise.what.toLowerCase())) {
      reasons.push(`the description does not mention "${promise.what}", which the problem promises already solved at the start`);
    }
    if (!matchesGoal(start, solvedState(), promise.mask)) {
      reasons.push(`the description promises "${promise.what}" already solved at the start, but the start does not have it solved`);
    }
  }

  // --- A goal that is a named pattern must really be that pattern ---
  const pattern = problem.pattern as { check?: unknown; visualOnly?: unknown } | undefined;
  if (pattern === undefined) {
    if ((problem.tags ?? []).includes('Patterns')) {
      reasons.push(
        'tagged Patterns, so it must say how its goal picture is verified: pattern: { check } or pattern: { visualOnly }',
      );
    }
  } else if ((pattern.check === undefined) === (pattern.visualOnly === undefined)) {
    reasons.push('pattern must have exactly one of check and visualOnly');
  } else if (pattern.check !== undefined) {
    if (!isPatternId(pattern.check)) {
      reasons.push(
        `pattern check ${quoted(pattern.check)} does not exist (known: ${Object.keys(PATTERN_CHECKS).join(', ')})`,
      );
    } else if (!PATTERN_CHECKS[pattern.check].test(goal)) {
      reasons.push(
        `the goal is not the pattern "${pattern.check}". It should be: ${PATTERN_CHECKS[pattern.check].says}`,
      );
    }
  } else if (!isText(pattern.visualOnly)) {
    reasons.push('pattern.visualOnly must say why there is no check and what to look for');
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
      const turns = parseMoves(scramble).length;
      if (problem.scrambleShown === 'shortcut' && reference.length >= turns) {
        reasons.push(
          `the description promises a shortcut, but the reference solution (${plural(reference.length)}) is not shorter than the scramble it shows (${plural(turns)})`,
        );
      }
    }
  }

  // --- Optimality: provable only for short solutions ---
  if (solves && !trivial && constraintsUsable) {
    if (reference.length <= PROVABLE_MOVES) {
      const shorter = findShortestSolution(start, goal, mask, reference.length - 1, constraints?.allowedMoves);
      if (shorter) {
        reasons.push(
          `the reference solution is not the shortest: ${formatMoves(shorter)} (${plural(shorter.length)}) also reaches the goal`,
        );
      } else if (problem.provenOptimal !== true) {
        reasons.push('the search shows no shorter solution exists, so this should be marked provenOptimal: true');
      }
    } else if (problem.provenOptimal === true) {
      reasons.push(
        `provenOptimal can only be claimed up to ${PROVABLE_MOVES} moves, where the search can check it (this has ${reference.length})`,
      );
    }
  }

  // --- Difficulty rule ---
  const expected = difficultyForMoves(countMoves(reference));
  if (DIFFICULTIES.includes(problem.difficulty) && problem.difficulty !== expected && !isText(problem.difficultyNote)) {
    reasons.push(
      `difficulty is ${problem.difficulty} but ${plural(reference.length)} means ${expected} by the rule; change it or give the reason in difficultyNote`,
    );
  }
}

// --- The kinds that are answered, not played ---------------------------------

/** The first place a sequence turns the same face twice in a row, as "R R'", or null. */
function sameFaceTwice(moves: readonly { readonly face: string }[], formatted: readonly string[]): string | null {
  const repeat = moves.findIndex((move, i) => i > 0 && move.face === moves[i - 1].face);
  return repeat > 0 ? `${formatted[repeat - 1]} ${formatted[repeat]}` : null;
}

function checkPredict(problem: PredictProblem, reasons: string[]): void {
  checkProvenance(problem, ['start', 'sequence', 'options'], reasons);
  for (const field of storedAnswerFields(problem)) {
    reasons.push(`a predict problem must not store which option is right; the engine finds it (remove "${field}")`);
  }
  if (!Array.isArray(problem.options) || problem.options.length !== 4) {
    reasons.push(`needs exactly 4 options (got ${Array.isArray(problem.options) ? problem.options.length : quoted(problem.options)})`);
    return;
  }

  let resolved: ResolvedPredict;
  try {
    resolved = resolvePredict(problem);
  } catch (error) {
    reasons.push(`start, sequence or options cannot be read: ${(error as Error).message}`);
    return;
  }
  const { start, sequence, options, correct } = resolved;
  for (const problem of reachabilityProblems(start)) reasons.push(`the start ${problem}`);

  if (sequence.length === 0) {
    reasons.push('the sequence has no moves');
    return;
  }
  const repeat = sameFaceTwice(sequence, sequence.map(formatMove));
  if (repeat) reasons.push(`the sequence turns the same face twice in a row (${repeat})`);

  // --- Four different pictures, exactly one of them the result ---
  const pictures = options.map(stateToString);
  for (let a = 0; a < pictures.length; a++) {
    for (let b = a + 1; b < pictures.length; b++) {
      if (pictures[a] === pictures[b]) reasons.push(`options ${a + 1} and ${b + 1} show the same picture`);
    }
  }
  // (Two options that both showed the result would show the same picture, which is reported above.)
  if (correct.length === 0) reasons.push('no option shows the result of the sequence');

  // --- Difficulty rule: by the length of the sequence ---
  const expected = expectedDifficulty(problem);
  if (DIFFICULTIES.includes(problem.difficulty) && problem.difficulty !== expected && !isText(problem.difficultyNote)) {
    reasons.push(
      `difficulty is ${problem.difficulty} but a sequence of ${plural(sequence.length)} means ${expected} by the rule; change it or give the reason in difficultyNote`,
    );
  }
}

function checkPossible(problem: PossibleProblem, reasons: string[]): void {
  const hasReference = problem.referenceSolution !== undefined;
  checkProvenance(problem, hasReference ? ['position', 'reference'] : ['position'], reasons);
  checkHandSetDifficulty(problem, reasons);
  if (!isText(problem.explanation)) reasons.push('explanation is missing');
  if (problem.answer !== 'possible' && problem.answer !== 'impossible') {
    reasons.push(`answer must be "possible" or "impossible" (got ${quoted(problem.answer)})`);
  }

  let resolved: ResolvedPossible;
  try {
    resolved = resolvePossible(problem);
  } catch (error) {
    reasons.push(`the position cannot be read: ${(error as Error).message}`);
    return;
  }
  const { position, verdict } = resolved;
  if (!verdict.physical) {
    // The rules about what turning can reach only apply to a cube made of real pieces.
    reasons.push(`the position is not a cube put together from real pieces: ${verdict.problems.join('; ')}`);
    return;
  }
  if (stateToString(position) === stateToString(solvedState())) {
    reasons.push('the position is the solved cube, so there is nothing to decide');
  }

  // --- The stored answer must be the checker's ---
  if (verdict.reachable && problem.answer === 'impossible') {
    reasons.push('the stored answer is "impossible", but the checker says this position can be reached by turning faces');
  }
  if (!verdict.reachable && problem.answer === 'possible') {
    reasons.push(
      `the stored answer is "possible", but the checker says this position cannot be reached: ${verdict.failed.map((rule) => INVARIANT_RULE[rule]).join('; ')}`,
    );
  }

  // --- A reachable position proves itself with a solution; an unreachable one has none ---
  // (No solver is run here, or anywhere, on a position the checker calls unreachable: it might never finish.)
  if (!verdict.reachable) {
    if (hasReference) reasons.push('an impossible position cannot have a reference solution');
    return;
  }
  if (!isText(problem.referenceSolution)) {
    reasons.push('a possible position needs a reference solution that solves it');
    return;
  }
  let reference: ReturnType<typeof parseMoves>;
  try {
    reference = parseMoves(problem.referenceSolution);
  } catch (error) {
    reasons.push(`the reference solution cannot be read: ${(error as Error).message}`);
    return;
  }
  if (stateToString(applyMoves(position, reference)) !== stateToString(solvedState())) {
    reasons.push('the reference solution does not solve the position');
  }
  const repeat = sameFaceTwice(reference, reference.map(formatMove));
  if (repeat) reasons.push(`the reference solution turns the same face twice in a row (${repeat})`);
}

function checkCycle(problem: CycleProblem, reasons: string[]): void {
  checkProvenance(problem, ['sequence'], reasons);
  checkHandSetDifficulty(problem, reasons);
  for (const field of storedAnswerFields(problem)) {
    reasons.push(`a cycle problem must not store its answer; it is computed from the sequence (remove "${field}")`);
  }

  let resolved: ResolvedCycle;
  try {
    resolved = resolveCycle(problem);
  } catch (error) {
    reasons.push(`the sequence cannot be read: ${(error as Error).message}`);
    return;
  }
  const sequence = parseMoves(problem.sequence);
  if (sequence.length === 0) {
    reasons.push('the sequence has no moves');
    return;
  }
  const repeat = sameFaceTwice(sequence, sequence.map(formatMove));
  if (repeat) reasons.push(`the sequence turns the same face twice in a row (${repeat})`);
  if (resolved.order === 1) reasons.push('the sequence leaves the cube solved after one go, so there is nothing to count');
}

// --- Several cubes, several stages -------------------------------------------

/** The rule every kind measured in moves shares: Easy, Medium or Hard by the total, unless a note says why not. */
function checkDifficultyByMoves(problem: Problem, total: number, reasons: string[]): void {
  const expected = difficultyForMoves(total);
  if (DIFFICULTIES.includes(problem.difficulty) && problem.difficulty !== expected && !isText(problem.difficultyNote)) {
    reasons.push(
      `difficulty is ${problem.difficulty} but ${plural(total)} in all means ${expected} by the rule; change it or give the reason in difficultyNote`,
    );
  }
}

/** Checks a set of move lists against the constraints: each list for the faces it turns, all together for the limit. */
function checkReferencesAgainstConstraints(
  constraints: Constraints | undefined,
  lists: readonly (readonly Move[])[],
  reasons: string[],
): void {
  if (!checkConstraintShape(constraints, reasons) || !constraints) return;
  const total = lists.reduce((sum, list) => sum + list.length, 0);
  for (const list of lists) {
    // The limit is on all the moves together, so each list is checked for its faces only.
    for (const violation of constraintViolations(list, { allowedMoves: constraints.allowedMoves })) {
      reasons.push(`a reference solution ${violation}`);
    }
  }
  if (constraints.maxMoves !== undefined && constraints.maxMoves < total) {
    reasons.push(`maxMoves is ${constraints.maxMoves} but the reference solutions need ${plural(total)} in all, so no known solution fits the limit`);
  }
}

const samePuzzle = (a: { start: CubeState; goal: CubeState; mask: Mask }, b: typeof a) =>
  stateToString(a.start) === stateToString(b.start) &&
  a.mask.every((counts, i) => counts === b.mask[i] && (!counts || a.goal[i] === b.goal[i]));

function checkMulti(problem: MultiProblem, reasons: string[]): void {
  checkProvenance(problem, ['cubes', 'reference'], reasons);
  if (problem.moveMode !== 'shared' && problem.moveMode !== 'independent') {
    reasons.push(`moveMode must be "shared" or "independent" (got ${quoted(problem.moveMode)})`);
    return;
  }
  const shared = problem.moveMode === 'shared';
  const cubeCount = Array.isArray(problem.cubes) ? problem.cubes.length : 0;
  if (cubeCount < 2) {
    reasons.push(`needs at least two cubes (got ${cubeCount})`);
    return;
  }
  const solutionCount = Array.isArray(problem.referenceSolutions) ? problem.referenceSolutions.length : 0;
  if (shared && solutionCount !== 1) {
    reasons.push(`shared moves need exactly one reference solution (got ${solutionCount})`);
    return;
  }
  if (!shared && solutionCount !== cubeCount) {
    reasons.push(`independent moves need one reference solution per cube (${cubeCount} cubes, ${solutionCount} solutions)`);
    return;
  }

  let resolved: ResolvedMulti;
  try {
    resolved = resolveMulti(problem);
  } catch (error) {
    reasons.push(`cubes or reference solutions cannot be read: ${(error as Error).message}`);
    return;
  }
  const { cubes, references, constraints } = resolved;
  const wrongMask = cubes.findIndex((cube) => cube.mask.length !== STICKER_COUNT);
  if (wrongMask >= 0) {
    reasons.push(`cube ${wrongMask + 1}: mask must have ${STICKER_COUNT} entries (got ${cubes[wrongMask].mask.length})`);
    return;
  }

  cubes.forEach((cube, i) => {
    const name = `cube ${i + 1}`;
    // --- Real cubes ---
    for (const problem of reachabilityProblems(cube.start)) reasons.push(`the start of ${name} ${problem}`);
    if (cube.mask.every((counts) => counts)) {
      for (const problem of reachabilityProblems(cube.goal)) reasons.push(`the goal of ${name} ${problem}`);
    }
    // --- The face shown to the viewer must have something to show ---
    if (!FACES.includes(cube.viewFace)) {
      reasons.push(`${name}: viewFace must be one of ${FACES.join(', ')} (got ${quoted(cube.viewFace)})`);
    } else if (!STICKERS.some((sticker) => sticker.face === cube.viewFace && cube.mask[sticker.index])) {
      reasons.push(`${name}: its viewFace is ${cube.viewFace}, but none of the stickers that count are on that face`);
    }
    // --- Turned together, the same cube twice asks nothing new. (Turned one by one it does: each has to be done.) ---
    for (let other = 0; shared && other < i; other++) {
      if (samePuzzle(cubes[other], cube)) reasons.push(`cubes ${other + 1} and ${i + 1} are the same: same start, goal and mask`);
    }
  });

  // --- The reference must work: one list for every cube, or one list each ---
  const startsDone = cubes.map((cube) => matchesGoal(cube.start, cube.goal, cube.mask));
  if (shared) {
    if (startsDone.every(Boolean)) reasons.push('every cube already matches its goal at the start, so there is nothing to solve');
    cubes.forEach((cube, i) => {
      if (!matchesGoal(applyMoves(cube.start, references[0]), cube.goal, cube.mask)) {
        reasons.push(`the reference solution does not take cube ${i + 1} to its goal`);
      }
    });
  } else {
    cubes.forEach((cube, i) => {
      if (startsDone[i]) reasons.push(`cube ${i + 1} already matches its goal at the start, so there is nothing to solve on it`);
      if (!matchesGoal(applyMoves(cube.start, references[i]), cube.goal, cube.mask)) {
        reasons.push(`the reference solution for cube ${i + 1} does not take it to its goal`);
      }
    });
  }
  references.forEach((reference, i) => {
    const repeat = sameFaceTwice(reference, reference.map(formatMove));
    if (repeat) {
      reasons.push(`the reference solution${shared ? '' : ` for cube ${i + 1}`} turns the same face twice in a row (${repeat})`);
    }
  });

  // --- A cube that claims its reference is the shortest: provable only for short ones, and then checked ---
  problem.cubes.forEach((spec, i) => {
    if (spec.provenOptimal !== true) return;
    const cube = cubes[i];
    if (shared) {
      reasons.push(`cube ${i + 1}: provenOptimal is only checked for independent moves; remove it`);
    } else if (references[i].length > PROVABLE_MOVES) {
      reasons.push(
        `cube ${i + 1}: provenOptimal can only be claimed up to ${PROVABLE_MOVES} moves, where the search can check it (this has ${references[i].length})`,
      );
    } else if (matchesGoal(applyMoves(cube.start, references[i]), cube.goal, cube.mask)) {
      const shorter = findShortestSolution(cube.start, cube.goal, cube.mask, references[i].length - 1, constraints?.allowedMoves);
      if (shorter) {
        reasons.push(
          `cube ${i + 1}: the reference solution is not the shortest: ${formatMoves(shorter)} (${plural(shorter.length)}) also reaches its goal`,
        );
      }
    }
  });

  checkReferencesAgainstConstraints(constraints, references, reasons);
  checkDifficultyByMoves(problem, references.reduce((sum, reference) => sum + reference.length, 0), reasons);
}

function checkChain(problem: ChainProblem, reasons: string[]): void {
  checkProvenance(problem, ['start', 'stages', 'reference'], reasons);
  const stageCount = Array.isArray(problem.stages) ? problem.stages.length : 0;
  if (stageCount < 2) {
    reasons.push(`needs at least two stages (got ${stageCount})`);
    return;
  }
  const solutionCount = Array.isArray(problem.referenceSolutions) ? problem.referenceSolutions.length : 0;
  if (solutionCount !== stageCount) {
    reasons.push(`needs one reference solution per stage (${stageCount} stages, ${solutionCount} solutions)`);
    return;
  }
  problem.stages.forEach((stage, i) => {
    if (!isText(stage?.title)) reasons.push(`stage ${i + 1} has no title`);
  });

  let resolved: ResolvedChain;
  try {
    resolved = resolveChain(problem);
  } catch (error) {
    reasons.push(`start, stages or reference solutions cannot be read: ${(error as Error).message}`);
    return;
  }
  const { start, stages, constraints } = resolved;
  const name = (i: number) => `stage ${i + 1} (${quoted(stages[i].title)})`;
  const wrongMask = stages.findIndex((stage) => stage.mask.length !== STICKER_COUNT);
  if (wrongMask >= 0) {
    reasons.push(`${name(wrongMask)}: mask must have ${STICKER_COUNT} entries (got ${stages[wrongMask].mask.length})`);
    return;
  }

  for (const problem of reachabilityProblems(start)) reasons.push(`the start ${problem}`);
  stages.forEach((stage, i) => {
    if (stage.mask.every((counts) => counts)) {
      for (const problem of reachabilityProblems(stage.goal)) reasons.push(`the goal of ${name(i)} ${problem}`);
    }

    // --- Goals nest: a later stage never lets go of what an earlier one made ---
    if (i > 0) {
      const earlier = stages[i - 1];
      const lost = earlier.mask.filter((counted, k) => counted && (!stage.mask[k] || stage.goal[k] !== earlier.goal[k])).length;
      if (lost > 0) {
        reasons.push(
          `${name(i)} does not include the goal of stage ${i}: ${lost} ${lost === 1 ? 'sticker that counted there no longer counts or has' : 'stickers that counted there no longer count or have'} another colour`,
        );
      }
    }

    // --- Each reference does its stage's work, and there is work to do ---
    if (stage.reference.length === 0) {
      reasons.push(`the reference solution for ${name(i)} has no moves`);
    } else if (matchesGoal(stage.before, stage.goal, stage.mask)) {
      reasons.push(`${name(i)} is already met when it begins, so there is nothing to do in it`);
    }
    if (!matchesGoal(stage.after, stage.goal, stage.mask)) {
      reasons.push(`the reference solution for ${name(i)} does not reach that stage's goal`);
    }
  });

  // The score is the total, so the lists must count as their lengths add up: no face twice in a row, even across stages.
  const whole = stages.flatMap((stage) => stage.reference);
  const repeat = sameFaceTwice(whole, whole.map(formatMove));
  if (repeat) reasons.push(`the reference solutions turn the same face twice in a row (${repeat})`);

  checkReferencesAgainstConstraints(constraints, [whole], reasons);
  checkDifficultyByMoves(problem, whole.length, reasons);
}

/** Every reason this one problem is not acceptable. Empty means it passed. */
export function validateProblem(problem: Problem): string[] {
  const reasons: string[] = [];
  checkCommonFields(problem, reasons);

  const track = puzzleEntry(problem.puzzle);
  if (!KINDS.includes(problem.kind)) {
    reasons.push(`kind must be one of ${KINDS.join(', ')} (got ${quoted(problem.kind)})`);
  } else if (!IMPLEMENTED_KINDS.includes(problem.kind)) {
    reasons.push(`kind "${problem.kind}" is not implemented yet`);
  } else if (!track) {
    // Not a puzzle the site has (reported above): there are no rules to check the rest against.
  } else if (!track.kinds.includes(problem.kind)) {
    reasons.push(
      `kind "${problem.kind}" is only available on the 3x3 for now; on the ${track.name} a problem can be: ${track.kinds.join(', ')}`,
    );
  } else if (track.id !== '3x3') {
    // Every puzzle but the 3x3 goes through the shared core (validatePuzzle.ts). The 3x3 keeps its own rules, below.
    const rules = puzzleRules();
    if (rules) rules.check(problem, reasons);
    else reasons.push(RULES_NOT_LOADED);
  } else if (problem.kind === 'match') {
    checkMatch(problem, reasons);
  } else if (problem.kind === 'predict') {
    checkPredict(problem, reasons);
  } else if (problem.kind === 'possible') {
    checkPossible(problem, reasons);
  } else if (problem.kind === 'cycle') {
    checkCycle(problem, reasons);
  } else if (problem.kind === 'multi') {
    checkMulti(problem, reasons);
  } else if (problem.kind === 'chain') {
    checkChain(problem, reasons);
  }
  return reasons;
}

/**
 * What makes two problems the same puzzle, and how to say so. Null if the
 * problem cannot be read (it then fails its own checks) or its kind has no
 * such rule yet.
 *
 *  - match: the start, plus the goal on the stickers that count
 *  - predict: the start and the picture the sequence makes
 *  - possible: the position
 *  - cycle: what the sequence does to the cube (two spellings of the same thing count as one)
 *  - multi: the move mode, and every cube's start and goal on the stickers that count, in order
 *  - chain: the start, and every stage's goal on the stickers that count, in order
 */
const counted = (goal: CubeState, mask: Mask) => goal.map((color, i) => (mask[i] ? color : '.')).join('');

function puzzleKey(problem: Problem): { readonly key: string; readonly same: string } | null {
  try {
    if (problem.puzzle !== '3x3') return puzzleRules()?.key(problem) ?? null;
    switch (problem.kind) {
      case 'match': {
        const { start, goal, mask } = resolveProblem(problem);
        if (mask.length !== STICKER_COUNT) return null;
        return {
          key: `match ${stateToString(start)}>${goal.map((color, i) => (mask[i] ? color : '.')).join('')}`,
          same: 'has the same start, goal and mask as',
        };
      }
      case 'predict': {
        const { start, result } = resolvePredict(problem);
        return { key: `predict ${stateToString(start)}>${stateToString(result)}`, same: 'asks for the same picture from the same start as' };
      }
      case 'possible':
        return { key: `possible ${stateToString(resolvePossible(problem).position)}`, same: 'shows the same position as' };
      case 'cycle':
        return { key: `cycle ${stateToString(resolveCycle(problem).after)}`, same: 'has a sequence that does the same to the cube as the one in' };
      case 'multi': {
        const { cubes } = resolveMulti(problem);
        if (cubes.some((cube) => cube.mask.length !== STICKER_COUNT)) return null;
        return {
          key: `multi ${problem.moveMode} ${cubes.map((cube) => `${stateToString(cube.start)}>${counted(cube.goal, cube.mask)}`).join(' ')}`,
          same: 'has the same cubes, with the same starts and goals, as',
        };
      }
      case 'chain': {
        const { start, stages } = resolveChain(problem);
        if (stages.some((stage) => stage.mask.length !== STICKER_COUNT)) return null;
        return {
          key: `chain ${stateToString(start)}>${stages.map((stage) => counted(stage.goal, stage.mask)).join('>')}`,
          same: 'has the same start and the same stages as',
        };
      }
      default:
        return null;
    }
  } catch {
    return null;
  }
}

/** Checks that involve more than one problem: unique ids and numbers, and no duplicate puzzles. */
export function validateSet(problems: readonly Problem[]): ValidationFailure[] {
  const failures: ValidationFailure[] = [];
  const idCount = new Map<string, number>();
  const numberOwners = new Map<number, string[]>();
  for (const p of problems) {
    idCount.set(p.id, (idCount.get(p.id) ?? 0) + 1);
    numberOwners.set(p.number, [...(numberOwners.get(p.number) ?? []), p.id]);
  }

  const reportedIds = new Set<string>();
  const firstWithKey = new Map<string, Problem>();
  for (const problem of problems) {
    const fail = (reason: string) => failures.push({ problemId: problem.id, reason });

    if ((idCount.get(problem.id) ?? 0) > 1 && !reportedIds.has(problem.id)) {
      reportedIds.add(problem.id);
      fail(`id is used by ${idCount.get(problem.id)} problems; ids must be unique`);
    }
    const sharing = numberOwners.get(problem.number) ?? [];
    if (sharing.length > 1 && sharing[0] === problem.id) {
      fail(`number ${problem.number} is shared by: ${sharing.join(', ')}`);
    }

    // The same puzzle twice (see puzzleKey for what "the same" means for each kind).
    const puzzle = puzzleKey(problem);
    if (puzzle === null) continue;
    const original = firstWithKey.get(puzzle.key);
    if (original) fail(`${puzzle.same} "${original.id}" (number ${original.number})`);
    else firstWithKey.set(puzzle.key, problem);
  }
  return failures;
}

/** A title as it is compared with others: capitals and spacing do not make two titles different. */
const titleKey = (title: unknown) => String(title).trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Every title on the site must be different, whatever the puzzle: a title is
 * what the list, the search and a problem's page show, so it has to name one
 * problem. (Added in Stage 3, when a second track could have repeated the
 * first one's titles. It is a check of its own, run by `npm run validate` on
 * all the tracks together, and is not part of validateSet.)
 */
export function validateTitles(problems: readonly Problem[]): ValidationFailure[] {
  const owners = new Map<string, Problem[]>();
  for (const problem of problems) owners.set(titleKey(problem.title), [...(owners.get(titleKey(problem.title)) ?? []), problem]);
  return [...owners.values()]
    .filter((sharing) => sharing.length > 1)
    .map((sharing) => ({
      problemId: sharing[0].id,
      reason: `title ${quoted(sharing[0].title)} is shared by: ${sharing.map((problem) => problem.id).join(', ')}; every title must be different`,
    }));
}

/** Validate a whole set of problems: each one by itself, then the set as a whole. */
export function validateProblems(problems: readonly Problem[]): ValidationFailure[] {
  const single = problems.flatMap((problem) =>
    validateProblem(problem).map((reason) => ({ problemId: problem.id, reason })),
  );
  return [...single, ...validateSet(problems)];
}

/** One row of the summary table printed by `npm run validate`. */
export interface SummaryRow {
  readonly number: number;
  readonly id: string;
  /** The problem's puzzle, and the rating it carries: its track's. */
  readonly puzzle: string;
  readonly rating: string;
  readonly kind: string;
  /** The problem's level inside its track. */
  readonly difficulty: string;
  readonly tags: string;
  readonly bestKnownMoves: string;
  readonly provenOptimal: string;
  readonly constraints: string;
  /** For the kinds that have one: the answer the engine computes. Never read from the problem. */
  readonly answer: string;
}

/**
 * The answer the engine computes for a problem that is answered and not
 * played: which option, possible or impossible, or how many repeats. "-" for
 * other kinds and "?" if it cannot be worked out.
 */
export function computedAnswer(problem: Problem): string {
  try {
    if (problem.puzzle !== '3x3') return puzzleRules()?.answer(problem) ?? '?';
    switch (problem.kind) {
      case 'predict': {
        const { correct } = resolvePredict(problem);
        return correct.length === 1 ? `option ${correct[0] + 1}` : '?';
      }
      case 'possible': {
        const { verdict } = resolvePossible(problem);
        return !verdict.physical ? '?' : verdict.reachable ? 'possible' : 'impossible';
      }
      case 'cycle':
        return String(resolveCycle(problem).order);
      default:
        return '-';
    }
  } catch {
    return '?';
  }
}

/**
 * For a problem whose goal is a named pattern: how that picture is verified, in
 * a few words. Null for other problems.
 */
export function describePatternVerification(problem: Problem): string | null {
  if (problem.kind !== 'match' || !problem.pattern) return null;
  return 'check' in problem.pattern ? `check "${problem.pattern.check}"` : 'visual check only';
}

export function describeConstraints(constraints: Constraints | undefined): string {
  const parts: string[] = [];
  if (constraints?.allowedMoves) parts.push(`only ${constraints.allowedMoves.join(' ')}`);
  if (constraints?.maxMoves !== undefined) parts.push(`max ${constraints.maxMoves}`);
  return parts.length > 0 ? parts.join(', ') : '-';
}

/** The number in the "moves" column: the length of the reference solutions, all together. "-" for kinds without moves. */
function referenceMoves(problem: Problem): string {
  try {
    if (problem.puzzle !== '3x3') return puzzleRules()?.moves(problem) ?? '?';
    switch (problem.kind) {
      case 'match':
        return String(problem.bestKnownMoves);
      case 'multi':
      case 'chain':
        return String(problem.referenceSolutions.reduce((sum, moves) => sum + parseMoves(moves).length, 0));
      default:
        return '-';
    }
  } catch {
    return '?';
  }
}

export function summaryRow(problem: Problem): SummaryRow {
  const match = problem.kind === 'match' ? problem : undefined;
  const constrained = problem.kind === 'match' || problem.kind === 'multi' || problem.kind === 'chain' ? problem : undefined;
  return {
    number: problem.number,
    id: problem.id,
    puzzle: String(problem.puzzle),
    rating: ratingOf(problem) ?? '?',
    kind: problem.kind,
    difficulty: problem.difficulty,
    tags: (problem.tags ?? []).join(', '),
    bestKnownMoves: referenceMoves(problem),
    provenOptimal: match ? (match.provenOptimal ? 'yes' : 'no') : '-',
    constraints: constrained ? describeConstraints(constrained.constraints) : '-',
    answer: computedAnswer(problem),
  };
}
