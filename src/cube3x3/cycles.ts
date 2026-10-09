/**
 * How the pieces move when a state is read as an action and done over and
 * over: which pieces trade places in a loop, and whether they come back
 * turned. From that follows how many repeats bring the whole cube back, which
 * is the answer to a "how many repeats?" problem, worked out without doing a
 * single repeat. The engine's orderByRepeating counts the repeats directly;
 * tests require the two to agree.
 *
 * Why it works. A loop of n pieces is back in place after n repeats. Each
 * piece picks up a turn at every place it passes, and all the pieces of a loop
 * pass the same places, so after one trip round they have all been turned by
 * the same total. If that total is no turn at all, the loop is done after n
 * repeats. Otherwise a corner needs three trips (it has three ways to sit) and
 * an edge two. The whole cube is back at the first moment every loop is done:
 * the least common multiple of those numbers.
 */
import type { CubeState } from '../engine';
import { CORNER_NAMES, EDGE_NAMES, toCubies } from './cubies';

export interface PieceCycle {
  readonly kind: 'corner' | 'edge';
  /** The places the pieces pass through, in the order one piece visits them. A single place means a piece turned where it sits. */
  readonly places: readonly string[];
  /** True if a piece is back in its place turned (a corner twisted, an edge flipped) after one trip round. */
  readonly turned: boolean;
  /** How many repeats bring every piece of this cycle home, the right way round. */
  readonly order: number;
}

/** How many ways a piece of each kind can sit in one place. */
const WAYS_TO_SIT = { corner: 3, edge: 2 } as const;

function cyclesOf(
  kind: 'corner' | 'edge',
  names: readonly string[],
  pieces: readonly { readonly piece: number; readonly turn: number }[],
): PieceCycle[] {
  // pieces[i].piece is the place the piece now at i came from, so that place's piece goes to i next.
  const next: number[] = [];
  pieces.forEach(({ piece }, position) => {
    next[piece] = position;
  });
  const seen = pieces.map(() => false);
  const cycles: PieceCycle[] = [];
  for (let first = 0; first < pieces.length; first++) {
    if (seen[first]) continue;
    const positions: number[] = [];
    for (let i = first; !seen[i]; i = next[i]) {
      seen[i] = true;
      positions.push(i);
    }
    // One trip round picks up the turn of every place on the way.
    const turned = positions.reduce((sum, i) => sum + pieces[i].turn, 0) % WAYS_TO_SIT[kind] !== 0;
    if (positions.length === 1 && !turned) continue; // a piece that is simply at rest
    cycles.push({
      kind,
      places: positions.map((i) => names[i]),
      turned,
      order: positions.length * (turned ? WAYS_TO_SIT[kind] : 1),
    });
  }
  return cycles;
}

/**
 * Every group of pieces that a state moves or turns, corners first. Pieces
 * that stay exactly as they are do not appear. The state must be a physical
 * cube; it need not be one that turning faces can reach.
 */
export function cycleStructure(state: CubeState): PieceCycle[] {
  const { corners, edges } = toCubies(state);
  return [
    ...cyclesOf('corner', CORNER_NAMES, corners.map(({ piece, twist }) => ({ piece, turn: twist }))),
    ...cyclesOf('edge', EDGE_NAMES, edges.map(({ piece, flip }) => ({ piece, turn: flip }))),
  ];
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** The least common multiple of some whole numbers; 1 for none. */
export function leastCommonMultiple(numbers: readonly number[]): number {
  return numbers.reduce((lcm, n) => (lcm / gcd(lcm, n)) * n, 1);
}

/** How many repeats bring the whole cube back: the least common multiple over the cycles. */
export function orderFromCycles(cycles: readonly PieceCycle[]): number {
  return leastCommonMultiple(cycles.map((cycle) => cycle.order));
}

/** orderFromCycles for a state. A state that changes nothing has order 1. */
export function orderOfState(state: CubeState): number {
  return orderFromCycles(cycleStructure(state));
}

const list = (items: readonly (string | number)[]) =>
  items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/** One sentence about `count` cycles that all have the same kind, size and turning. */
function describeGroup(cycle: PieceCycle, count: number): string {
  const size = cycle.places.length;
  const ways = WAYS_TO_SIT[cycle.kind];
  const turn = cycle.kind === 'corner' ? 'twisted' : 'flipped';
  const many = count > 1;

  if (size === 1) {
    const who = many ? `${count} ${cycle.kind}s stay where they are but are each` : `1 ${cycle.kind} stays where it is but is`;
    const how = cycle.kind === 'corner' ? 'given a third of a turn' : 'flipped over';
    return `${who} ${how} every time, so ${many ? 'they come' : 'it comes'} right after ${ways} repeats.`;
  }
  const who =
    size === 2
      ? many
        ? `${count} separate pairs of ${cycle.kind}s swap places`
        : `2 ${cycle.kind}s swap places`
      : many
        ? `${count} separate loops of ${size} ${cycle.kind}s each move round`
        : `${size} ${cycle.kind}s move round in a loop`;
  if (!cycle.turned) return `${who}: ${size} repeats bring them back.`;
  return `${who}. After ${size} repeats each is back in its place but ${turn}, so they need ${ways} times as many: ${cycle.order} repeats.`;
}

/**
 * The cycle structure in plain sentences, ending with how the answer follows
 * from it. Written for someone who has never held a cube.
 */
export function describeCycles(cycles: readonly PieceCycle[]): string[] {
  if (cycles.length === 0) return ['No piece moves or turns, so the cube is solved after every repeat.'];
  const key = (c: PieceCycle) => `${c.kind} ${c.places.length} ${c.turned}`;
  const groups = new Map<string, { cycle: PieceCycle; count: number }>();
  for (const cycle of cycles) {
    const group = groups.get(key(cycle));
    if (group) group.count++;
    else groups.set(key(cycle), { cycle, count: 1 });
  }
  // Corners before edges, bigger loops first.
  const ordered = [...groups.values()].sort(
    (a, b) =>
      (a.cycle.kind === b.cycle.kind ? 0 : a.cycle.kind === 'corner' ? -1 : 1) ||
      b.cycle.places.length - a.cycle.places.length ||
      Number(a.cycle.turned) - Number(b.cycle.turned),
  );
  const sentences = ordered.map(({ cycle, count }) => describeGroup(cycle, count));

  const order = orderFromCycles(cycles);
  const orders = [...new Set(ordered.map(({ cycle }) => cycle.order))];
  sentences.push(
    orders.length === 1
      ? `Nothing else moves, so the cube is solved again after ${order} repeats.`
      : `The cube is solved again at the first moment all of these are back together: the smallest number that ${list(orders)} ${orders.length === 2 ? 'both' : 'all'} divide, which is ${order}.`,
  );
  return sentences;
}
