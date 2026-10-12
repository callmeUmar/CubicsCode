/**
 * The body of a gallery card for a problem on a puzzle of the shared core
 * (every puzzle but the 3x3): the picture that defines the problem. Like the
 * 3x3 cards, it never gives an answer away.
 *
 * It brings in the core, so ProblemCard fetches it only when such a card is shown.
 */
import { Suspense, lazy, useMemo } from 'react';
import type { CycleProblem, MatchProblem, PossibleProblem, Problem } from '../problems/types';
import { resolvePuzzleCycle, resolvePuzzleMatch, resolvePuzzlePossible } from '../problems/resolvePuzzle';
import { applyMoves, picture, solvedState } from '../core/model';
import { CardMeta } from './CardMeta';
import { CubeNet } from './CubeNet';
import './puzzle.css';

/** What a reviewer needs to check such a problem. Development builds only, like the 3x3's review details. */
const PuzzleReviewDetails = import.meta.env.DEV ? lazy(() => import('../review/PuzzleReviewDetails')) : null;

interface Props {
  problem: Problem;
  /** Show the review details (development builds only). */
  reviewing: boolean;
}

/** Read a problem's data, or say why it cannot be read: one bad problem must not take the whole gallery down. */
function read<T>(make: () => T): { readonly ok: T } | { readonly error: string } {
  try {
    return { ok: make() };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

function Unreadable({ problem, why }: { problem: Problem; why: string }) {
  return (
    <>
      <CardMeta problem={problem} summary="cannot be shown" />
      <p className="notice">This problem cannot be read: {why}</p>
    </>
  );
}

export default function PuzzleCardBody({ problem, reviewing }: Props) {
  return (
    <>
      {problem.kind === 'match' ? (
        <MatchBody problem={problem} reviewing={reviewing} />
      ) : problem.kind === 'possible' ? (
        <PossibleBody problem={problem} reviewing={reviewing} />
      ) : problem.kind === 'cycle' ? (
        <CycleBody problem={problem} reviewing={reviewing} />
      ) : (
        <Unreadable problem={problem} why={`a problem of kind "${problem.kind}" has no picture on this puzzle yet.`} />
      )}
      {/* The review details go under whatever the card shows, even when the problem itself cannot be read. */}
      {reviewing && PuzzleReviewDetails && (
        <Suspense fallback={<p className="muted">Loading review details…</p>}>
          <PuzzleReviewDetails problem={problem} />
        </Suspense>
      )}
    </>
  );
}

function MatchBody({ problem, reviewing }: { problem: MatchProblem; reviewing: boolean }) {
  const resolved = useMemo(() => read(() => resolvePuzzleMatch(problem)), [problem]);
  if ('error' in resolved) return <Unreadable problem={problem} why={resolved.error} />;
  const { context, goal, mask, held, goalIsSolved, showsTarget } = resolved.ok;
  const masked = mask.some((counts) => !counts);
  const moves = `${problem.bestKnownMoves} ${problem.bestKnownMoves === 1 ? 'move' : 'moves'}`;
  return (
    <>
      {/* A reference that is only proof the problem can be solved is not a number to show. */}
      <CardMeta problem={problem} summary={showsTarget ? `${moves}${problem.provenOptimal ? ', optimal' : ''}` : 'a full solve, no move target'} />
      {reviewing && <h3 className="card-section">Goal</h3>}
      <CubeNet size={context.size} colours={goal} mask={mask} label={`Goal for ${problem.title}, unfolded`} />
      <p className="muted caption">
        {masked && 'Grey stickers can be any colour. '}
        {goalIsSolved ? 'The goal: every face one colour.' : held === 'asShown' ? 'The cube must end up held as shown.' : 'The cube may end up held any way round.'}
      </p>
    </>
  );
}

function PossibleBody({ problem, reviewing }: { problem: PossibleProblem; reviewing: boolean }) {
  const resolved = useMemo(() => read(() => resolvePuzzlePossible(problem)), [problem]);
  if ('error' in resolved) return <Unreadable problem={problem} why={resolved.error} />;
  const { context, position } = resolved.ok;
  return (
    <>
      <CardMeta problem={problem} summary="possible or impossible?" />
      {reviewing && <h3 className="card-section">Position</h3>}
      <CubeNet size={context.size} colours={position} label={`The position of ${problem.title}, unfolded`} />
      <p className="muted caption">Can a solved {context.puzzle.name} be turned into this?</p>
    </>
  );
}

function CycleBody({ problem, reviewing }: { problem: CycleProblem; reviewing: boolean }) {
  const resolved = useMemo(
    () =>
      read(() => {
        const { context, sequence } = resolvePuzzleCycle(problem);
        const { puzzle } = context;
        return { context, text: context.notation.format(sequence), after: picture(puzzle, applyMoves(puzzle, solvedState(puzzle), sequence)) };
      }),
    [problem],
  );
  if ('error' in resolved) return <Unreadable problem={problem} why={resolved.error} />;
  const { context, text, after } = resolved.ok;
  const { name } = context.puzzle;
  return (
    <>
      <CardMeta problem={problem} summary="how many repeats?" />
      <p className="moves card-sequence">{text}</p>
      {reviewing && <h3 className="card-section">After one go</h3>}
      <CubeNet size={context.size} colours={after} label={`A solved ${name} after ${text}`} />
      <p className="muted caption">A solved {name} after the sequence has been done once.</p>
    </>
  );
}
