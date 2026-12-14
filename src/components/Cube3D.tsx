import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { CubeState, Face } from '../engine';
import { CubeScene, type Rotation } from '../render/CubeScene';
import type { Transition } from '../session/session';

export interface Cube3DHandle {
  resetView(): void;
  setView(rotation: Rotation): void;
  /** The camera's rotation, or null before the 3D view has started (or if it could not). */
  cameraRotation(): Rotation | null;
  /** Show a layer turned part way, no move (hand mode's live layer); 0 springs it back. */
  previewLayer(face: Face, angle: number): void;
  /** Light up a layer once its move lands (hand mode). */
  highlightLayer(face: Face, ms: number): void;
}

interface Props {
  state: CubeState;
  /** How `state` was reached: a face turn to animate, or a jump to redraw. */
  transition: Transition;
}

/** React wrapper around the three.js cube. It shows the state it is given and never changes it. */
export const Cube3D = forwardRef<Cube3DHandle, Props>(function Cube3D({ state, transition }, ref) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<CubeScene | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    try {
      sceneRef.current = new CubeScene(containerRef.current!, stateRef.current);
    } catch {
      setFailed(true);
    }
    return () => {
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (transition.kind === 'turn') scene.animateTurn(transition.move, stateRef.current);
    else scene.jumpTo(stateRef.current);
    // Only a new transition should trigger this, not a re-render with the same one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transition.seq]);

  useImperativeHandle(
    ref,
    () => ({
      resetView: () => sceneRef.current?.resetView(),
      setView: (rotation) => sceneRef.current?.setView(rotation),
      cameraRotation: () => sceneRef.current?.cameraRotation() ?? null,
      previewLayer: (face, angle) => sceneRef.current?.previewLayer(face, angle),
      highlightLayer: (face, ms) => sceneRef.current?.highlightLayer(face, ms),
    }),
    [],
  );

  return (
    <div className="cube3d" ref={containerRef}>
      {failed && <p className="cube3d-error">The 3D view could not start in this browser (WebGL is unavailable).</p>}
    </div>
  );
});
