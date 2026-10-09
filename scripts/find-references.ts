/**
 * Dev-only helper: prints the scrambles and reference solutions used by the
 * problems whose solutions were found by computer (4, 5 and 10), and checks a
 * few hand-entered sequences. Run with `npm run find-references`.
 *
 * Nothing here ships to the browser. The output is pasted into the problem
 * data files, and src/problems/__tests__/problems.test.ts verifies it.
 *
 *  - White Cross and First Layer are built on the bottom (D) layer. Their
 *    scrambles are seeded random scrambles relabelled through z2 (the whole cube
 *    turned upside down: U<->D, R<->L, F and B unchanged, directions unchanged),
 *    which is how they were moved from the top layer to the bottom.
 *  - White Cross: the shortest solution, from the engine's findShortestSolution.
 *  - First Layer: the shortest solution, from the iterative-deepening search in
 *    this file, which is guided by exact distance tables and so reaches deeper
 *    than the engine's search can. It is found for the top-layer version and
 *    relabelled through z2 together with the scramble.
 *  - The Full Solve: the Kociemba two-phase solver from the `cubejs` package
 *    (short, but not guaranteed shortest).
 *  - Warm-up batch (problems 11 to 16): hand-chosen scrambles, each solved by
 *    findShortestSolution, so every reference is a shortest solution.
 */
import { getSolver } from '../src/cube3x3/solverNode';
import {
  ALL_MOVES,
  STICKERS,
  applyMove,
  applyMoves,
  countMoves,
  crossMask,
  findShortestSolution,
  flipAllEdges,
  formatMoves,
  layerMask,
  matchesGoal,
  pieceKind,
  randomScramble,
  relabelMoves,
  solvedState,
  stateToString,
  Z2_RELABEL,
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

// Problem 4: White Cross (on the bottom layer)
const crossScramble = relabelMoves(randomScramble(CROSS_SCRAMBLE.length, CROSS_SCRAMBLE.seed), Z2_RELABEL);
const crossSolution = findShortestSolution(applyMoves(solved, crossScramble), solved, crossMask('D'), 6);
if (!crossSolution) throw new Error('White Cross: no solution within 6 moves');
report('4. White Cross', crossScramble, formatMoves(crossSolution));

// Problem 5: First Layer (on the bottom layer). Solved for the top layer, as it was
// first made, and then both the scramble and the solution are relabelled through z2.
const topLayerScramble = randomScramble(LAYER_SCRAMBLE.length, LAYER_SCRAMBLE.seed);
const topLayerSolution = shortestSolution(topLayerScramble, layerMask('U'), LAYER_SCRAMBLE.length);
report(
  '5. First Layer',
  relabelMoves(topLayerScramble, Z2_RELABEL),
  relabelMoves(topLayerSolution, Z2_RELABEL),
);

// Problems 11 to 16: the Warm-up batch. The scrambles are chosen by hand; the
// references are whatever the engine's search returns.
const WARM_UP: readonly (readonly [string, string])[] = [
  ['11. A Half Turn', 'F2'],
  ['12. Opposite Faces', "R L'"],
  ['13. Three Faces', 'R U F'],
  ['14. Play It Backwards', "F R' U2 L"],
  ['15. Hidden Cancellation', "R U D U' F"],
  ['16. Fewer Than It Took', "B U D U D' L"],
];
for (const [title, scramble] of WARM_UP) {
  const solution = findShortestSolution(applyMoves(solved, scramble), solved, undefined, 6);
  if (!solution) throw new Error(`${title}: no solution within 6 moves`);
  report(`${title}   (scramble has ${countMoves(scramble)} moves)`, scramble, formatMoves(solution));
}

// Problem 9: Superflip goal state and the known 20-move sequence
const superflip = flipAllEdges(solved);
const SUPERFLIP_MOVES = "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2";
console.log('\n9. Superflip');
console.log(`  goal state: ${stateToString(superflip)}`);
console.log(`  known sequence reaches it: ${matchesGoal(applyMoves(solved, SUPERFLIP_MOVES), superflip)}`);

// Problem 10: The Full Solve
const fullScramble = randomScramble(FULL_SCRAMBLE.length, FULL_SCRAMBLE.seed);
const solver = await getSolver();
report('10. The Full Solve', fullScramble, await solver.solve(applyMoves(solved, fullScramble)));
