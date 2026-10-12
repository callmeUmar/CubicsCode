/**
 * Goals that are pictures, and the order of a sequence.
 *
 * A problem's goal is a picture of the puzzle, with a mask that says which
 * sticker places count. Two things about how a state is compared with it:
 *
 *   - Pieces that look alike stand in for each other: only colours are
 *     compared.
 *   - On a puzzle with nothing fixed in space, how the puzzle is held should
 *     not matter. By default a state reaches the goal if it does so held some
 *     way round ('any'). A problem that means a particular way round, such as
 *     "with yellow on top", asks for 'asShown'.
 */
import type { PuzzleMove } from './frame';
import { poseTable, type Puzzle, type PuzzleState } from './model';

export type Held = 'any' | 'asShown';

/**
 * A test for "does this state show the goal picture on the places that count",
 * made ready in advance so that a search can ask it millions of times.
 * `mask[i]` says whether sticker place `i` counts; leave the mask out and
 * every place counts.
 */
export function pictureGoalTest(puzzle: Puzzle, goal: readonly string[], mask: readonly boolean[] | undefined, held: Held = 'any'): (state: PuzzleState) => boolean {
  const sites = puzzle.sites.length;
  if (goal.length !== sites) throw new Error(`A picture of the ${puzzle.name} has ${sites} stickers (got ${goal.length}).`);
  if (mask !== undefined && mask.length !== sites) throw new Error(`A mask for the ${puzzle.name} has ${sites} entries (got ${mask.length}).`);
  const size = puzzle.rotations.size;
  const codes = new Map<string, number>();
  const codeOf = (colour: string) => {
    if (!codes.has(colour)) codes.set(colour, codes.size);
    return codes.get(colour)!;
  };
  const ANY = 255;
  const pieceColours = puzzle.pieces.map((piece) => Uint8Array.from(piece.stickers, (sticker) => codeOf(sticker.colour)));

  // The goal as it would have to look for the puzzle held each way: turning the puzzle by a rotation carries
  // the sticker at place i to place after[i], so place i must show what the goal wants at after[i].
  const rotations = held === 'any' ? puzzle.rotations.elements.map((_, r) => r) : [0];
  const seen = new Set<string>();
  const wanted: Uint8Array[] = [];
  for (const r of rotations) {
    const after = puzzle.siteAfter[r];
    const want = Uint8Array.from({ length: sites }, (_, i) => (mask === undefined || mask[after[i]] ? codeOf(goal[after[i]]) : ANY));
    const key = want.join(',');
    if (!seen.has(key)) {
      seen.add(key);
      wanted.push(want);
    }
  }

  return (state) => {
    for (const want of wanted) {
      let all = true;
      for (let piece = 0; piece < state.length && all; piece++) {
        const colours = pieceColours[piece];
        const places = puzzle.stickerPlaces[piece];
        const start = (state[piece] % size) * colours.length;
        for (let s = 0; s < colours.length; s++) {
          const need = want[places[start + s]];
          if (need !== ANY && need !== colours[s]) {
            all = false;
            break;
          }
        }
      }
      if (all) return true;
    }
    return false;
  };
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/**
 * How many times a sequence must be done, starting anywhere, before the puzzle
 * is back in the identical state: every piece in its place and turned as it
 * was, including pieces that look alike and turns that cannot be seen.
 *
 * It is found without repeating the sequence. The sequence shuffles the poses
 * in loops; the puzzle is back when every loop has gone round a whole number
 * of times, which is the least common multiple of the loops' lengths.
 */
export function sequenceOrder(puzzle: Puzzle, moves: readonly PuzzleMove[]): number {
  let shuffle = Uint16Array.from({ length: puzzle.poseCount }, (_, pose) => pose);
  for (const move of moves) {
    const table = poseTable(puzzle, move);
    shuffle = shuffle.map((pose) => table[pose]);
  }
  const seen = new Uint8Array(puzzle.poseCount);
  let order = 1;
  for (let start = 0; start < puzzle.poseCount; start++) {
    let length = 0;
    for (let pose = start; !seen[pose]; pose = shuffle[pose]) {
      seen[pose] = 1;
      length++;
    }
    if (length > 1) {
      order = (order / gcd(order, length)) * length;
      if (!Number.isSafeInteger(order)) throw new Error('The order of this sequence is too large to count.');
    }
  }
  return order;
}
