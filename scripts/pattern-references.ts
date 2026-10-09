/**
 * Dev-only helper for the Patterns batch. Run with `npm run pattern-references`.
 *
 * For each pattern it takes the remembered sequence (a candidate, not a fact),
 * applies it to a solved cube, runs the pattern's check on the result, and
 * prints the picture. It then asks the cubejs solver for another way to reach
 * the same state and reports which of the two is shorter: that one becomes the
 * reference solution.
 *
 * Nothing here ships to the browser. The output is pasted into the problem
 * data files, and `npm run validate` re-runs every check.
 */
import Cube from 'cubejs';
import { PATTERN_CHECKS, type PatternId } from '../src/cube3x3';
import {
  FACES,
  applyMoves,
  countMoves,
  invert,
  simplify,
  solvedState,
  stateToString,
  stickerIndex,
  type CubeState,
  type Face,
} from '../src/engine';

interface Candidate {
  readonly title: string;
  /** The check the result must pass, or null for patterns that can only be judged by eye. */
  readonly check: PatternId | null;
  /** The remembered sequence, then any other remembered versions to try if it fails. */
  readonly sequences: readonly string[];
}

const CANDIDATES: readonly Candidate[] = [
  { title: 'Checkerboard (existing)', check: 'checkerboard', sequences: ['R2 L2 U2 D2 F2 B2'] },
  {
    title: 'Superflip (existing)',
    check: 'superflip',
    sequences: ["U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2"],
  },
  { title: 'Six Spots', check: 'six-spots', sequences: ["U D' R L' F B' U D'"] },
  { title: 'Four Spots', check: 'four-spots', sequences: ["F2 B2 U D' R2 L2 U D'"] },
  {
    title: 'Cross on Every Face',
    check: 'cross-on-every-face',
    sequences: ["U F B' L2 U2 L2 F' B U2 L2 U", "R2 L' D F2 R' D' R' L U' D R D B2 R' U D2"],
  },
  { title: 'Cube in a Cube', check: 'cube-in-a-cube', sequences: ["F L F U' R U F2 L2 U' L' B D' B' L2 U"] },
  {
    title: 'Cube in a Cube in a Cube',
    check: 'cube-in-a-cube-in-a-cube',
    sequences: ["U' L' U' F' R2 B' R F U B2 U B' L U' F U R F'"],
  },
  { title: 'Vertical Stripes', check: 'vertical-stripes', sequences: ["F U F R L2 B D' R D2 L D' B R2 L F U F"] },
  { title: 'Tetris', check: null, sequences: ["L R F B U' D' L' R'"] },
  { title: 'Twister', check: null, sequences: ["F R' U L F' L' F U' R U L' U' L F'"] },
  { title: 'Anaconda', check: null, sequences: ["L U B' U' R L' B R' F B' D R D' F'"] },
  { title: 'Python', check: null, sequences: ["F2 R' B' U R' L F' L F' B D' R B L2"] },
];

const solved = solvedState();

/** The unfolded cube as text, one letter per sticker (the letter of the face whose colour it is). */
function net(state: CubeState): string {
  const row = (face: Face, r: number) => [0, 1, 2].map((c) => state[stickerIndex(face, r, c)]).join('');
  const lines: string[] = [];
  for (let r = 0; r < 3; r++) lines.push(`      ${row('U', r)}`);
  for (let r = 0; r < 3; r++) lines.push(`  ${(['L', 'F', 'R', 'B'] as const).map((f) => row(f, r)).join(' ')}`);
  for (let r = 0; r < 3; r++) lines.push(`      ${row('D', r)}`);
  return lines.join('\n');
}

/** How many faces show something other than their own colour everywhere. */
const changedFaces = (state: CubeState) =>
  FACES.filter((face) => state.some((color, i) => Math.floor(i / 9) === FACES.indexOf(face) && color !== face)).length;

Cube.initSolver();

for (const { title, check, sequences } of CANDIDATES) {
  console.log(`\n=== ${title} ===`);
  sequences.forEach((sequence, attempt) => {
    const goal = applyMoves(solved, sequence);
    const label = attempt === 0 ? 'remembered' : `other version ${attempt}`;
    console.log(`${label}: ${sequence}   (${countMoves(sequence)} moves)`);
    if (check) {
      console.log(`  check "${check}": ${PATTERN_CHECKS[check].test(goal) ? 'PASS' : 'FAIL'}`);
      console.log(`    (${PATTERN_CHECKS[check].says})`);
    } else {
      console.log('  check: none, visual check only');
    }
    console.log(`  faces changed: ${changedFaces(goal)} of 6`);
    console.log(net(goal));

    // Another way to the same state: undo the solver's solution of it.
    const solverWay = simplify(invert(Cube.fromString(stateToString(goal)).solve().trim().replace(/\s+/g, ' ')));
    const reaches = stateToString(applyMoves(solved, solverWay)) === stateToString(goal);
    console.log(`  solver's way: ${solverWay}   (${countMoves(solverWay)} moves, reaches the same state: ${reaches})`);
    const useSolver = reaches && countMoves(solverWay) < countMoves(sequence);
    console.log(`  reference: ${useSolver ? "the solver's way (shorter)" : 'the remembered sequence'}`);
  });
}
