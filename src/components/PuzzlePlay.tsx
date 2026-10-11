/**
 * The parts a page needs to let a puzzle of the shared core be played: the 3D
 * view, the ways to enter a turn, and the panel shown once the goal is reached.
 * The MIX page and the problem page for these puzzles are both made of them.
 *
 * This file brings in the core and three.js, so it is only ever loaded with a
 * page that plays such a puzzle.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { type PuzzleMove } from '../core/frame';
import { simplifyMoves } from '../core/metric';
import { formatMove as formatFaceTurn, type Move } from '../engine';
import type { ProblemNav } from '../pages/problemNav';
import type { PuzzleKit } from '../puzzles/kits';
import { isTurnAllowed, type PuzzleSessionState } from '../session/puzzleSession';
import { formatTime } from '../session/useCubeSession';
import { useMoveKeys } from '../session/useMoveKeys';
import { Puzzle3D, type Puzzle3DHandle } from './Puzzle3D';
import './puzzle.css';

const plural = (count: number) => `${count} ${count === 1 ? 'move' : 'moves'}`;

// --- The 3D view ---------------------------------------------------------------

interface StageProps {
  kit: PuzzleKit;
  session: Pick<PuzzleSessionState, 'state' | 'transition'>;
  /** A layer was turned by dragging. Leave it out for a puzzle that is only shown. */
  onDragged?(move: PuzzleMove): void;
  /** The puzzle cannot be turned right now (it is solved, or a replay is running). */
  locked?: boolean;
  /** Said under the puzzle in place of the usual tip. */
  tip?: string;
}

/** For checking a page from a script, in development builds: where a sticker is on the screen, and whether the view has caught up. */
interface StageHook {
  siteOnScreen(site: number): { x: number; y: number } | undefined;
  inSync(): boolean;
}

/** The puzzle in 3D, with a button that puts the view back. */
export function PuzzleStage({ kit, session, onDragged, locked = false, tip }: StageProps) {
  const view = useRef<Puzzle3DHandle>(null);
  const still = locked || !onDragged;
  const ignore = useCallback(() => undefined, []);

  // Development builds only: a production build drops this whole effect.
  const latest = useRef(session.state);
  latest.current = session.state;
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const target = window as unknown as { __puzzleStage?: StageHook };
    const hook: StageHook = { siteOnScreen: (site) => view.current?.siteOnScreen(site), inSync: () => view.current?.shows(latest.current) ?? false };
    target.__puzzleStage = hook;
    return () => {
      if (target.__puzzleStage === hook) delete target.__puzzleStage;
    };
  }, []);

  return (
    <div className="stage">
      <Puzzle3D ref={view} puzzle={kit.puzzle} look={kit.look} state={session.state} transition={session.transition} onMove={onDragged ?? ignore} locked={still} />
      <button type="button" className="button small reset-view" onClick={() => view.current?.resetView()}>
        Reset view
      </button>
      <p className="stage-tip muted">{tip ?? (still ? 'Drag to look around' : 'Drag a piece to turn its layer. Drag the background to look around.')}</p>
    </div>
  );
}

// --- Entering turns --------------------------------------------------------------

const FACES = ['U', 'D', 'L', 'R', 'F', 'B'] as const;
const FACE_SAYS: Record<string, string> = { U: 'top', D: 'bottom', L: 'left', R: 'right', F: 'front', B: 'back' };
const AMOUNTS = [
  { suffix: '', says: 'clockwise' },
  { suffix: "'", says: 'counterclockwise' },
  { suffix: '2', says: 'half turn' },
] as const;

interface InputProps {
  kit: PuzzleKit;
  disabled: boolean;
  /** The blocks of layers this problem lets you turn, each as a move by one step. Leave it out when every block may be turned. */
  allowed?: readonly PuzzleMove[] | null;
  /** The last turn that was refused, to say why nothing turned. */
  rejected?: PuzzleSessionState['rejected'];
  /** One turn by a button. */
  onMove(move: PuzzleMove): void;
  /** Several turns typed in notation. */
  onMoves(moves: readonly PuzzleMove[]): void;
}

/**
 * Buttons for the turns of the six faces (and of any other block a problem
 * names), and a box for typing any turn in notation. Buttons for blocks a
 * problem does not allow are dimmed but still respond, so pressing one explains
 * why nothing turned.
 */
export function PuzzleMoveInput({ kit, disabled, allowed, rejected, onMove, onMoves }: InputProps) {
  const { puzzle, notation } = kit;
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState('');
  const hasInnerLayers = puzzle.axes.some((axis) => axis.layerCount > 2);

  /** The plain name of each block that has buttons: the faces, then whatever else the problem allows. */
  const names = useMemo(() => {
    const extra = (allowed ?? []).map((block) => notation.formatMove(block)).map((name) => name.replace(/'$/, ''));
    return [...new Set([...FACES, ...extra])];
  }, [allowed, notation]);
  const allowedNames = allowed ? allowed.map((block) => notation.formatMove(block).replace(/'$/, '')) : null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (typed.trim() === '') return;
    try {
      onMoves(notation.parse(typed));
      setTyped('');
      setProblem('');
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <>
      <div className="move-buttons puzzle-move-buttons" role="group" aria-label="Turns" style={{ gridTemplateColumns: `repeat(${names.length}, minmax(0, 1fr))` }}>
        {AMOUNTS.flatMap(({ suffix, says }) =>
          names.map((name) => {
            const text = `${name}${suffix}`;
            const move = notation.parse(text)[0];
            const ok = isTurnAllowed(puzzle, move, allowed);
            const what = FACE_SAYS[name] ? `${FACE_SAYS[name]} face` : `the layers called ${name}`;
            return (
              <button
                key={text}
                type="button"
                className={ok ? 'move-button' : 'move-button not-allowed'}
                disabled={disabled}
                aria-disabled={ok ? undefined : true}
                onClick={() => onMove(move)}
                aria-label={`${text}: ${what}, ${says}${ok ? '' : ' (not allowed in this problem)'}`}
              >
                {text}
              </button>
            );
          }),
        )}
      </div>
      {rejected && allowedNames && (
        <p className="notice" role="status" key={rejected.seq}>
          {notation.formatMove(rejected.move)} did not turn: this problem only allows turns of {allowedNames.join(', ')}.
        </p>
      )}

      <form className="notation-form" onSubmit={submit}>
        <label htmlFor="notation-box">Or type turns</label>
        <input
          id="notation-box"
          type="text"
          value={typed}
          disabled={disabled}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          placeholder={hasInnerLayers ? "Rw U' 2F2 x" : "R U' F2 x"}
          onChange={(event) => setTyped(event.target.value)}
        />
        <button type="submit" className="button" disabled={disabled || typed.trim() === ''}>
          Turn
        </button>
      </form>
      {problem && (
        <p className="notice" role="alert">
          {problem}
        </p>
      )}
      <p className="muted caption notation-help">
        {hasInnerLayers
          ? "Rw is the right face with the layer behind it, 3Rw with two layers behind it, 2R the second layer alone. ' turns the other way, 2 is a half turn. x, y and z turn the whole puzzle and count as no moves."
          : "' turns the other way, 2 is a half turn. x, y and z turn the whole puzzle and count as no moves."}
      </p>
    </>
  );
}

/**
 * The keyboard, as on the 3x3 pages: a face letter turns that face (with
 * Shift, the other way), "2" repeats the turn just made, Backspace undoes.
 */
export function usePuzzleKeys(kit: PuzzleKit, move: (move: PuzzleMove) => void, double: () => void, undo: () => void): void {
  const { notation } = kit;
  const faceTurn = useCallback((turn: Move) => move(notation.parse(formatFaceTurn(turn))[0]), [move, notation]);
  useMoveKeys(faceTurn, double, undo);
}

// --- Once the goal is reached -------------------------------------------------------

/** What a solve is measured against: the length of a known solution, and whether nothing shorter exists. */
export interface PuzzleScoring {
  readonly bestKnownMoves: number;
  readonly provenOptimal: boolean;
}

function compare(used: number, scoring: PuzzleScoring): string {
  const best = scoring.bestKnownMoves;
  if (scoring.provenOptimal) return used === best ? 'That is the fewest moves possible.' : `${used - best} more than the fewest possible.`;
  if (used < best) return `${best - used} fewer than the best solution we know. Nicely done.`;
  if (used === best) return 'The same length as the best solution we know.';
  return `${used - best} more than the best solution we know.`;
}

interface ResultProps {
  kit: PuzzleKit;
  session: PuzzleSessionState;
  /** Leave it out where there is nothing honest to compare a solve with. */
  scoring: PuzzleScoring | null;
  /** The user's best so far, where one is kept. */
  best?: { readonly bestMoves: number };
  /** Where "Next problem" leads. Leave it out where there is no next problem. */
  nav?: ProblemNav;
  /** Buttons to add after "Try again". */
  actions?: ReactNode;
  /** The words on the button that shows a solution. */
  solutionButton: string;
  /** Play a solution on the puzzle. */
  onViewSolution(): void;
  /** Play the user's own moves on the puzzle. */
  onReplayOwn(moves: readonly PuzzleMove[]): void;
  onRetry(): void;
}

/** Shown once the puzzle meets the goal: how the solve went, and the user's own moves. */
export function PuzzleResult({ kit, session, scoring, best, nav, actions, solutionButton, onViewSolution, onReplayOwn, onRetry }: ResultProps) {
  const { puzzle, notation } = kit;
  const result = session.result;
  const panelRef = useRef<HTMLElement>(null);
  const [ownOpen, setOwnOpen] = useState(false);

  // On a small screen the turn buttons are below the puzzle, so bring the result into view.
  useEffect(() => {
    panelRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);

  const made = useMemo(() => session.moves.map((timed) => timed.move), [session.moves]);
  const tidy = useMemo(() => simplifyMoves(puzzle, made), [puzzle, made]);
  if (!result) return null;
  const replaying = session.status === 'replaying';

  return (
    <section className="result" ref={panelRef} role="status" aria-labelledby="result-heading">
      <h2 id="result-heading">Solved</h2>
      <dl className="result-stats">
        <div>
          <dt>Your moves</dt>
          <dd>{result.moves}</dd>
        </div>
        {scoring && (
          <div>
            <dt>{scoring.provenOptimal ? 'Optimal' : 'Best known'}</dt>
            <dd>{scoring.bestKnownMoves}</dd>
          </div>
        )}
        <div>
          <dt>Time</dt>
          <dd>{formatTime(result.timeMs)}</dd>
        </div>
        {best && (
          <div>
            <dt>Your best</dt>
            <dd>{best.bestMoves}</dd>
          </div>
        )}
      </dl>
      <p className="muted">{scoring ? compare(result.moves, scoring) : 'Nobody knows the fewest moves for a position like this, so there is no number to compare yours with.'}</p>

      <div className="button-row">
        <button type="button" className="button primary" aria-expanded={ownOpen} aria-controls="own-moves" onClick={() => setOwnOpen(!ownOpen)}>
          Your moves
        </button>
        <button type="button" className="button" onClick={onViewSolution} disabled={replaying}>
          {replaying && session.replay?.source === 'reference' ? 'Playing…' : solutionButton}
        </button>
        <button type="button" className="button" onClick={onRetry}>
          Try again
        </button>
        {actions}
        {nav &&
          (nav.next ? (
            <Link className="button" to={nav.next}>
              Next problem
            </Link>
          ) : (
            <Link className="button" to={nav.back.to}>
              {nav.back.label.replace(/^←\s*/, '')}
            </Link>
          ))}
      </div>

      {ownOpen && (
        <div className="algorithm" id="own-moves" role="region" aria-labelledby="own-heading">
          <h3 id="own-heading">Your moves</h3>
          <p className="muted">
            Every turn you made, in order ({made.length} {made.length === 1 ? 'turn' : 'turns'}, counted as {plural(result.moves)}):
          </p>
          <p className="moves">{notation.format(made)}</p>
          {tidy.length !== made.length && (
            <>
              <p className="muted">The same with turns of one block joined together, and turns that undo each other left out:</p>
              <p className="moves">{tidy.length === 0 ? '(nothing left)' : notation.format(tidy)}</p>
            </>
          )}
          <div className="button-row">
            <button type="button" className="button small" onClick={() => onReplayOwn(made)} disabled={replaying}>
              {replaying && session.replay?.source === 'own' ? 'Playing…' : 'Replay on the puzzle'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

interface ReplayTextProps {
  kit: PuzzleKit;
  /** The sequence being played, and how far it has got. */
  replay: NonNullable<PuzzleSessionState['replay']>;
  label: string;
}

/** A sequence that is being played on the puzzle, as text, with the moves played so far marked. */
export function ReplayText({ kit, replay, label }: ReplayTextProps) {
  return (
    <>
      {replay.moves.length > 12 && (
        <p className="muted">
          Move {Math.min(replay.index, replay.moves.length)} of {replay.moves.length}
        </p>
      )}
      <p className="moves replay" aria-label={label}>
        {replay.moves.map((move, i) => (
          <span key={i} className={i < replay.index ? 'played' : undefined} aria-current={i === replay.index - 1 ? 'step' : undefined}>
            {kit.notation.formatMove(move)}
          </span>
        ))}
      </p>
    </>
  );
}
