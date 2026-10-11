/**
 * Dev-only helper for the starter problems of the 2x2, 4x4, 5x5, 6x6 and 7x7
 * tracks (numbers 61 to 83). Run with `npm run starter-problems`.
 *
 * It builds everything in starter-recipes.ts again (the seeded starts, the
 * references, the positions), prints it, and compares it with the problem
 * files. It exits with an error if a problem file differs from what its recipe
 * gives. With `--json` it prints only what the recipes give, as JSON.
 *
 * Nothing here ships to the browser.
 */
import { ALL_PROBLEMS, type Problem } from '../src/problems';
import { STARTER_NUMBERS, STARTER_RECIPES, type StarterBuild } from './starter-recipes';

/** The fields of a problem that its recipe must account for, in the recipe's own shape. */
export function builtPart(problem: Problem): StarterBuild | null {
  switch (problem.kind) {
    case 'match':
      return { kind: 'match', start: problem.start, referenceSolution: problem.referenceSolution, bestKnownMoves: problem.bestKnownMoves };
    case 'possible':
      return { kind: 'possible', position: problem.position, ...(problem.referenceSolution === undefined ? {} : { referenceSolution: problem.referenceSolution }) };
    case 'cycle':
      return { kind: 'cycle', sequence: problem.sequence };
    default:
      return null;
  }
}

const withoutSeed = (build: StarterBuild) => {
  const { seed: _seed, ...rest } = build as StarterBuild & { seed?: number };
  return rest;
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const short = (text: string) => (text.length > 96 ? `${text.slice(0, 93)}...` : text);

const built: Record<number, StarterBuild> = {};
for (const number of STARTER_NUMBERS) built[number] = await STARTER_RECIPES[number]();

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(built, null, 1));
} else {
  let wrong = 0;
  for (const number of STARTER_NUMBERS) {
    const build = built[number];
    const problem = ALL_PROBLEMS.find((candidate) => candidate.number === number);
    const fromFile = problem ? builtPart(problem) : null;
    const ok = fromFile !== null && same(fromFile, withoutSeed(build));
    if (!ok) wrong++;
    console.log(`${ok ? 'ok   ' : 'WRONG'} ${number}  ${problem ? `${problem.id} (${problem.puzzle})` : 'no problem file yet'}`);
    if (build.kind === 'match') {
      const start = build.start.kind === 'scramble' ? `scramble ${build.start.moves}` : `state ${build.start.stickers}`;
      console.log(`         start: ${short(start)}${build.seed === undefined ? '' : `   (seed ${build.seed})`}`);
      console.log(`         reference (${build.bestKnownMoves} moves): ${short(build.referenceSolution)}`);
    } else if (build.kind === 'possible') {
      console.log(`         position: ${short(build.position)}`);
      if (build.referenceSolution) console.log(`         reference: ${short(build.referenceSolution)}`);
    } else {
      console.log(`         sequence: ${build.sequence}`);
    }
    if (!ok && fromFile) console.log(`         the file has: ${short(JSON.stringify(fromFile))}`);
  }
  if (wrong > 0) {
    console.error(`\nFAILED: ${wrong} of ${STARTER_NUMBERS.length} problem files differ from their recipes.`);
    process.exit(1);
  }
  console.log(`\nAll ${STARTER_NUMBERS.length} starter problems are what their recipes give.`);
}
