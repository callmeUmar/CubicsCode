/**
 * Constraints a problem can put on the moves that solve it, and the judge that
 * applies them. Pure functions: the UI and the validator both call these.
 */
import { countMoves, formatMove } from './notation';
import type { Face, Move } from './types';

export interface Constraints {
  /**
   * The faces that may be turned. Every turn of a listed face is allowed
   * (for "R": R, R' and R2). Leave it out to allow all six faces.
   */
  readonly allowedMoves?: readonly Face[];
  /** The most moves an attempt may use, counted as countMoves counts them. */
  readonly maxMoves?: number;
}

export type Judgement =
  /** The turn is not made: its face is not one of the allowed ones. */
  | { readonly accepted: false; readonly reason: 'face-not-allowed'; readonly face: Face }
  /**
   * The turn is made. `moveCount` is the count including it, and `overLimit`
   * says whether that count has passed maxMoves.
   */
  | { readonly accepted: true; readonly moveCount: number; readonly overLimit: boolean };

export function isFaceAllowed(face: Face, constraints: Constraints | undefined): boolean {
  return constraints?.allowedMoves === undefined || constraints.allowedMoves.includes(face);
}

/**
 * Judge the next turn of an attempt, given the turns made so far.
 *
 * A turn of a face that is not allowed is rejected. Any other turn is
 * accepted, and the judge reports the new move count and whether it has passed
 * the limit. Turning the same face again does not add to the count, so it never
 * passes the limit by itself.
 */
export function judgeMove(made: readonly Move[], next: Move, constraints: Constraints | undefined): Judgement {
  if (!isFaceAllowed(next.face, constraints)) {
    return { accepted: false, reason: 'face-not-allowed', face: next.face };
  }
  const moveCount = countMoves([...made, next]);
  const overLimit = constraints?.maxMoves !== undefined && moveCount > constraints.maxMoves;
  return { accepted: true, moveCount, overLimit };
}

/**
 * Everything about a whole sequence that breaks the constraints, in words.
 * Empty means the sequence is acceptable. Used to check reference solutions.
 */
export function constraintViolations(moves: readonly Move[], constraints: Constraints | undefined): string[] {
  const violations: string[] = [];
  if (!constraints) return violations;
  const banned = [...new Set(moves.filter((m) => !isFaceAllowed(m.face, constraints)).map(formatMove))];
  if (banned.length > 0) {
    violations.push(
      `uses ${banned.join(', ')}, but only turns of ${constraints.allowedMoves!.join(', ')} are allowed`,
    );
  }
  const count = countMoves(moves);
  if (constraints.maxMoves !== undefined && count > constraints.maxMoves) {
    violations.push(`takes ${count} moves, but the limit is ${constraints.maxMoves}`);
  }
  return violations;
}
