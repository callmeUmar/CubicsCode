/**
 * `npm run orbits`: prints the orbit structure of every cube in the core, worked
 * out from its description. Nothing in the table is typed in.
 *
 * An orbit is a set of pieces that can change places with each other.
 * "orientations" is how many ways one of its pieces can be turned without
 * leaving its place.
 */
import { CUBE_DESCRIPTIONS, cubePuzzle, orbitTable } from '../src/core';

for (const description of CUBE_DESCRIPTIONS) {
  const started = performance.now();
  const puzzle = cubePuzzle(description.size);
  const ms = (performance.now() - started).toFixed(1);
  const rows = orbitTable(puzzle);
  console.log(
    `\n${puzzle.name}: ${puzzle.pieces.length} pieces, ${puzzle.sites.length} stickers, ${puzzle.rotations.size} whole-cube rotations, ` +
      `${rows.length} orbits, ${puzzle.poseCount} poses (built in ${ms} ms)`,
  );
  console.log('  orbit  pieces  orientations  stickers each  reference piece at');
  for (const row of rows) {
    console.log(
      `  ${String(row.orbit).padStart(5)}  ${String(row.pieces).padStart(6)}  ${String(row.orientations).padStart(12)}  ` +
        `${String(row.stickersPerPiece).padStart(13)}  (${row.reference.join(', ')})`,
    );
  }
}
