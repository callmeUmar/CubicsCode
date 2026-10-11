import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { PuzzleMove } from '../core/frame';
import { applyMove, type Puzzle, type PuzzleState } from '../core/model';
import { PuzzleScene, type FrameStats, type SceneLook } from '../render/PuzzleScene';

/** How the state on show was reached. `seq` goes up by one each time. */
export type PuzzleTransition =
  /** Redraw at once (a reset, a scramble, a new puzzle). */
  | { readonly kind: 'jump'; readonly seq: number }
  /** Animate these moves one after another, starting from `from` (a button, typed notation, a solution being played). */
  | { readonly kind: 'moves'; readonly seq: number; readonly from: PuzzleState; readonly moves: readonly PuzzleMove[] }
  /** A drag in the view made this move; the view shows it already. */
  | { readonly kind: 'dragged'; readonly seq: number };

export interface Puzzle3DHandle {
  resetView(): void;
  frameStats(): FrameStats;
  resetFrameStats(): void;
  drawInfo(): { calls: number; triangles: number };
  /** True if the view shows exactly this state and nothing is moving. */
  shows(state: PuzzleState): boolean;
  /** Where the centre of a sticker place is in the browser window, in pixels. */
  siteOnScreen(site: number): { x: number; y: number } | undefined;
}

interface Props {
  puzzle: Puzzle;
  look: SceneLook;
  state: PuzzleState;
  transition: PuzzleTransition;
  /** A layer was turned by dragging. Apply the move and pass the new state back with a 'dragged' transition. */
  onMove(move: PuzzleMove): void;
}

/**
 * React wrapper around the three.js view of a core puzzle. It shows the state
 * it is given. The one thing it originates is a move made by dragging a layer.
 */
export const Puzzle3D = forwardRef<Puzzle3DHandle, Props>(function Puzzle3D({ puzzle, look, state, transition, onMove }, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<PuzzleScene | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    try {
      sceneRef.current = new PuzzleScene(containerRef.current!, puzzle, look, stateRef.current, { onMove: (move) => onMoveRef.current(move) });
    } catch {
      setFailed(true);
    }
    return () => {
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, [puzzle, look]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (transition.kind === 'moves') {
      let after = transition.from;
      for (const move of transition.moves) {
        after = applyMove(puzzle, after, move);
        scene.animateMove(move, after);
      }
    } else if (transition.kind === 'jump') scene.jumpTo(stateRef.current);
    // After a drag the view should already show the state; if it somehow does not, put it right.
    else if (!scene.shows(stateRef.current)) scene.jumpTo(stateRef.current);
    // Only a new transition should trigger this, not a re-render with the same one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transition.seq]);

  useImperativeHandle(
    ref,
    () => ({
      resetView: () => sceneRef.current?.resetView(),
      frameStats: () => sceneRef.current?.frameStats() ?? { frames: 0, medianMs: 0, longestMs: 0 },
      resetFrameStats: () => sceneRef.current?.resetFrameStats(),
      drawInfo: () => sceneRef.current?.drawInfo() ?? { calls: 0, triangles: 0 },
      shows: (shown) => sceneRef.current?.shows(shown) ?? false,
      siteOnScreen: (site) => sceneRef.current?.siteOnScreen(site),
    }),
    [],
  );

  return (
    <div className="cube3d" ref={containerRef}>
      {failed && <p className="cube3d-error">The 3D view could not start in this browser (WebGL is unavailable).</p>}
    </div>
  );
});
