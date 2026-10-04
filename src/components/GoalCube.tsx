import type { CubeState, Mask } from '../engine';
import { MASKED_COLOR, STICKER_COLORS } from '../render/colors';
import { STATIC_VIEWS, VIEW_SIZE, type CubeView, type Point } from '../render/staticCube';

const points = (corners: readonly Point[]) => corners.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ');

interface Props {
  state: CubeState;
  mask: Mask;
  view: CubeView;
  label: string;
}

/** A still 3D picture of a cube state. Stickers that do not count are grey. */
export function GoalCube({ state, mask, view, label }: Props) {
  const shapes = STATIC_VIEWS[view];
  return (
    <svg className="goal-cube" viewBox={`0 0 ${VIEW_SIZE} ${VIEW_SIZE}`} role="img" aria-label={label}>
      {shapes.body.map((face, i) => (
        <polygon key={i} points={points(face)} className="goal-cube-body" />
      ))}
      {shapes.stickers.map(({ index, corners }) => {
        const color = mask[index] ? STICKER_COLORS[state[index]] : MASKED_COLOR;
        return (
          <polygon
            key={index}
            points={points(corners)}
            fill={color}
            stroke={color}
            className={mask[index] ? 'goal-cube-sticker' : 'goal-cube-sticker masked'}
          />
        );
      })}
      {shapes.letters.map(({ face, at }) => (
        <text key={face} x={at.x} y={at.y + 0.4} className="goal-cube-letter">
          {face}
        </text>
      ))}
    </svg>
  );
}
