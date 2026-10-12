import { CUBE_FACES, cubeStickerIndex, type CubeFace } from '../core/shapes/cube';
import { MASKED_COLOR, STICKER_COLORS } from '../render/colors';

/** Top-left corner of each face in the unfolded cube, in faces: U above F, with L, R and B beside it and D below. */
const FACE_ORIGIN: Record<CubeFace, readonly [number, number]> = {
  U: [1, 0],
  L: [0, 1],
  F: [1, 1],
  R: [2, 1],
  B: [3, 1],
  D: [1, 2],
};

/** A face is this wide whatever the cube's size, so that every cube's picture is the size of the 3x3's (GoalNet). */
const FACE = 60;
const FACE_GAP = 4;

interface Props {
  /** Layers along an edge: 2 for the 2x2, 7 for the 7x7. */
  size: number;
  /** The colour at every sticker place, in the core's order (core/shapes/cube.ts): one face letter each. */
  colours: readonly string[];
  /** Which sticker places count. Leave it out and every one is shown. */
  mask?: readonly boolean[];
  label: string;
}

/**
 * Flat picture of all six faces of a cube of any size, laid out like the 3x3's
 * (GoalNet). Stickers that do not count are grey.
 */
export function CubeNet({ size, colours, mask, label }: Props) {
  const cell = FACE / size;
  // Thinner gaps and rounder corners on the 2x2, finer ones on the 7x7.
  const gap = Math.min(2, cell * 0.12);
  const width = 4 * FACE + 3 * FACE_GAP;
  const height = 3 * FACE + 2 * FACE_GAP;
  const corner = (face: CubeFace): [number, number] => [FACE_ORIGIN[face][0] * (FACE + FACE_GAP), FACE_ORIGIN[face][1] * (FACE + FACE_GAP)];
  return (
    <svg className="goal-net" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      {CUBE_FACES.flatMap((face) => {
        const [fx, fy] = corner(face);
        const cells = [];
        for (let row = 0; row < size; row++) {
          for (let col = 0; col < size; col++) {
            const index = cubeStickerIndex(size, face, row, col);
            const counts = mask ? mask[index] : true;
            cells.push(
              <rect
                key={index}
                x={fx + col * cell + gap / 2}
                y={fy + row * cell + gap / 2}
                width={cell - gap}
                height={cell - gap}
                rx={Math.min(3, cell * 0.15)}
                fill={counts ? (STICKER_COLORS[colours[index] as CubeFace] ?? MASKED_COLOR) : MASKED_COLOR}
                fillOpacity={counts ? 1 : 0.35}
                className="goal-net-sticker"
              />,
            );
          }
        }
        return cells;
      })}
      {CUBE_FACES.map((face) => {
        const [fx, fy] = corner(face);
        return (
          <text key={face} x={fx + FACE / 2} y={fy + FACE / 2 + 0.5} className="goal-net-letter cube-net-letter">
            {face}
          </text>
        );
      })}
    </svg>
  );
}
