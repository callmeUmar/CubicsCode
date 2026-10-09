import { fullMask, type CubeState, type Mask } from '../engine';
import { VIEW_FACES } from '../render/staticCube';
import { GoalCube } from './GoalCube';
import { GoalNet } from './GoalNet';

const EVERY_STICKER = fullMask();

interface Props {
  state: CubeState;
  /** What the pictures show, for screen readers: "Start of ...", "Position of ...". */
  label: string;
  /** Which stickers count. Leave it out and every sticker is shown. */
  mask?: Mask;
  /** Leave out the two 3D pictures and show only the unfolded cube. */
  netOnly?: boolean;
}

/** A cube state as still pictures: from the front, from the back, and unfolded so that every sticker is visible. */
export function CubePictures({ state, label, mask = EVERY_STICKER, netOnly = false }: Props) {
  return (
    <>
      {!netOnly && (
        <div className="card-cubes">
          {(['front', 'back'] as const).map((view) => (
            <figure key={view}>
              <GoalCube state={state} mask={mask} view={view} label={`${label} in 3D: ${VIEW_FACES[view]} faces`} />
              <figcaption className="muted">{VIEW_FACES[view]}</figcaption>
            </figure>
          ))}
        </div>
      )}
      <GoalNet state={state} mask={mask} label={`${label}, unfolded`} />
    </>
  );
}
