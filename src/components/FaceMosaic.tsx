import type { CubeState, Face } from '../engine';
import { stickerIndex } from '../engine';
import { STICKER_COLORS } from '../render/colors';

export interface MosaicTile {
  /** The cube this tile shows one face of. */
  readonly state: CubeState;
  /** Which of its faces is shown, flat and head on. */
  readonly face: Face;
  /** A name for the cube, for screen readers and for the selected tile: "Cube 1". */
  readonly label: string;
}

interface Props {
  tiles: readonly MosaicTile[];
  /** How many tiles sit side by side. */
  columns: number;
  /** What the whole picture is, for screen readers. */
  label: string;
  /** The tile that is selected, if tiles can be selected. */
  selected?: number;
  /** Given, each tile is a button that selects its cube. */
  onSelect?(index: number): void;
}

const CELL = 20;
const GAP = 2;

function FaceTile({ tile }: { tile: MosaicTile }) {
  return (
    <svg viewBox={`0 0 ${3 * CELL} ${3 * CELL}`} aria-hidden="true">
      {[0, 1, 2].flatMap((row) =>
        [0, 1, 2].map((col) => (
          <rect
            key={`${row}${col}`}
            x={col * CELL + GAP / 2}
            y={row * CELL + GAP / 2}
            width={CELL - GAP}
            height={CELL - GAP}
            rx={3}
            fill={STICKER_COLORS[tile.state[stickerIndex(tile.face, row, col)]]}
            className="goal-net-sticker"
          />
        )),
      )}
    </svg>
  );
}

/**
 * One face of each of several cubes, drawn flat and side by side so that
 * together they make one picture. No 3D here: these are plain drawings, so
 * any number of cubes can be shown.
 */
export function FaceMosaic({ tiles, columns, label, selected, onSelect }: Props) {
  const style = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` };
  if (!onSelect) {
    return (
      <div className="mosaic" style={style} role="img" aria-label={label}>
        {tiles.map((tile, i) => (
          <div key={i} className="mosaic-tile">
            <FaceTile tile={tile} />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="mosaic" style={style} role="radiogroup" aria-label={label}>
      {tiles.map((tile, i) => (
        <button
          key={i}
          type="button"
          role="radio"
          aria-checked={selected === i}
          aria-label={tile.label}
          className="mosaic-tile"
          onClick={() => onSelect(i)}
        >
          <FaceTile tile={tile} />
        </button>
      ))}
    </div>
  );
}
