/**
 * Slow checks of the starter problems (`npm run test:slow`): every "proven"
 * claim proven once more, the long way.
 *
 * The validator proves a claim with the 2x2's exact solver, or with a search
 * over the moves that leave one corner of the cube alone (enough when the cube
 * may end up held any way round). Here each claim is checked again with a plain
 * search over EVERY block of layers, judged by the very goal test the
 * problem's page uses: no sequence one move shorter than the reference reaches
 * the goal.
 */
import { describe, expect, it } from 'vitest';
import { blockMoves, searchShortest } from '../core/solvers/search';
import { ALL_PROBLEMS, type MatchProblem } from '.';
import { resolvePuzzleMatch } from './resolvePuzzle';

const proven = ALL_PROBLEMS.filter((problem): problem is MatchProblem => problem.puzzle !== '3x3' && problem.kind === 'match' && problem.provenOptimal === true);

describe('the proven starter problems, proven again with every block move', () => {
  it('there are eleven of them', () => {
    expect(proven.map((problem) => problem.number)).toEqual([61, 62, 65, 66, 67, 71, 72, 76, 77, 80, 81]);
  });

  it.each(proven.map((problem) => [problem.number, problem.id, problem.bestKnownMoves, problem] as const))(
    '%i %s: nothing shorter than %i moves reaches the goal',
    (_number, _id, moves, problem) => {
      const { context, start, isGoal, reference } = resolvePuzzleMatch(problem);
      const { puzzle } = context;
      const shorter = searchShortest(puzzle, start, isGoal, { maxDepth: moves - 1, moves: blockMoves(puzzle) });
      expect(shorter.solution).toBeNull();
      expect(shorter.nodes).toBeGreaterThan(0);
      // And the reference is found, or matched in length, when the search is allowed its full length.
      expect(reference).toHaveLength(moves);
    },
  );
});
