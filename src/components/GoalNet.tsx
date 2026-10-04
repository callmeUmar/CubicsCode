import { FACES, STICKERS, type CubeState, type Face, type Mask } from '../engine';
import { MASKED_COLOR, STICKER_COLORS } from '../render/colors';

/** Top-left corner of each face in the unfolded net, in sticker units. */
const FACE_ORIGIN: Record<Face, [number, number]> = {
  U: [3, 0],
  L: [0, 3],
  F: [3, 3],
  R: [6, 3],
  B: [9, 3],
  D: [3, 6],
};

const CELL = 20;
const GAP = 2;
const FACE_GAP = 4;

function cellPosition(face: Face, row: number, col: number): [number, number] {
  const [fx, fy] = FACE_ORIGIN[face];
  return [
    (fx + col) * CELL + (fx / 3) * FACE_GAP,
    (fy + row) * CELL + (fy / 3) * FACE_GAP,
  ];
}

interface Props {
  state: CubeState;
  mask: Mask;
  label: string;
}

/** Flat picture of all six faces. Stickers that do not count are grey. */
export function GoalNet({ state, mask, label }: Props) {
  const width = 12 * CELL + 3 * FACE_GAP;
  const height = 9 * CELL + 2 * FACE_GAP;
  return (
    <svg className="goal-net" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      {STICKERS.map((s) => {
        const [x, y] = cellPosition(s.face, s.row, s.col);
        const counts = mask[s.index];
        return (
          <rect
            key={s.index}
            x={x + GAP / 2}
            y={y + GAP / 2}
            width={CELL - GAP}
            height={CELL - GAP}
            rx={3}
            fill={counts ? STICKER_COLORS[state[s.index]] : MASKED_COLOR}
            fillOpacity={counts ? 1 : 0.35}
            className="goal-net-sticker"
          />
        );
      })}
      {FACES.map((face) => {
        const [x, y] = cellPosition(face, 1, 1);
        return (
          <text key={face} x={x + CELL / 2} y={y + CELL / 2 + 0.5} className="goal-net-letter">
            {face}
          </text>
        );
      })}
    </svg>
  );
}
