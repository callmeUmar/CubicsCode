/**
 * States as things you can combine.
 *
 * A state can be read as an action: "what was done to a solved cube to get
 * here". Read that way, two states can be done one after the other, and a
 * state can be undone.
 *
 * This works for any physical cube, including ones that cannot be reached by
 * turning faces.
 */
import type { CubeState } from '../engine';
import { fromCubies, toCubies, type CornerCubie, type CubieState, type EdgeCubie, type Flip, type Twist } from './cubies';

/**
 * `first` followed by `second`: the state you get by doing to `first` whatever
 * `second` did to the solved cube. For move sequences X and Y, composing the
 * state of X with the state of Y gives the state of "X then Y".
 */
export function composeCubies(first: CubieState, second: CubieState): CubieState {
  // `second` moves the piece standing at `from.piece` to this position, turning it by `from.twist`.
  const corners: CornerCubie[] = second.corners.map((from) => {
    const moved = first.corners[from.piece];
    return { piece: moved.piece, twist: ((moved.twist + from.twist) % 3) as Twist };
  });
  const edges: EdgeCubie[] = second.edges.map((from) => {
    const moved = first.edges[from.piece];
    return { piece: moved.piece, flip: ((moved.flip + from.flip) % 2) as Flip };
  });
  return { corners, edges };
}

/** The state that undoes `cubies`: composing the two, in either order, gives the solved cube. */
export function invertCubies(cubies: CubieState): CubieState {
  const corners: CornerCubie[] = [];
  const edges: EdgeCubie[] = [];
  cubies.corners.forEach(({ piece, twist }, position) => {
    corners[piece] = { piece: position, twist: ((3 - twist) % 3) as Twist };
  });
  cubies.edges.forEach(({ piece, flip }, position) => {
    edges[piece] = { piece: position, flip };
  });
  return { corners, edges };
}

/** composeCubies for sticker states. */
export function composeStates(first: CubeState, second: CubeState): CubeState {
  return fromCubies(composeCubies(toCubies(first), toCubies(second)));
}

/** invertCubies for sticker states. */
export function invertState(state: CubeState): CubeState {
  return fromCubies(invertCubies(toCubies(state)));
}
