/**
 * What was tried for the Build a tool batch (problems 6 to 8 and 34 to 43), and
 * how it went. Dev-only: `npm run tool-problems` prints it, and a test re-runs it.
 *
 * Each problem's start is built from the written effect in its problem file.
 * The sequences below were never used to build a start: they are candidates,
 * and each one either takes that start to solved or it does not.
 *
 *  - `remembered`: sequences typed from memory, in the order they were tried,
 *    with what happened. A failure may carry the standard repair that was used
 *    (a turn of the top before or after, or the mirror image).
 *  - `parts`: for the problems with no remembered sequence, the short sequences
 *    the search was asked for, and what each must do to the top layer.
 */
import type { Effect } from '../src/cube3x3';
import { applyMoves, formatMoves, isSolved, parseMoves, type CubeState, type Face } from '../src/engine';

export interface Remembered {
  readonly name: string;
  readonly sequence: string;
  readonly outcome: 'solves' | 'fails';
  /** For a failure that a standard repair fixes: the repair and the sequence it gives. */
  readonly repair?: { readonly what: string; readonly sequence: string };
}

export interface SearchedPart {
  /** What the part has to do, in words. */
  readonly what: string;
  /** The same thing for the search: the top layer must end like this, whatever happens below. */
  readonly topLayerEffect: Effect;
  /** What the search returned. */
  readonly found: string;
  /** The move count the search ruled out: nothing this short or shorter does the job. */
  readonly noneWithin: number;
}

export interface ToolCase {
  /** The problem this is for. Its written effect and its start live in the problem file. */
  readonly id: string;
  /** Where the written effect comes from: a known description of the case, or working by hand. */
  readonly effectFrom: string;
  readonly remembered: readonly Remembered[];
  readonly parts?: readonly SearchedPart[];
  /** How the reference was picked from what works. */
  readonly choice: string;
}

/** The pieces of the top layer. A part may do anything to the rest. */
export const TOP_LAYER = ['URF', 'UFL', 'ULB', 'UBR', 'UR', 'UF', 'UL', 'UB'] as const;

const SUNE = "R U R' U R U2 R'";
const ANTI_SUNE = "R U2 R' U' R U' R'";
const J_AS_REMEMBERED = "R U R' F' R U R' U' R' F R2 U' R'";
const U_FIRST = "R U' R U R U R U' R' U' R2";
const U_SECOND = "R2 U R U R' U' R' U' R' U R'";
const Z_FIRST = "R' U' R U' R U R U' R' U R U R2 U' R'";
const Z_SECOND = "R U R' U R' U' R' U R U' R' U' R2 U R";

export const TOOL_CASES: readonly ToolCase[] = [
  {
    id: 'the-sune',
    effectFrom:
      'The twists are the textbook description of the case (three corners twisted counterclockwise, one with yellow on top). Where the pieces go was worked out by hand, one move at a time.',
    remembered: [{ name: 'Sune', sequence: SUNE, outcome: 'solves' }],
    choice: 'The Sune as remembered.',
  },
  {
    id: 'corner-cycle',
    effectFrom:
      'An A-perm cycles three top corners and turns nothing: that is its definition. Which three, and which way round, was worked out by hand, one move at a time.',
    remembered: [{ name: 'A-perm, written for a cube that is not rotated', sequence: "R' F R' B2 R F' R' B2 R2", outcome: 'solves' }],
    choice: 'The A-perm as it already was in problem 7.',
  },
  {
    id: 'the-t-perm',
    effectFrom: 'The published description of the T-perm: it swaps the left and right top edges and the front-right and back-right top corners.',
    remembered: [{ name: 'T-perm', sequence: "R U R' U' R' F R2 U' R' U' R U R' F'", outcome: 'solves' }],
    choice: 'The T-perm as remembered.',
  },
  {
    id: 'the-anti-sune',
    effectFrom:
      'The twists are the textbook description of the case (three corners twisted clockwise, one with yellow on top). Where the pieces go was worked out by hand from the Sune, of which this is the reverse.',
    remembered: [{ name: 'Anti-Sune', sequence: ANTI_SUNE, outcome: 'solves' }],
    choice: 'The Anti-Sune as remembered.',
  },
  {
    id: 'the-y-perm',
    effectFrom: 'What the Y-perm is known to do: swap two diagonal corners and the two edges next to one of them.',
    remembered: [{ name: 'Y-perm', sequence: "F R U' R' U' R U R' F' R U R' U' R' F R F'", outcome: 'solves' }],
    choice: 'The Y-perm as remembered.',
  },
  {
    id: 'the-j-perm',
    effectFrom: 'What this J-perm is known to do: swap the two right-hand corners and the front and right edges.',
    remembered: [
      {
        name: 'J-perm, as first remembered',
        sequence: J_AS_REMEMBERED,
        outcome: 'fails',
        repair: { what: "U' added after", sequence: `${J_AS_REMEMBERED} U'` },
      },
      { name: "J-perm, with the final U' that published lists give it", sequence: `${J_AS_REMEMBERED} U'`, outcome: 'solves' },
      {
        name: 'The other J-perm, which is for the mirror-image case',
        sequence: "L' U' L F L' U' L U L F' L2 U L U",
        outcome: 'fails',
        repair: { what: 'the mirror image', sequence: `${J_AS_REMEMBERED} U'` },
      },
    ],
    choice: "The J-perm with its final U'. The mirror image of the other J-perm is the very same sequence.",
  },
  {
    id: 'u-perm-counterclockwise',
    effectFrom: 'A U-perm cycles three top edges and leaves the fourth, and every corner, alone. Here the edges have moved clockwise.',
    remembered: [
      { name: 'U-perm, the first of the two', sequence: U_FIRST, outcome: 'solves' },
      { name: 'U-perm, the second of the two', sequence: U_SECOND, outcome: 'fails' },
    ],
    choice: 'Whichever of the two solves this direction: the first.',
  },
  {
    id: 'u-perm-clockwise',
    effectFrom: 'A U-perm cycles three top edges and leaves the fourth, and every corner, alone. Here the edges have moved counterclockwise.',
    remembered: [
      { name: 'U-perm, the first of the two', sequence: U_FIRST, outcome: 'fails' },
      { name: 'U-perm, the second of the two', sequence: U_SECOND, outcome: 'solves' },
    ],
    choice: 'Whichever of the two solves this direction: the second.',
  },
  {
    id: 'the-h-perm',
    effectFrom: 'The definition of the H-perm: both pairs of opposite top edges swap.',
    remembered: [
      { name: 'H-perm with right and top turns only', sequence: 'R2 U2 R U2 R2 U2 R2 U2 R U2 R2', outcome: 'solves' },
      { name: 'H-perm with opposite faces turned together', sequence: "L R U2 L' R' F' B' U2 F B", outcome: 'solves' },
    ],
    choice: 'Both work; the shorter one (10 moves against 11), which also splits into two halves that can be explained.',
  },
  {
    id: 'the-z-perm',
    effectFrom: 'The definition of the Z-perm: the top edges swap in two neighbouring pairs.',
    remembered: [
      {
        name: 'Z-perm, first version',
        sequence: Z_FIRST,
        outcome: 'fails',
        repair: { what: 'U added before, U added after', sequence: `U ${Z_FIRST} U` },
      },
      {
        name: 'Z-perm, second version',
        sequence: Z_SECOND,
        outcome: 'fails',
        repair: { what: 'U2 added after', sequence: `${Z_SECOND} U2` },
      },
    ],
    choice: 'Neither works as remembered. Each works with a turn of the top added; the shorter result (16 moves against 17) is the reference.',
  },
  {
    id: 'flip-two-edges',
    effectFrom: 'The problem itself: two top edges flipped where they sit, nothing else changed.',
    remembered: [],
    parts: [
      {
        what: 'Flips the front top edge where it sits and leaves the rest of the top layer exactly as it was.',
        topLayerEffect: { edgeFlips: ['UF'] },
        found: "U L U D' B2 U2 D2 F",
        noneWithin: 7,
      },
    ],
    choice:
      'Nothing remembered. Built as a commutator: the searched part, a half turn of the top, the part undone, the half turn undone (17 moves). The cubejs solver takes 21.',
  },
  {
    id: 'twist-two-corners',
    effectFrom: 'The problem itself: two top corners twisted where they sit, in opposite directions, nothing else changed.',
    remembered: [],
    parts: [
      {
        what: 'Twists the top-front-right corner counterclockwise where it sits and leaves the rest of the top layer exactly as it was.',
        topLayerEffect: { cornerTwists: { URF: 'counterclockwise' } },
        found: "R2 B R B' D2 R",
        noneWithin: 5,
      },
    ],
    choice:
      'Nothing remembered. The commutator built from the searched part takes 14 moves; the cubejs solver takes 13, so the solver output is the reference and the commutator is what the hints teach.',
  },
  {
    id: 'corner-commutator',
    effectFrom: "Worked out by hand, one move at a time: which three corners the commutator of R U R' and D cycles, and how they end up turned.",
    remembered: [{ name: "The commutator of R U R' and D, a textbook example", sequence: "R U R' D R U' R' D'", outcome: 'solves' }],
    choice: 'Generated from the stored parts. The cubejs solver takes 15 moves for the same start.',
  },
];

// --- Standard repairs -------------------------------------------------------

const MIRROR: Record<Face, Face> = { R: 'L', L: 'R', U: 'U', D: 'D', F: 'F', B: 'B' };

/** The left-right mirror image of a sequence: R and L trade places and every turn goes the other way. */
export function mirror(moves: string): string {
  return formatMoves(parseMoves(moves).map((move) => ({ face: MIRROR[move.face], turns: (4 - move.turns) as 1 | 2 | 3 })));
}

export interface Repair {
  readonly what: string;
  readonly sequence: string;
}

const TOP_TURNS = ['', 'U', "U'", 'U2'];

/**
 * Every standard repair of a sequence that takes `start` to solved: a turn of
 * the top before and/or after it, applied to the sequence or to its mirror image.
 */
export function repairsThatWork(start: CubeState, sequence: string): Repair[] {
  const repairs: Repair[] = [];
  for (const mirrored of [false, true]) {
    const base = mirrored ? mirror(sequence) : sequence;
    for (const before of TOP_TURNS) {
      for (const after of TOP_TURNS) {
        if (!mirrored && before === '' && after === '') continue;
        const repaired = [before, base, after].filter((part) => part !== '').join(' ');
        if (!isSolved(applyMoves(start, repaired))) continue;
        const what = [
          mirrored ? 'the mirror image' : '',
          before === '' ? '' : `${before} added before`,
          after === '' ? '' : `${after} added after`,
        ].filter((part) => part !== '');
        repairs.push({ what: what.join(', '), sequence: repaired });
      }
    }
  }
  return repairs;
}
