/**
 * Dev-only helper for the Hard batch (problems 54 to 59). Run with
 * `npm run hard-problems`.
 *
 * It builds everything in hard-recipes.ts again (the seeded starts, the solver
 * and search references, the stage references of the chain), prints it, and
 * compares it with the problem files. It also runs the one search that is too
 * slow for the test suite: every sequence of R and U turns up to 15 moves, for
 * the problem that allows only those two faces.
 *
 * Nothing here ships to the browser. It exits with an error if a problem file
 * differs from what its recipe gives.
 */
import { getSolver } from '../src/cube3x3/solverNode';
import { countMoves, stateToString, type CubeState } from '../src/engine';
import { getProblem, resolveChain, resolveMulti, resolveProblem, type Problem } from '../src/problems';
import {
  FIVE_STAGES,
  HEAD_START,
  NO_SLACK,
  RANDOM_CUBE,
  STAGES,
  TWINS,
  TWO_FACES,
  fiveStagesStart,
  headStartState,
  noSlackSeed,
  optimumOfScramble,
  randomCubeState,
  stageReferences,
  twoFaceReference,
  twoFaceScramble,
  twoFaceSearch,
} from './hard-recipes';

const spaced = (state: CubeState) => stateToString(state).match(/.{9}/g)!.join(' ');
const withCount = (moves: string) => `${moves} (${countMoves(moves)})`;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

let wrong = 0;
const check = (ok: boolean, message: string) => {
  if (ok) return;
  wrong++;
  console.log(`  !!! ${message}`);
};

function heading<K extends Problem['kind']>(id: string, kind: K): Extract<Problem, { kind: K }> {
  const problem = getProblem(id);
  if (!problem || problem.kind !== kind) throw new Error(`${id}: no such ${kind} problem`);
  console.log(`\n=== ${problem.number}. ${problem.title} (${id}) ===`);
  return problem as Extract<Problem, { kind: K }>;
}

const solver = await getSolver();

{
  const problem = heading(HEAD_START.id, 'match');
  const start = headStartState();
  const reference = await solver.solve(start);
  console.log(`  seed ${HEAD_START.seed}; held solved: ${HEAD_START.held.join(' ')}`);
  console.log(`  start:     ${spaced(start)}`);
  console.log(`  reference: ${withCount(reference)}  (cubejs)`);
  check(stateToString(resolveProblem(problem).start) === stateToString(start), 'the problem file has another start');
  check(problem.referenceSolution === reference, 'the problem file has another reference');
}

{
  const problem = heading(RANDOM_CUBE.id, 'match');
  const start = randomCubeState();
  const reference = await solver.solve(start);
  console.log(`  seed ${RANDOM_CUBE.seed}`);
  console.log(`  start:     ${spaced(start)}`);
  console.log(`  reference: ${withCount(reference)}  (cubejs)`);
  check(stateToString(resolveProblem(problem).start) === stateToString(start), 'the problem file has another start');
  check(problem.referenceSolution === reference, 'the problem file has another reference');
}

{
  const problem = heading(TWO_FACES.id, 'match');
  const scramble = twoFaceScramble();
  const reference = twoFaceReference();
  console.log(`  seed ${TWO_FACES.seed}; faces ${TWO_FACES.faces.join(' ')}`);
  console.log(`  scramble:  ${withCount(scramble)}`);
  console.log(`  reference: ${withCount(reference)}  (the scramble played backwards)`);
  const started = Date.now();
  const shorter = twoFaceSearch(countMoves(reference) - 1);
  console.log(
    `  search of every R and U sequence up to ${countMoves(reference) - 1} moves: ${shorter ?? 'nothing'}  [${Date.now() - started} ms]`,
  );
  check(problem.start.kind === 'scramble' && problem.start.moves === scramble, 'the problem file has another scramble');
  check(problem.referenceSolution === reference, 'the problem file has another reference');
  check(shorter === null, 'a shorter solution exists; the problem file says none does');
}

{
  const problem = heading(NO_SLACK.id, 'match');
  const seed = noSlackSeed();
  const { scramble, solution } = optimumOfScramble(seed)!;
  console.log(`  first seed whose ${NO_SLACK.length}-move scramble needs ${NO_SLACK.optimum} moves: ${seed}`);
  console.log(`  scramble:  ${withCount(scramble)}`);
  console.log(`  reference: ${withCount(solution)}  (search; nothing shorter exists)`);
  check(problem.start.kind === 'scramble' && problem.start.moves === scramble, 'the problem file has another scramble');
  check(problem.referenceSolution === solution, 'the problem file has another reference');
  check(problem.constraints?.maxMoves === NO_SLACK.optimum, 'the move limit is not the optimum');
}

{
  const problem = heading(TWINS.id, 'multi');
  const pattern = getProblem(TWINS.patternProblem);
  if (!pattern || pattern.kind !== 'match') throw new Error('the pattern problem is missing');
  const { cubes } = resolveMulti(problem);
  console.log(`  S = the reference of "${pattern.title}": ${withCount(pattern.referenceSolution)}`);
  console.log(`  cube 1 starts ${spaced(cubes[0].start)}`);
  console.log(`  cube 2 must make ${spaced(cubes[1].goal)}`);
  check(same(problem.referenceSolutions, [pattern.referenceSolution]), 'the reference is not that sequence');
  check(stateToString(cubes[0].start) === stateToString(cubes[1].goal), 'cube 1 does not start as the picture cube 2 must make');
}

{
  const problem = heading(FIVE_STAGES.id, 'chain');
  const references = await stageReferences(solver);
  const { start, stages } = resolveChain(problem);
  console.log(`  seed ${FIVE_STAGES.seed}; target seeds ${JSON.stringify(FIVE_STAGES.targetSeeds)}`);
  console.log(`  start: ${spaced(fiveStagesStart())}`);
  references.forEach((reference, i) => {
    console.log(`  stage ${i + 1}, ${STAGES[i].title}: ${withCount(reference)}  (${i === 0 ? `search, cap ${FIVE_STAGES.crossCap}` : 'cubejs'})`);
  });
  console.log(`  in all: ${references.reduce((sum, reference) => sum + countMoves(reference), 0)} moves`);
  check(stateToString(start) === stateToString(fiveStagesStart()), 'the problem file has another start');
  check(same(problem.referenceSolutions, references), 'the problem file has other references');
  check(same(stages.map((stage) => stage.title), STAGES.map((stage) => stage.title)), 'the stage titles differ');
  check(
    stages.every((stage, i) => same(stage.mask, STAGES[i].mask ?? stage.mask) && (STAGES[i].mask !== undefined || stage.mask.every(Boolean))),
    'the stage masks differ',
  );
}

console.log(wrong === 0 ? '\nEverything is as recorded.' : `\n${wrong} thing(s) are not as recorded.`);
process.exit(wrong === 0 ? 0 : 1);
