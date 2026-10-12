/**
 * `npm run counts`: prints, for every cube in the core, how many states it has
 * and how each number was worked out. Nothing in the table is typed in.
 *
 * Pass `--no-chain` to skip the slow exact check (Schreier-Sims) and print
 * only what the invariants give.
 */
import { CUBE_SIZES, buildToolkit, cubePuzzle, frameChain, lookAlikes, stateCounts, verifyCompleteness } from '../src/core';

const withChain = !process.argv.includes('--no-chain');
const grouped = (n: bigint) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const short = (n: bigint) => {
  const digits = n.toString();
  if (digits.length <= 27) return grouped(n);
  // Four significant digits, rounded.
  const lead = Math.round(Number(digits.slice(0, 6)) / 100);
  return lead === 10000 ? `1.000 x 10^${digits.length}` : `${String(lead)[0]}.${String(lead).slice(1)} x 10^${digits.length - 1}`;
};

for (const size of CUBE_SIZES) {
  const puzzle = cubePuzzle(size);
  const started = performance.now();
  const toolkit = buildToolkit(puzzle);
  const counts = stateCounts(toolkit);
  const alike = lookAlikes(toolkit);
  const toolkitMs = performance.now() - started;

  console.log(`\n${puzzle.name}`);
  console.log(`  held still: ${puzzle.reference.length === 1 ? 'one corner' : `${puzzle.reference.length} face centres`}; frame moves: ${toolkit.frameMoves.length} single-layer turns`);
  console.log(`  move-orbits (pieces x turns in place): ${toolkit.moveOrbits.map((o) => `${o.positions.length}x${o.orientations}`).join(' ')}`);
  console.log(`  invariant numbers: ${toolkit.components.length}; classes reachable: ${counts.reachableClasses} of ${grouped(counts.classes)}`);
  console.log(`  look-alike groups: ${alike.groups.length === 0 ? 'none' : `${alike.groups.length} groups of ${[...new Set(alike.groups.map((g) => g.length))].join(' or ')}`}; pieces with turns that cannot be seen: ${alike.hiddenTurns.filter((h) => h > 1).length}`);
  console.log(`  identical states (reference held), from the invariants: ${short(counts.identicalStates)}`);
  if (withChain) {
    const chainStarted = performance.now();
    const check = verifyCompleteness(toolkit, frameChain(toolkit));
    const seconds = ((performance.now() - chainStarted) / 1000).toFixed(2);
    console.log(`  identical states, by Schreier-Sims:                     ${short(check.foundByChain)}  (${seconds} s)`);
    console.log(`  the two agree, so both are exact: ${check.complete}`);
  }
  console.log(`  rearrangements that still look solved: ${short(counts.lookAlikeRearrangements)}; reachable ones: ${short(counts.reachableLookAlikeRearrangements)}`);
  console.log(`  pictures (what can be seen, reference held): ${grouped(counts.pictures)}`);
  console.log(`  toolkit built in ${toolkitMs.toFixed(0)} ms`);
}
