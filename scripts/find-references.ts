/**
 * Dev-only helper: prints the scrambles and reference solutions used by the
 * problems whose solutions were found by computer (4, 5 and 10), and checks a
 * few hand-entered sequences. Run with `npm run find-references`.
 *
 * Nothing here ships to the browser. The output is pasted into the problem
 * data files, and src/problems/__tests__/problems.test.ts verifies it.
 *
 *  - White Cross / First Layer: shortest solution for the masked goal, found
 *    with an iterative-deepening search guided by exact distance tables.
 *  - The Full Solve: the Kociemba two-phase solver from the `cubejs` package
 *    (short, but not guaranteed shortest).
 */
import Cube from 'cubejs';
import {
  ALL_MOVES,
  STICKERS,
  applyMove,
  applyMoves,
  countMoves,
  crossMask,
  flipAllEdges,
  formatMoves,
  layerMask,
  matchesGoal,
  pieceKind,
  randomScramble,
  solvedState,
  stateToString,
  type CubeState,
  type Mask,
  type Move,
} from '../src/engine';

/** Seeds and lengths of the fixed scrambles. Change these to pick different problems. */
const CROSS_SCRAMBLE = { length: 8, seed: Number(process.argv[2] ?? 3) };
const LAYER_SCRAMBLE = { length: 10, seed: Number(process.argv[3] ?? 5) };
const FULL_SCRAMBLE = { length: 20, seed: Number(process.argv[4] ?? 2026) };

const solved = solvedState();

/** Keep only the stickers of the tracked pieces; everything else becomes "x". */
function track(mask: Mask): CubeState {
  return solved.map((c, i) => (mask[i] ? c : 'x')) as unknown as CubeState;
}

const EDGE_SPOTS = STICKERS.filter((s) => pieceKind(s.cubie) === 'edge').map((s) => s.index);
const CORNER_SPOTS = STICKERS.filter((s) => pieceKind(s.cubie) === 'corner').map((s) => s.index);
const keyOf = (state: CubeState, spots: readonly number[]) => spots.map((i) => state[i]).join('');

/** Exact distance to `goal` for every arrangement of the tracked pieces at `spots`. */
function distanceTable(goal: CubeState, spots: readonly number[]): Map<string, number> {
  const table = new Map<string, number>([[keyOf(goal, spots), 0]]);
  let frontier = [goal];
  for (let depth = 1; frontier.length > 0; depth++) {
    const next: CubeState[] = [];
    for (const state of frontier) {
      for (const move of ALL_MOVES) {
        const moved = applyMove(state, move);
        const key = keyOf(moved, spots);
        if (!table.has(key)) {
          table.set(key, depth);
          next.push(moved);
        }
      }
    }
    frontier = next;
  }
  return table;
}

const AXIS: Record<string, number> = { U: 0, D: 0, L: 1, R: 1, F: 2, B: 2 };

/** Shortest move sequence taking `start` to the solved cube on the masked stickers. */
function shortestSolution(scramble: string, mask: Mask, maxDepth: number): string {
  const goal = track(mask);
  const start = applyMoves(goal, scramble);
  // Edges and corners of the tracked pieces each give a lower bound on the distance.
  const hasCorners = CORNER_SPOTS.some((i) => mask[i]);
  const edgeTable = distanceTable(track(mask.map((m, i) => m && !CORNER_SPOTS.includes(i))), EDGE_SPOTS);
  const cornerTable = hasCorners
    ? distanceTable(track(mask.map((m, i) => m && !EDGE_SPOTS.includes(i))), CORNER_SPOTS)
    : undefined;
  const bound = (state: CubeState) =>
    Math.max(edgeTable.get(keyOf(state, EDGE_SPOTS))!, cornerTable?.get(keyOf(state, CORNER_SPOTS)) ?? 0);

  const path: Move[] = [];
  const search = (state: CubeState, remaining: number): boolean => {
    if (bound(state) > remaining) return false;
    if (remaining === 0) return matchesGoal(state, goal);
    const last = path[path.length - 1];
    for (const move of ALL_MOVES) {
      // Skip sequences that repeat a face, and fix the order of opposite faces.
      if (last && (move.face === last.face || (AXIS[move.face] === AXIS[last.face] && move.face < last.face))) continue;
      path.push(move);
      if (search(applyMove(state, move), remaining - 1)) return true;
      path.pop();
    }
    return false;
  };

  for (let depth = 0; depth <= maxDepth; depth++) {
    if (search(start, depth)) return formatMoves(path);
  }
  throw new Error(`No solution within ${maxDepth} moves`);
}

function report(title: string, scramble: string, solution: string) {
  console.log(`\n${title}`);
  console.log(`  start:    ${scramble}`);
  console.log(`  solution: ${solution}   (${countMoves(solution)} moves)`);
}

// Problem 4: White Cross
const crossScramble = randomScramble(CROSS_SCRAMBLE.length, CROSS_SCRAMBLE.seed);
report('4. White Cross', crossScramble, shortestSolution(crossScramble, crossMask('U'), CROSS_SCRAMBLE.length));

// Problem 5: First Layer
const layerScramble = randomScramble(LAYER_SCRAMBLE.length, LAYER_SCRAMBLE.seed);
report('5. First Layer', layerScramble, shortestSolution(layerScramble, layerMask('U'), LAYER_SCRAMBLE.length));

// Problem 9: Superflip goal state and the known 20-move sequence
const superflip = flipAllEdges(solved);
const SUPERFLIP_MOVES = "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2";
console.log('\n9. Superflip');
console.log(`  goal state: ${stateToString(superflip)}`);
console.log(`  known sequence reaches it: ${matchesGoal(applyMoves(solved, SUPERFLIP_MOVES), superflip)}`);

// Problem 10: The Full Solve
Cube.initSolver();
const fullScramble = randomScramble(FULL_SCRAMBLE.length, FULL_SCRAMBLE.seed);
const cube = new Cube();
cube.move(fullScramble);
report('10. The Full Solve', fullScramble, cube.solve().trim().replace(/\s+/g, ' '));
