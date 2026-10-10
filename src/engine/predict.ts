/**
 * Wrong answers for "which picture does this sequence make?" problems.
 *
 * A good wrong answer is a picture the cube would show after a believable
 * mistake: playing the sequence backwards, mirroring it, leaving a move out or
 * turning one move the wrong way. This file lists those mistakes for a
 * sequence and picks three of them whose pictures all differ.
 */
import { applyMoves, solvedState, stateToString } from './cube';
import { formatMoves, invert, mirror, parseMoves } from './notation';
import { seededRandom } from './scramble';
import type { CubeState, Move, Turns } from './types';

export interface PredictCandidate {
  /** The mistake, in words that complete "This is ...". */
  readonly what: string;
  /** The sequence with that mistake made. */
  readonly moves: string;
}

/**
 * Every mistake tried for a sequence, in the order they are tried. The first
 * three are the preferred wrong answers; the rest are there for sequences
 * where some of those give the same picture as the right answer or as each
 * other (for "R2 L2", playing it backwards and mirroring it both change
 * nothing).
 *
 *  1. the sequence played backwards
 *  2. its mirror image
 *  3. the last move left out
 *  4. one quarter turn made the other way, trying the last move first
 *  5. one earlier move left out, trying the first move first
 *  6. one turn made the wrong size (a half turn for a quarter turn, or a
 *     quarter turn either way for a half turn), trying the last move first
 */
export function predictCandidates(sequence: string): PredictCandidate[] {
  const moves = parseMoves(sequence);
  const lastToFirst = moves.map((_, i) => moves.length - 1 - i);
  const without = (i: number) => formatMoves(moves.filter((_, k) => k !== i));
  const withMove = (i: number, turns: Turns) => formatMoves(moves.map((move, k): Move => (k === i ? { ...move, turns } : move)));

  const candidates: PredictCandidate[] = [
    { what: 'the sequence played backwards', moves: invert(sequence) },
    { what: 'the mirror image of the sequence', moves: mirror(sequence) },
  ];
  if (moves.length > 0) candidates.push({ what: 'the sequence without its last move', moves: without(moves.length - 1) });
  for (const i of lastToFirst) {
    // A half turn is the same in both directions, so there is no other way to turn it.
    if (moves[i].turns !== 2) {
      candidates.push({ what: `the sequence with move ${i + 1} turned the other way`, moves: withMove(i, (4 - moves[i].turns) as Turns) });
    }
  }
  for (let i = 0; i < moves.length - 1; i++) {
    candidates.push({ what: `the sequence without move ${i + 1}`, moves: without(i) });
  }
  for (const i of lastToFirst) {
    if (moves[i].turns === 2) {
      candidates.push({ what: `the sequence with move ${i + 1} made a quarter turn`, moves: withMove(i, 1) });
      candidates.push({ what: `the sequence with move ${i + 1} made a quarter turn the other way`, moves: withMove(i, 3) });
    } else {
      candidates.push({ what: `the sequence with move ${i + 1} made a half turn`, moves: withMove(i, 2) });
    }
  }
  return candidates;
}

/**
 * The four options of a predict problem: the sequence itself and three wrong
 * answers, in a fixed order.
 *
 * The wrong answers are the first three of predictCandidates whose pictures
 * differ from the right picture and from each other. The four are then put in
 * an order that depends only on `seed`, so the right answer is not always in
 * the same place and the order never changes between visits.
 *
 * Throws if the sequence is empty or cannot give three different wrong pictures.
 */
export function predictOptions(
  sequence: string,
  seed: number,
  start: CubeState = solvedState(),
): [string, string, string, string] {
  const moves = parseMoves(sequence);
  if (moves.length === 0) throw new Error('A sequence with no moves has nothing to predict.');
  const picture = (option: string) => stateToString(applyMoves(start, option));

  const options = [formatMoves(moves)];
  const seen = new Set(options.map(picture));
  for (const candidate of predictCandidates(sequence)) {
    if (options.length === 4) break;
    if (seen.has(picture(candidate.moves))) continue;
    seen.add(picture(candidate.moves));
    options.push(candidate.moves);
  }
  if (options.length < 4) {
    throw new Error(`"${sequence}" gives only ${options.length - 1} different wrong pictures; three are needed.`);
  }

  // Fisher-Yates shuffle with the seeded generator.
  const random = seededRandom(seed);
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options as [string, string, string, string];
}

/**
 * Which options show the picture the sequence makes, as positions in
 * `options` (0 for the first). A well-formed problem has exactly one. This is
 * how the right answer is found: it is never stored.
 */
export function matchingOptions(start: CubeState, sequence: string, options: readonly string[]): number[] {
  const result = stateToString(applyMoves(start, sequence));
  return options.flatMap((option, i) => (stateToString(applyMoves(start, option)) === result ? [i] : []));
}
