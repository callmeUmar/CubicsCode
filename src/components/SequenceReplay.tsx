import { useEffect, useMemo, useRef } from 'react';
import { applyMoves, formatMove, fullMask, type CubeState, type Move } from '../engine';
import { useCubeSession } from '../session/useCubeSession';
import { Cube3D, type Cube3DHandle } from './Cube3D';

interface Props {
  start: CubeState;
  moves: readonly Move[];
  /** What is being played, for screen readers. */
  label: string;
  onClose(): void;
}

/**
 * A sequence played on a 3D cube from a given start, one move at a time. The
 * cube can be looked at from any side but not turned by hand.
 */
export function SequenceReplay({ start, moves, label, onClose }: Props) {
  const setup = useMemo(
    () => ({ start, goal: applyMoves(start, moves), mask: fullMask(), constraints: undefined }),
    [start, moves],
  );
  const { state, replay } = useCubeSession(setup, { replayAnytime: true });
  const cubeRef = useRef<Cube3DHandle>(null);
  const played = state.replay?.index ?? 0;
  const running = state.status === 'replaying';

  useEffect(() => {
    replay('reference', moves);
  }, [replay, moves]);

  return (
    <div className="sequence-replay" role="region" aria-label={label}>
      <div className="stage">
        <Cube3D ref={cubeRef} state={state.cube} transition={state.transition} />
        <button type="button" className="button small reset-view" onClick={() => cubeRef.current?.resetView()}>
          Reset view
        </button>
        <p className="stage-tip muted">Drag to look around</p>
      </div>
      <p className="moves replay" aria-label={label}>
        {moves.map((move, i) => (
          <span key={i} className={i < played ? 'played' : undefined} aria-current={i === played - 1 ? 'step' : undefined}>
            {formatMove(move)}
          </span>
        ))}
      </p>
      <div className="button-row">
        <button type="button" className="button small" disabled={running} onClick={() => replay('reference', moves)}>
          {running ? 'Playing…' : 'Play again'}
        </button>
        <button type="button" className="button small" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
