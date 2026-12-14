/**
 * The lab page's cube: free play, starting solved, with no goal. One entry
 * point for every move: the move buttons, the keyboard and hand mode all call
 * `move`, so the cube never knows where a move came from. (On a problem page,
 * M4, hand mode will call that page's own session instead.)
 */
import { useCallback, useMemo, useReducer } from 'react';
import { applyMove, solvedState, type CubeState, type Move } from '../engine';
import type { Transition } from '../session/session';

export interface FreeCube {
  readonly state: CubeState;
  /** How the state was reached: a turn to animate, or a jump to redraw (Cube3D). */
  readonly transition: Transition;
  /** The moves made, oldest first (undo takes the last one off). */
  readonly made: readonly Move[];
}

export type FreeCubeAction = { readonly type: 'move'; readonly move: Move } | { readonly type: 'double' } | { readonly type: 'undo' } | { readonly type: 'reset' };

export const FRESH: FreeCube = { state: solvedState(), transition: { seq: 0, kind: 'jump' }, made: [] };

const inverseOf = (move: Move): Move => ({ face: move.face, turns: move.turns === 2 ? 2 : move.turns === 1 ? 3 : 1 });

export function freeCubeReducer(cube: FreeCube, action: FreeCubeAction): FreeCube {
  const seq = cube.transition.seq + 1;
  switch (action.type) {
    case 'move':
      return { state: applyMove(cube.state, action.move), transition: { seq, kind: 'turn', move: action.move }, made: [...cube.made, action.move] };
    case 'double': {
      // The turn just made becomes a half turn (as on the problem pages: the key "2").
      const last = cube.made[cube.made.length - 1];
      if (!last || last.turns === 2) return cube;
      return { state: applyMove(cube.state, last), transition: { seq, kind: 'turn', move: last }, made: [...cube.made.slice(0, -1), { face: last.face, turns: 2 }] };
    }
    case 'undo': {
      const last = cube.made[cube.made.length - 1];
      if (!last) return cube;
      const back = inverseOf(last);
      return { state: applyMove(cube.state, back), transition: { seq, kind: 'turn', move: back }, made: cube.made.slice(0, -1) };
    }
    case 'reset':
      return { ...FRESH, transition: { seq, kind: 'jump' } };
  }
}

export function useFreeCube() {
  const [cube, dispatch] = useReducer(freeCubeReducer, FRESH);
  const move = useCallback((m: Move) => dispatch({ type: 'move', move: m }), []);
  const double = useCallback(() => dispatch({ type: 'double' }), []);
  const undo = useCallback(() => dispatch({ type: 'undo' }), []);
  const reset = useCallback(() => dispatch({ type: 'reset' }), []);
  return useMemo(() => ({ cube, move, double, undo, reset }), [cube, move, double, undo, reset]);
}
