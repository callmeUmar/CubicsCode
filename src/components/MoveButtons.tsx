import { formatMove, type Face, type Move, type Turns } from '../engine';

const FACE_ORDER: readonly Face[] = ['U', 'D', 'L', 'R', 'F', 'B'];
const FACE_NAMES: Record<Face, string> = { U: 'top', D: 'bottom', L: 'left', R: 'right', F: 'front', B: 'back' };
const ROWS: readonly { turns: Turns; describe: string }[] = [
  { turns: 1, describe: 'clockwise' },
  { turns: 3, describe: 'counterclockwise' },
  { turns: 2, describe: 'half turn' },
];

interface Props {
  onMove(move: Move): void;
  disabled: boolean;
}

/** Buttons for all 18 face turns: one column per face, one row per direction. */
export function MoveButtons({ onMove, disabled }: Props) {
  return (
    <div className="move-buttons" role="group" aria-label="Face turns">
      {ROWS.flatMap(({ turns, describe }) =>
        FACE_ORDER.map((face) => {
          const move: Move = { face, turns };
          return (
            <button
              key={formatMove(move)}
              type="button"
              className="move-button"
              disabled={disabled}
              onClick={() => onMove(move)}
              aria-label={`${formatMove(move)}: ${FACE_NAMES[face]} face, ${describe}`}
            >
              {formatMove(move)}
            </button>
          );
        }),
      )}
    </div>
  );
}
