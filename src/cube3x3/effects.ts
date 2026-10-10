/**
 * Building a state from a description of what happened to the pieces, and
 * reading such a description back from a state.
 *
 * An effect says which pieces moved where and which are turned where they sit.
 * It is the way to write down "these two corners and these two edges swap"
 * without relying on a move sequence that is supposed to do it: a problem's
 * start can be built from the effect, and the sequence then has to prove
 * itself against that.
 *
 * How an effect is applied:
 *
 *  1. Cycles move pieces. In a cycle ["UF", "UR", "UB"] the piece at UF goes to
 *     UR, the piece at UR goes to UB, and the piece at UB goes to UF. A moved
 *     piece arrives "straight": its reference sticker lands on the reference
 *     place of its new position (see cubies.ts), so for example a piece moved
 *     around within the top layer keeps its top sticker on top.
 *  2. Twists and flips then turn whatever piece is at the named position:
 *     a corner one step clockwise or counterclockwise, an edge over.
 */
import type { CubeState } from '../engine';
import {
  CORNER_NAMES,
  EDGE_NAMES,
  cornerIndex,
  edgeIndex,
  fromCubies,
  solvedCubies,
  toCubies,
  type CornerCubie,
  type CubieState,
  type EdgeCubie,
  type Flip,
  type Twist,
} from './cubies';
import { INVARIANT_RULE, checkInvariants } from './invariants';

export type TwistDirection = 'clockwise' | 'counterclockwise';

export interface Effect {
  /** Cycles of corner positions: the piece at each goes to the next, and the last goes to the first. */
  readonly cornerCycles?: readonly (readonly string[])[];
  /** Cycles of edge positions, read the same way. */
  readonly edgeCycles?: readonly (readonly string[])[];
  /** Corners turned where they end up, by position. */
  readonly cornerTwists?: Readonly<Record<string, TwistDirection>>;
  /** Edges turned over where they end up, by position. */
  readonly edgeFlips?: readonly string[];
}

export interface EffectOptions {
  /**
   * Build the state even if no real cube can reach it. Only for problems that
   * ask whether a position is possible; everything else must leave this off.
   */
  readonly allowUnreachable?: boolean;
}

/** Move pieces along the cycles. `at[p]` is the piece at position p. */
function applyCycles(
  at: number[],
  cycles: readonly (readonly string[])[],
  indexOf: (name: string) => number,
  kind: string,
): void {
  const used = new Set<number>();
  for (const cycle of cycles) {
    const positions = cycle.map(indexOf);
    for (const position of positions) {
      if (used.has(position)) throw new Error(`The ${kind} ${cycle[positions.indexOf(position)]} is in more than one cycle.`);
      used.add(position);
    }
    const before = positions.map((position) => at[position]);
    positions.forEach((_, k) => {
      at[positions[(k + 1) % positions.length]] = before[k];
    });
  }
}

/** The cubie state an effect produces from the solved cube. Throws if no real cube can reach it, unless allowed. */
export function buildEffectCubies(effect: Effect, options: EffectOptions = {}): CubieState {
  const start = solvedCubies();
  const cornerAt = start.corners.map((c) => c.piece);
  const edgeAt = start.edges.map((e) => e.piece);
  applyCycles(cornerAt, effect.cornerCycles ?? [], cornerIndex, 'corner');
  applyCycles(edgeAt, effect.edgeCycles ?? [], edgeIndex, 'edge');

  const corners: CornerCubie[] = cornerAt.map((piece) => ({ piece, twist: 0 }));
  const edges: EdgeCubie[] = edgeAt.map((piece) => ({ piece, flip: 0 }));
  for (const [name, direction] of Object.entries(effect.cornerTwists ?? {})) {
    if (direction !== 'clockwise' && direction !== 'counterclockwise') {
      throw new Error(`A corner twist is "clockwise" or "counterclockwise", not "${String(direction)}".`);
    }
    const position = cornerIndex(name);
    corners[position] = { ...corners[position], twist: (direction === 'clockwise' ? 1 : 2) as Twist };
  }
  for (const name of effect.edgeFlips ?? []) {
    const position = edgeIndex(name);
    edges[position] = { ...edges[position], flip: (1 - edges[position].flip) as Flip };
  }

  const cubies = { corners, edges };
  const report = checkInvariants(cubies);
  if (!report.reachable && !options.allowUnreachable) {
    throw new Error(
      `This effect cannot happen on a real cube: ${report.failed.map((invariant) => INVARIANT_RULE[invariant]).join('; ')}.`,
    );
  }
  return cubies;
}

/** The sticker state an effect produces from the solved cube. */
export function buildEffect(effect: Effect, options: EffectOptions = {}): CubeState {
  return fromCubies(buildEffectCubies(effect, options));
}

/** Split "which piece is at each position" into cycles of positions, leaving out pieces that did not move. */
function cyclesOf(at: readonly number[], names: readonly string[]): string[][] {
  // The piece now at position p came from its home position at[p], so home at[p] goes to p.
  const goesTo: number[] = [];
  at.forEach((piece, position) => (goesTo[piece] = position));
  const seen = at.map(() => false);
  const cycles: string[][] = [];
  for (let start = 0; start < at.length; start++) {
    if (seen[start] || goesTo[start] === start) continue;
    const cycle: string[] = [];
    for (let i = start; !seen[i]; i = goesTo[i]) {
      seen[i] = true;
      cycle.push(names[i]);
    }
    cycles.push(cycle);
  }
  return cycles;
}

/** The effect that turns the solved cube into `cubies`. `buildEffectCubies` of it gives `cubies` back. */
export function describeEffectCubies(cubies: CubieState): Effect {
  const cornerTwists: Record<string, TwistDirection> = {};
  cubies.corners.forEach(({ twist }, position) => {
    if (twist !== 0) cornerTwists[CORNER_NAMES[position]] = twist === 1 ? 'clockwise' : 'counterclockwise';
  });
  return {
    cornerCycles: cyclesOf(
      cubies.corners.map((c) => c.piece),
      CORNER_NAMES,
    ),
    edgeCycles: cyclesOf(
      cubies.edges.map((e) => e.piece),
      EDGE_NAMES,
    ),
    cornerTwists,
    edgeFlips: EDGE_NAMES.filter((_, position) => cubies.edges[position].flip === 1),
  };
}

/** The effect that turns the solved cube into `state`: what moved where, and what is turned. */
export function describeEffect(state: CubeState): Effect {
  return describeEffectCubies(toCubies(state));
}

// --- Shapes: what kind of effect something is ----------------------------------

/**
 * A kind of effect, stated in plain words and testable on a state. A problem
 * that builds its start from a written effect can also say what kind of effect
 * that is, and validation then checks the claim. Like the pattern checks, these
 * come from what the named thing is, not from any move sequence.
 */
export interface EffectShape {
  readonly says: string;
  test(state: CubeState): boolean;
}

const inTopLayer = (name: string) => name.includes('U');
const turned = (effect: Effect) => ({
  corners: Object.keys(effect.cornerTwists ?? {}),
  edges: [...(effect.edgeFlips ?? [])],
  movedCorners: (effect.cornerCycles ?? []).flat(),
  movedEdges: (effect.edgeCycles ?? []).flat(),
});

export const EFFECT_SHAPES = {
  'top-layer-permutation': {
    says: 'Only pieces of the top layer have moved, each to another place in the top layer, and every one of them still has its top colour on top.',
    test: (state) => {
      const { corners, edges, movedCorners, movedEdges } = turned(describeEffect(state));
      return (
        corners.length === 0 &&
        edges.length === 0 &&
        movedCorners.length + movedEdges.length > 0 &&
        [...movedCorners, ...movedEdges].every(inTopLayer)
      );
    },
  },

  'three-corners-twisted': {
    says: 'Only the top layer is disturbed. Every top edge still has its top colour on top. Exactly three of the four top corners are twisted, all three the same way, and the fourth has its top colour on top.',
    test: (state) => {
      const effect = describeEffect(state);
      const { corners, edges, movedCorners, movedEdges } = turned(effect);
      const directions = new Set(Object.values(effect.cornerTwists ?? {}));
      return (
        edges.length === 0 &&
        corners.length === 3 &&
        directions.size === 1 &&
        [...corners, ...movedCorners, ...movedEdges].every(inTopLayer)
      );
    },
  },

  'two-edges-flipped': {
    says: 'Exactly two edges are flipped where they sit. Nothing else has moved or turned.',
    test: (state) => {
      const { corners, edges, movedCorners, movedEdges } = turned(describeEffect(state));
      return edges.length === 2 && corners.length + movedCorners.length + movedEdges.length === 0;
    },
  },

  'two-corners-twisted': {
    says: 'Exactly two corners are twisted where they sit, one clockwise and one counterclockwise. Nothing else has moved or turned.',
    test: (state) => {
      const effect = describeEffect(state);
      const { corners, edges, movedCorners, movedEdges } = turned(effect);
      const directions = Object.values(effect.cornerTwists ?? {}).sort();
      return (
        corners.length === 2 &&
        directions.join() === 'clockwise,counterclockwise' &&
        edges.length + movedCorners.length + movedEdges.length === 0
      );
    },
  },

  'corner-3-cycle-outside-top': {
    says: 'Exactly three corners have traded places in a cycle, at least one of them outside the top layer. No other piece has moved or turned.',
    test: (state) => {
      const effect = describeEffect(state);
      const { corners, edges, movedEdges } = turned(effect);
      const cycles = effect.cornerCycles ?? [];
      return (
        cycles.length === 1 &&
        cycles[0].length === 3 &&
        cycles[0].some((name) => !inTopLayer(name)) &&
        corners.every((name) => cycles[0].includes(name)) &&
        edges.length + movedEdges.length === 0
      );
    },
  },
} satisfies Record<string, EffectShape>;

export type EffectShapeId = keyof typeof EFFECT_SHAPES;

export function isEffectShapeId(value: unknown): value is EffectShapeId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(EFFECT_SHAPES, value);
}
