/**
 * brokenInvariants: the rules an unreachable picture breaks (Stage 3, Step
 * 1.8b). An "impossible" problem names the rule its position breaks, and that
 * name is computed here, never typed in.
 */
import { describe, expect, it } from 'vitest';
import { applyMoves, brokenInvariants, buildToolkit, cubeNotation, cubePuzzle, isPictureReachable, picture, solvedState, stateFromPicture, type GroupToolkit } from '..';
import { cubeStickerIndex, type CubeFace } from '../shapes/cube';
import { checkReachable } from '../../cube3x3';
import { PROBLEMS, resolvePossible, type PossibleProblem } from '../../problems';

type Change = [face: CubeFace, row: number, col: number, colour: string];

const toolkits = new Map<number, GroupToolkit>();
const toolkit = (size: number) => {
  if (!toolkits.has(size)) toolkits.set(size, buildToolkit(cubePuzzle(size)));
  return toolkits.get(size)!;
};
/** The picture of a cube after some moves, with some stickers then given other colours. */
function pictureWith(size: number, changes: readonly Change[], moves = ''): string[] {
  const puzzle = cubePuzzle(size);
  const colours = picture(puzzle, applyMoves(puzzle, solvedState(puzzle), cubeNotation(size).parse(moves)));
  for (const [face, row, col, colour] of changes) colours[cubeStickerIndex(size, face, row, col)] = colour;
  return colours;
}
/** One corner (top, right, front) turned where it sits. */
const twistedCorner = (size: number): Change[] => [
  ['U', size - 1, size - 1, 'F'],
  ['R', 0, 0, 'U'],
  ['F', 0, size - 1, 'R'],
];
/** Pieces of the top-front edge shown the other way round: the ones in these columns. */
const flipped = (size: number, columns: readonly number[]): Change[] => columns.flatMap((col): Change[] => [['U', size - 1, col, 'F'], ['F', 0, col, 'U']]);
/** The centre blocks of two faces exchanged, the very middle too on an odd cube. */
const centresExchanged = (size: number, a: CubeFace, b: CubeFace): Change[] => {
  const changes: Change[] = [];
  for (let row = 1; row < size - 1; row++) for (let col = 1; col < size - 1; col++) changes.push([a, row, col, b], [b, row, col, a]);
  return changes;
};
const broken = (size: number, changes: readonly Change[], moves = '') => brokenInvariants(toolkit(size), pictureWith(size, changes, moves));

describe('brokenInvariants: nothing broken', () => {
  it.each([2, 3, 4, 5, 6, 7])('a solved %ix%i, and one that has been turned, break nothing', (size) => {
    expect(broken(size, [])).toEqual([]);
    expect(broken(size, [], "R U' F2 D")).toEqual([]);
    if (size > 3) expect(broken(size, [], "Rw 2U' 3Fw")).toEqual([]);
  });

  it('a picture that is not the puzzle put together from its pieces has no answer', () => {
    expect(broken(4, [['U', 0, 0, 'D']])).toBeNull();
    expect(brokenInvariants(toolkit(3), ['U'])).toBeNull();
  });

  it('what looks impossible on a 3x3 can be possible on a bigger cube', () => {
    // An edge pair of a 4x4 shown the wrong way round is two pieces that have changed places.
    expect(broken(4, flipped(4, [1, 2]))).toEqual([]);
    // The two ends of an edge of a 5x5, and the centre blocks of an even cube: likewise.
    expect(broken(5, flipped(5, [1, 3]))).toEqual([]);
    expect(broken(6, centresExchanged(6, 'U', 'D'))).toEqual([]);
  });
});

describe('brokenInvariants: the rule that is broken', () => {
  it.each([2, 3, 4, 5, 6, 7])('one corner of a %ix%i turned where it sits: the total twist of the eight corners', (size) => {
    // Turned one way the total is 2 thirds of a turn where turning only gives 0.
    expect(broken(size, twistedCorner(size))).toEqual([{ kind: 'twist', moveOrbit: 0, modulus: 3, pieces: 8, stickers: 3, value: 2, wanted: 0 }]);
  });

  it.each([3, 5, 7])('the middle piece of an edge of a %ix%i flipped: the total flip of the twelve middle edge pieces', (size) => {
    const [rule, ...more] = broken(size, flipped(size, [(size - 1) / 2]))!;
    expect(more).toEqual([]);
    expect(rule).toMatchObject({ kind: 'twist', modulus: 2, pieces: 12, stickers: 2, value: 1, wanted: 0 });
  });

  it('a whole edge of a 5x5 flipped breaks the same rule: its ends may swap, its middle may not flip', () => {
    expect(broken(5, flipped(5, [1, 2, 3]))).toEqual(broken(5, flipped(5, [2])));
  });

  it.each([5, 7])('the centre blocks of two faces of a %ix%i exchanged, the very middle too: the pieces that are held still', (size) => {
    // The six face centres never move against each other. Exchanging two of them is no way of holding the cube.
    expect(broken(size, centresExchanged(size, 'U', 'D'))).toEqual([{ kind: 'frame', pieces: 6, stickers: 1 }]);
    expect(broken(size, centresExchanged(size, 'U', 'F'))).toEqual([{ kind: 'frame', pieces: 6, stickers: 1 }]);
  });

  it('two edges of a 3x3 exchanged: the corners and the edges are tied together, and both are named', () => {
    // The corners and the edges are shuffled by an odd number of exchanges together, or not at all.
    const rules = broken(3, [['F', 0, 1, 'R'], ['R', 0, 1, 'F']])!;
    expect(rules.map((rule) => [rule.kind, rule.pieces, rule.stickers])).toEqual([['sign', 8, 3], ['sign', 12, 2]]);
  });

  it('two rules broken at once are both found', () => {
    const rules = broken(3, [...twistedCorner(3), ...flipped(3, [1])])!;
    expect(rules.map((rule) => [rule.kind, rule.kind === 'frame' ? 0 : rule.modulus, rule.pieces])).toEqual([['twist', 3, 8], ['twist', 2, 12]]);
  });

  it('only what is broken is named, not everything that differs from the solved cube', () => {
    // A corner twisted and an edge flipped, and then one quarter turn: the turn shuffles corners and edges
    // by an odd number of exchanges each, which is allowed, so only the twist and the flip are named.
    const puzzle = cubePuzzle(3);
    const kit = toolkit(3);
    const start = stateFromPicture(kit, pictureWith(3, [...twistedCorner(3), ...flipped(3, [1])]))!;
    const later = picture(puzzle, applyMoves(puzzle, start, cubeNotation(3).parse('R')));
    const rules = brokenInvariants(kit, later)!;
    expect(rules.map((rule) => [rule.kind, rule.kind === 'frame' ? 0 : rule.modulus, rule.pieces])).toEqual([['twist', 3, 8], ['twist', 2, 12]]);
  });

  it('the rule stays broken however the cube has been turned since', () => {
    // A cube with one flipped middle edge, then turned: the picture is different, the broken rule the same.
    const puzzle = cubePuzzle(5);
    const kit = toolkit(5);
    const start = stateFromPicture(kit, pictureWith(5, flipped(5, [2])))!;
    const later = picture(puzzle, applyMoves(puzzle, start, cubeNotation(5).parse("Rw U 2F' D2 3Lw x")));
    expect(later).not.toEqual(pictureWith(5, flipped(5, [2])));
    expect(brokenInvariants(kit, later)).toEqual(broken(5, flipped(5, [2])));
  });
});

describe('brokenInvariants agrees with the other checks', () => {
  it.each([2, 3, 4, 5, 6, 7])('on the %ix%i: something is broken exactly when the picture cannot be reached', (size) => {
    const pictures = [
      pictureWith(size, []),
      pictureWith(size, twistedCorner(size)),
      pictureWith(size, twistedCorner(size), "R U' F"),
      ...(size > 2 ? [pictureWith(size, flipped(size, [1])), pictureWith(size, centresExchanged(size, 'U', 'D'))] : []),
      ...(size > 3 ? [pictureWith(size, flipped(size, [1, size - 2])), pictureWith(size, flipped(size, Array.from({ length: size - 2 }, (_, i) => i + 1)))] : []),
    ];
    for (const colours of pictures) {
      const rules = brokenInvariants(toolkit(size), colours);
      if (rules === null) continue; // not the puzzle put together: neither check has anything to say
      expect(rules.length === 0).toBe(isPictureReachable(toolkit(size), colours));
    }
  });

  it('on the 3x3 problems of the "possible" kind, it names what the 3x3 track\'s own checker names', () => {
    const possibles = PROBLEMS.filter((problem): problem is PossibleProblem => problem.kind === 'possible');
    expect(possibles.length).toBeGreaterThan(0);
    for (const problem of possibles) {
      const { position, verdict } = resolvePossible(problem);
      const rules = brokenInvariants(toolkit(3), [...position])!;
      expect(rules.length === 0, problem.id).toBe(verdict.reachable);
      const ours = new Set(rules.map((rule) => `${rule.kind} of ${rule.stickers}-sticker pieces`));
      const theirs = checkReachable(position);
      // The 3x3 checker's three rules, in the same words.
      const expected = new Set<string>();
      if (theirs.physical) {
        if (theirs.failed.includes('corner-twist')) expected.add('twist of 3-sticker pieces');
        if (theirs.failed.includes('edge-flip')) expected.add('twist of 2-sticker pieces');
        if (theirs.failed.includes('permutation-parity')) {
          expected.add('sign of 3-sticker pieces');
          expected.add('sign of 2-sticker pieces');
        }
      }
      expect(ours, problem.id).toEqual(expected);
    }
  });
});
