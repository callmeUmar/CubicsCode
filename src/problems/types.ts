/**
 * The problem format (data model v2). A problem is plain data: adding one means
 * adding a file in ./data and listing it in ./index.ts.
 *
 * Every problem has the common fields below plus the fields of its `kind`.
 * All six kinds are declared here, and all of them can be validated and played.
 */
import type { Effect, EffectShapeId, PatternId } from '../cube3x3';
import type { Constraints, Face, Mask } from '../engine';
import { CUBE_IDS, type CubeId } from '../puzzles/kits';
import { puzzleEntry, type Rating } from '../puzzles/registry';

// --- Common vocabulary ------------------------------------------------------

/**
 * Which puzzle a problem is for: the id of a track in the puzzle registry
 * (src/puzzles/registry.ts). Validation rejects any other.
 */
export type Puzzle = CubeId;
/** Every puzzle a problem can be for. The problem list and the gallery take their puzzle filter from the registry itself. */
export const PUZZLES: readonly Puzzle[] = CUBE_IDS;

export const KINDS = ['match', 'predict', 'possible', 'cycle', 'multi', 'chain'] as const;
export type Kind = (typeof KINDS)[number];

/** The kinds the validator knows how to check. */
export const IMPLEMENTED_KINDS: readonly Kind[] = ['match', 'predict', 'possible', 'cycle', 'multi', 'chain'];

export const DIFFICULTIES = ['Easy', 'Medium', 'Hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** The skill a problem trains. A closed set: validation rejects anything else. */
export const SKILL_TAGS = [
  'Warm-up',
  'Visualize',
  'Patterns',
  'Decompose',
  'Build a tool',
  'Impossible or not?',
  'Cycles',
  'Work backwards',
  'Shortest path',
] as const;
export type SkillTag = (typeof SKILL_TAGS)[number];

/** Where a cube starts: a scramble applied to the solved cube, or a state written out. */
export type StartSpec =
  /** Face turns applied to a solved cube ("" = the solved cube itself). */
  | { readonly kind: 'scramble'; readonly moves: string }
  /** 54 face letters in sticker order (see engine/layout.ts). */
  | { readonly kind: 'state'; readonly stickers: string };

/** What a cube must look like to count as solved. */
export type GoalSpec =
  /** The fully solved cube. */
  | { readonly kind: 'solved' }
  /** The state reached by applying these moves to a solved cube. */
  | { readonly kind: 'moves'; readonly moves: string }
  /** A state description: 54 face letters in sticker order (see engine/layout.ts). */
  | { readonly kind: 'state'; readonly stickers: string };

export interface Hints {
  /** Tier 1: a nudge in words. */
  readonly nudge: string;
  /** Tier 2: a method, or the first part of the solution. */
  readonly firstSteps: string;
  /** Tier 3: a short explanation, shown next to the full reference solution. */
  readonly explanation: string;
}

// --- Provenance -------------------------------------------------------------

export const PROVENANCE_SOURCES = ['memory', 'solver', 'search', 'constructed', 'computed', 'legacy'] as const;

/**
 * Where a piece of problem data came from:
 *
 *  - memory       typed from memory; `verifiedBy` must say how it was checked
 *  - solver       output of the cubejs solver
 *  - search       output of findShortestSolution (so it is proven shortest)
 *  - constructed  produced by a script; `note` names the script and its seed
 *  - computed     derived by the engine when the problem is loaded or validated
 *  - legacy       an older problem whose origin is not known
 */
export type ProvenanceSource = (typeof PROVENANCE_SOURCES)[number];

export interface ProvenanceEntry {
  readonly source: ProvenanceSource;
  /** Detail on the source: the script and seed, the search call, what is still pending. */
  readonly note?: string;
  /** How it was checked. Required when the source is "memory". */
  readonly verifiedBy?: string;
}

/** One entry per item of the problem: "start", "goal", "reference", and so on. */
export type Provenance = Readonly<Record<string, ProvenanceEntry>>;

// --- The kinds --------------------------------------------------------------

interface ProblemBase {
  /** URL-safe and unique; also the key progress is saved under. */
  readonly id: string;
  /** Position in the problem list. Never reused or changed once given out. */
  readonly number: number;
  readonly title: string;
  readonly puzzle: Puzzle;
  readonly kind: Kind;
  /**
   * The problem's level inside its track: how hard it is next to the other
   * problems for the same puzzle. (The track's own rating is the puzzle's, from
   * the registry; see `ratingOf`.)
   */
  readonly difficulty: Difficulty;
  /**
   * Required when `difficulty` departs from the rule for the problem's kind
   * (see expectedDifficulty), and always for kinds that have no rule.
   */
  readonly difficultyNote?: string;
  /** One or more skill tags. */
  readonly tags: readonly SkillTag[];
  /** Short, plain language. */
  readonly description: string;
  readonly hints: Hints;
  readonly provenance: Provenance;
}

/** Turn the cube from a start until it matches a goal picture. */
export interface MatchProblem extends ProblemBase {
  readonly kind: 'match';
  readonly start: StartSpec;
  readonly goal: GoalSpec;
  /** Which goal stickers count. Omit it and every sticker counts. */
  readonly mask?: Mask;
  /**
   * Puzzles other than the 3x3 only (on the 3x3 the centres fix how the cube is
   * held). 'any', the default: the goal is reached whichever way round the
   * puzzle is held. 'asShown': only the way round in the goal picture counts.
   */
  readonly held?: 'any' | 'asShown';
  /** Moves that take the start to the goal. */
  readonly referenceSolution: string;
  /**
   * Number of moves in the reference solution. It is the shortest solution we
   * know of, not necessarily the shortest there is.
   */
  readonly bestKnownMoves: number;
  /**
   * Set to true only when an exhaustive search has shown that no shorter
   * solution exists. `npm run validate` re-checks every problem that claims it.
   */
  readonly provenOptimal?: boolean;
  /**
   * Puzzles other than the 3x3 only. 'none': the reference solution is only
   * proof that the start can be solved, and nothing to aim for. It is the
   * start's own scramble played backwards, or the long answer of a solver that
   * makes no attempt to be short. Such a problem shows no move target, and its
   * reference is never called the best known solution anywhere a user sees it.
   * Validation refuses it for a reference short enough to be compared with the
   * shortest there is.
   */
  readonly target?: 'none';
  readonly constraints?: Constraints;
  /**
   * Set when the description shows the scramble that made the start, as it does
   * for problems that are about undoing a given sequence. Validation then checks
   * that the description contains the scramble exactly as stored.
   *
   *  - "plain": nothing more is promised.
   *  - "shortcut": the description also promises that the scramble can be
   *    undone in fewer moves than it has. Validation checks that the reference
   *    solution is shorter than the scramble.
   */
  readonly scrambleShown?: 'plain' | 'shortcut';
  /**
   * For a problem whose goal is a named pattern (every problem tagged
   * "Patterns" needs this): how we know the goal picture really is that pattern.
   *
   *  - `check`: the name of a pattern check. Validation runs it on the goal.
   *  - `visualOnly`: there is no check, so the picture has to be judged by eye.
   *    The text says why, and what to look for.
   */
  readonly pattern?: PatternVerification;
  /**
   * What the description promises is already solved when the problem starts,
   * for example the first layer in a problem about the middle layer. Validation
   * checks each promise against the start, and that the description mentions it.
   */
  readonly alreadySolved?: readonly StartPromise[];
  /**
   * For a start that is built from a description of what has happened to the
   * pieces, and not from a move sequence. The reference solution then has to
   * prove itself against a start it had no part in making. Validation checks
   * that the start is exactly the state this effect builds.
   */
  readonly effect?: WrittenEffect;
  /**
   * For a reference solution that is a commutator: its parts. Validation checks
   * that the reference is exactly S A B A' B' S'.
   */
  readonly commutator?: CommutatorParts;
}

export interface WrittenEffect {
  /** What has happened to the cube at the start, in plain physical terms. */
  readonly says: string;
  /** The same thing in the form the effect builder takes (see cube3x3/effects.ts). */
  readonly effect: Effect;
  /** The kind of effect this is, if it is one of the named kinds. Validation checks the start against it. */
  readonly shape?: EffectShapeId;
}

export interface CommutatorParts {
  readonly a: string;
  readonly b: string;
  /** Moves made first and undone last, to bring the pieces to where the commutator acts. */
  readonly setup?: string;
}

export interface StartPromise {
  /** What is solved, in the words the description uses, e.g. "the first layer". */
  readonly what: string;
  /** The stickers that must already be as on a solved cube. */
  readonly mask: Mask;
}

export type PatternVerification = { readonly check: PatternId } | { readonly visualOnly: string };

/**
 * Pick the picture a sequence produces, out of four. No answer index is stored:
 * the right option is the one whose picture equals the sequence's result (see
 * matchingOptions in the engine).
 */
export interface PredictProblem extends ProblemBase {
  readonly kind: 'predict';
  readonly start: StartSpec;
  readonly sequence: string;
  /**
   * Four options in a fixed order, each a sequence applied to the start ("" is
   * the start left as it is). Usually made by predictOptions in the engine.
   */
  readonly options: readonly [string, string, string, string];
}

/** Decide whether a position can be reached by turning a real cube. */
export interface PossibleProblem extends ProblemBase {
  readonly kind: 'possible';
  /**
   * 54 face letters. The cube must be put together from real pieces, but it
   * may be one that no amount of turning can reach.
   */
  readonly position: string;
  /** The author's answer. Validation checks it against the reachability checker. */
  readonly answer: 'possible' | 'impossible';
  /** Shown after answering, right or wrong: why the position is or is not possible. */
  readonly explanation: string;
  /** Required when the answer is "possible", and not allowed otherwise: moves that solve the position. */
  readonly referenceSolution?: string;
  /**
   * Puzzles other than the 3x3 only, and only when the answer is "impossible":
   * the rule of the puzzle that the position breaks, in the checker's own words
   * (brokenRuleName in resolvePuzzle.ts). Validation works the rule out from
   * the position and refuses a problem whose words are not the checker's, so
   * this says what the problem is about and cannot be wrong about it.
   */
  readonly breaks?: string;
}

/**
 * Say how many times a sequence must be done, starting from a solved cube,
 * before the cube is solved again. The answer is computed by the engine every
 * time it is needed and is never stored.
 */
export interface CycleProblem extends ProblemBase {
  readonly kind: 'cycle';
  readonly sequence: string;
}

export interface MultiCube {
  readonly start: StartSpec;
  readonly goal: GoalSpec;
  /** Which goal stickers count for this cube. Omit it and every sticker counts. */
  readonly mask?: Mask;
  /**
   * Which face of this cube points at the viewer. Defaults to F. It says how
   * the cube is shown, not how its moves are written: moves always name the
   * cube's own faces, the letters on its centres. At least one sticker that
   * counts must be on this face. (No problem uses another face than F yet, and
   * the pages draw every cube from the front; the field is here for larger mosaics.)
   */
  readonly viewFace?: Face;
  /**
   * With independent moves: set to true only when an exhaustive search has
   * shown that no shorter sequence takes this cube to its goal. Validation
   * re-checks every cube that claims it.
   */
  readonly provenOptimal?: boolean;
}

/**
 * Several cubes at once.
 *
 *  - "shared": one move list turns every cube. Solved when every cube matches
 *    its own goal at the same moment.
 *  - "independent": each cube has its own move list. The user picks a cube and
 *    turns it; the others stay as they are. Solved when every cube matches its goal.
 */
export interface MultiProblem extends ProblemBase {
  readonly kind: 'multi';
  /** Two or more. */
  readonly cubes: readonly MultiCube[];
  readonly moveMode: 'shared' | 'independent';
  /** One sequence when shared; one per cube, in the order of `cubes`, when independent. */
  readonly referenceSolutions: readonly string[];
  /** allowedMoves applies to every move list; maxMoves to all the moves together. */
  readonly constraints?: Constraints;
}

export interface ChainStage {
  /** What this stage makes, in a few words: "The white cross". */
  readonly title: string;
  readonly goal: GoalSpec;
  /** Which goal stickers count. It must include everything the stage before counted, with the same colours. */
  readonly mask?: Mask;
}

/**
 * One cube taken through several goals in order. A stage is done the first
 * time its goal is met; the next stage then starts from wherever the cube is.
 * The score is the total number of moves.
 */
export interface ChainProblem extends ProblemBase {
  readonly kind: 'chain';
  readonly start: StartSpec;
  /** Two or more. */
  readonly stages: readonly ChainStage[];
  /** One sequence per stage, each continuing from where the one before ends. */
  readonly referenceSolutions: readonly string[];
  readonly constraints?: Constraints;
}

export type Problem = MatchProblem | PredictProblem | PossibleProblem | CycleProblem | MultiProblem | ChainProblem;

export function isMatchProblem(problem: Problem): problem is MatchProblem {
  return problem.kind === 'match';
}

/** The kinds that are answered with a choice or a number, not by turning a cube. */
export type AnswerProblem = PredictProblem | PossibleProblem | CycleProblem;

export function isAnswerProblem(problem: Problem): problem is AnswerProblem {
  return problem.kind === 'predict' || problem.kind === 'possible' || problem.kind === 'cycle';
}

// --- Ratings ----------------------------------------------------------------

/**
 * The rating a problem carries: its track's. Rating = track rating, for every
 * problem, with no exceptions and nothing stored per problem. Null for a puzzle
 * that is not in the registry (validation rejects such a problem).
 */
export function ratingOf(problem: { readonly puzzle: unknown }): Rating | null {
  return puzzleEntry(problem.puzzle)?.rating ?? null;
}

// --- Difficulty rules -------------------------------------------------------

/** Easy up to `easyMax`, Medium up to `mediumMax`, Hard beyond. */
function byThresholds(measure: number, easyMax: number, mediumMax: number): Difficulty {
  return measure <= easyMax ? 'Easy' : measure <= mediumMax ? 'Medium' : 'Hard';
}

/** The rule for anything measured in moves to solve: Easy up to 8, Medium 9 to 14, Hard 15 or more. */
export function difficultyForMoves(moves: number): Difficulty {
  return byThresholds(moves, 8, 14);
}

const turnsIn = (sequence: string) => sequence.split(/\s+/).filter((token) => token.length > 0).length;
const sum = (numbers: readonly number[]) => numbers.reduce((total, n) => total + n, 0);

/**
 * The difficulty the rules give a problem, or null for kinds that have no rule
 * (their difficulty is set by hand and needs a difficultyNote).
 *
 * | kind            | measured by                                              | rule                               |
 * | match           | bestKnownMoves                                           | Easy <= 8, Medium 9-14, Hard >= 15 |
 * | multi           | reference length (shared) / sum over cubes (independent) | same                               |
 * | chain           | sum of the stage references                              | same                               |
 * | predict         | length of the sequence                                   | Easy <= 3, Medium 4-6, Hard >= 7   |
 * | possible, cycle | nothing                                                  | set by hand                        |
 */
export function expectedDifficulty(problem: Problem): Difficulty | null {
  switch (problem.kind) {
    case 'match':
      return difficultyForMoves(problem.bestKnownMoves);
    case 'multi':
      return difficultyForMoves(
        problem.moveMode === 'shared'
          ? turnsIn(problem.referenceSolutions[0] ?? '')
          : sum(problem.referenceSolutions.map(turnsIn)),
      );
    case 'chain':
      return difficultyForMoves(sum(problem.referenceSolutions.map(turnsIn)));
    case 'predict':
      return byThresholds(turnsIn(problem.sequence), 3, 6);
    case 'possible':
    case 'cycle':
      return null;
  }
}
