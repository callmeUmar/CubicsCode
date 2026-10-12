/**
 * The sandbox: a page for trying any puzzle of the shared core by hand.
 * Development builds only (see App.tsx); none of this is in a production build.
 *
 *   /sandbox?puzzle=4x4
 *
 * Everything on it is made from the puzzle itself: the move buttons from its
 * axes and layers, the notation from its notation, the scramble from its group
 * toolkit, the solution from its solver.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Puzzle3D, type Puzzle3DHandle, type PuzzleTransition } from '../components/Puzzle3D';
import { allMoves, isWholeTurn } from '../core/frame';
import { isReachable, randomState } from '../core/group/toolkit';
import { countMoves } from '../core/metric';
import type { PuzzleMove } from '../core/frame';
import { applyMove, applyMoves, isSolved, picture, solvedState, type PuzzleState } from '../core/model';
import { CUBE_IDS, isCubeId, loadPuzzleKit, type PuzzleKit } from '../puzzles/kits';
import type { Solution } from '../solvers/service';
import './sandbox.css';

const AMOUNTS = [
  { turns: 1, label: 'clockwise' },
  { turns: -1, label: 'counter-clockwise' },
  { turns: 2, label: 'half turn' },
] as const;

interface Session {
  readonly state: PuzzleState;
  readonly transition: PuzzleTransition;
  /** Moves made since the last reset or scramble. */
  readonly made: readonly PuzzleMove[];
}

/** The picture of a state as text: each face's rows, faces side by side. */
function pictureText(kit: PuzzleKit, state: PuzzleState): string {
  const { puzzle } = kit;
  const shown = picture(puzzle, state);
  const faces = [...new Set(puzzle.sites.map((site) => site.face))];
  const perFace = shown.length / faces.length;
  const side = Math.round(Math.sqrt(perFace));
  const rows: string[] = [faces.map((face) => face.padEnd(side + 1)).join('')];
  for (let row = 0; row < side; row++) {
    rows.push(faces.map((_, f) => shown.slice(f * perFace + row * side, f * perFace + (row + 1) * side).join('') + ' ').join(''));
  }
  return rows.join('\n');
}

function Sandbox({ kit }: { kit: PuzzleKit }) {
  const { puzzle, notation, look } = kit;
  const fresh = useCallback((state: PuzzleState, seq: number): Session => ({ state, transition: { kind: 'jump', seq }, made: [] }), []);
  const [session, setSession] = useState<Session>(() => fresh(solvedState(puzzle), 0));
  const [amount, setAmount] = useState<number>(1);
  const [typed, setTyped] = useState('');
  const [message, setMessage] = useState('');
  const [solution, setSolution] = useState<Solution | null>(null);
  const [solving, setSolving] = useState(false);
  const [frames, setFrames] = useState('');
  const view = useRef<Puzzle3DHandle>(null);

  /** Make moves on the puzzle and animate them. */
  const play = useCallback(
    (moves: readonly PuzzleMove[]) => {
      if (moves.length === 0) return;
      setSession((current) => ({
        state: applyMoves(puzzle, current.state, moves),
        transition: { kind: 'moves', seq: current.transition.seq + 1, from: current.state, moves },
        made: [...current.made, ...moves],
      }));
    },
    [puzzle],
  );

  /** A layer was dragged round in the view, which shows it already. */
  const dragged = useCallback(
    (move: PuzzleMove) => {
      setSession((current) => ({
        state: applyMove(puzzle, current.state, move),
        transition: { kind: 'dragged', seq: current.transition.seq + 1 },
        made: [...current.made, move],
      }));
    },
    [puzzle],
  );

  const jump = (state: PuzzleState) => {
    setSolution(null);
    setMessage('');
    setSession((current) => fresh(state, current.transition.seq + 1));
  };

  // One button per block of layers, named by the notation; the amount is chosen separately. The blocks nearest
  // the positive end of each axis come first (R, Rw, ... before L).
  const buttons = useMemo(
    () =>
      puzzle.axes.map((axis) => ({
        axis: axis.name,
        blocks: allMoves(puzzle)
          .filter((move) => move.axis === axis.index && move.turns === 1)
          .sort((a, b) => b.to - a.to || b.from - a.from),
      })),
    [puzzle],
  );
  /**
   * A block turned by the chosen amount. "Clockwise" is as the notation means it: seen from the face the block
   * is named from, so the button for the left face says L and turns it the way L does.
   */
  const withAmount = (block: PuzzleMove): PuzzleMove => {
    const order = puzzle.axes[block.axis].order;
    if (amount === 2) return { ...block, turns: 2 };
    const plain = [1, order - 1].find((turns) => !notation.formatMove({ ...block, turns }).endsWith("'")) ?? 1;
    return { ...block, turns: amount === 1 ? plain : order - plain };
  };

  const applyTyped = () => {
    try {
      play(notation.parse(typed));
      setMessage('');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    }
  };

  const solve = async () => {
    setSolving(true);
    setMessage('');
    try {
      const { solveInWorker } = await import('../solvers/browser');
      setSolution(await solveInWorker(puzzle.id, session.state));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSolving(false);
    }
  };

  const readFrames = () => {
    const stats = view.current?.frameStats();
    const draw = view.current?.drawInfo();
    if (!stats || !draw) return;
    setFrames(
      stats.frames === 0
        ? 'No frames counted yet: turn or drag something first.'
        : `${stats.frames} frames while moving: median ${stats.medianMs.toFixed(1)} ms (${(1000 / stats.medianMs).toFixed(0)} fps), longest ${stats.longestMs.toFixed(1)} ms. ` +
            `${draw.calls} draw calls, ${draw.triangles} triangles.`,
    );
  };

  // For checking and measuring from a script: the same numbers, without the page.
  const latest = useRef(session);
  latest.current = session;
  useEffect(() => {
    const hook = {
      frameStats: () => view.current?.frameStats(),
      resetFrameStats: () => view.current?.resetFrameStats(),
      drawInfo: () => view.current?.drawInfo(),
      /** True once the view has caught up with the page's state. */
      inSync: () => view.current?.shows(latest.current.state) ?? false,
      made: () => notation.format(latest.current.made),
      siteOnScreen: (site: number) => view.current?.siteOnScreen(site),
    };
    (window as unknown as { __sandbox?: typeof hook }).__sandbox = hook;
    return () => {
      delete (window as unknown as { __sandbox?: typeof hook }).__sandbox;
    };
  }, [notation]);

  const solved = isSolved(puzzle, session.state);
  const poses = Array.from({ length: session.state.length }, (_, piece) => session.state[piece]);

  return (
    <div className="sandbox-layout">
      <section className="panel" aria-label="Puzzle">
        <div className="stage">
          <Puzzle3D ref={view} puzzle={puzzle} look={look} state={session.state} transition={session.transition} onMove={dragged} />
          <button type="button" className="button small reset-view" onClick={() => view.current?.resetView()}>
            Reset view
          </button>
          <p className="stage-tip muted">Drag a piece to turn its layer. Drag the background to look around.</p>
        </div>

        <h2>State</h2>
        <p role="status" data-testid="sandbox-status">
          {solved ? 'Solved' : 'Not solved'}. {countMoves(puzzle, session.made)} moves made ({session.made.length} turns).{' '}
          {isReachable(kit.toolkit(), session.state) ? 'Reachable.' : 'NOT reachable.'}
        </p>
        <pre className="sandbox-readout" aria-label="What each face shows" data-testid="sandbox-picture">
          {pictureText(kit, session.state)}
        </pre>
        <pre className="sandbox-readout" aria-label="The pose of every piece">
          {`${puzzle.pieces.length} pieces, ${puzzle.orbits.length} orbits, ${puzzle.rotations.size} rotations\nposes: ${poses.join(' ')}`}
        </pre>
        <div className="sandbox-row">
          <button type="button" className="button small" onClick={readFrames}>
            Read frame times
          </button>
          <button
            type="button"
            className="button small"
            onClick={() => {
              view.current?.resetFrameStats();
              setFrames('');
            }}
          >
            Clear them
          </button>
          <span className="muted" data-testid="sandbox-frames">
            {frames}
          </span>
        </div>
      </section>

      <section className="panel" aria-label="Controls">
        <h2>Moves</h2>
        <div className="sandbox-row" role="radiogroup" aria-label="How far a button turns">
          {AMOUNTS.map((option) => (
            <label key={option.turns}>
              <input type="radio" name="amount" checked={amount === option.turns} onChange={() => setAmount(option.turns)} /> {option.label}
            </label>
          ))}
        </div>
        {buttons.map(({ axis, blocks }) => (
          <div key={axis} className="sandbox-moves" role="group" aria-label={`Layers of the ${axis} axis`}>
            {blocks.map((block) => {
              const move = withAmount(block);
              const name = notation.formatMove(move);
              return (
                <button key={`${block.from}-${block.to}`} type="button" className="button" onClick={() => play([move])} title={isWholeTurn(puzzle, block) ? 'Turns the whole puzzle: counts 0' : undefined}>
                  {name}
                </button>
              );
            })}
          </div>
        ))}

        <h2>Notation</h2>
        <form
          className="sandbox-row"
          onSubmit={(event) => {
            event.preventDefault();
            applyTyped();
          }}
        >
          <input type="text" value={typed} onChange={(event) => setTyped(event.target.value)} placeholder="R U' Fw2 2R x" aria-label="Moves in notation" spellCheck={false} />
          <button type="submit" className="button">
            Apply
          </button>
        </form>

        <h2>Whole puzzle</h2>
        <div className="sandbox-row">
          <button type="button" className="button" onClick={() => jump(randomState(kit.toolkit(), Math.random))}>
            Scramble (random state)
          </button>
          <button type="button" className="button" onClick={() => jump(solvedState(puzzle))}>
            Reset
          </button>
          <button type="button" className="button primary" onClick={() => void solve()} disabled={solving || solved}>
            {solving ? 'Solving…' : 'Solve'}
          </button>
        </div>
        {message && (
          <p className="notice" role="alert">
            {message}
          </p>
        )}
        {solution && (
          <div role="status" data-testid="sandbox-solution">
            <p>
              Solver label: <strong>{solution.label}</strong>. {countMoves(puzzle, solution.moves)} moves, found in {solution.ms.toFixed(0)} ms off the main thread.
            </p>
            <p className="muted">{solution.method}</p>
            <p className="moves sandbox-solution">{notation.format(solution.moves)}</p>
            <div className="sandbox-row">
              <button
                type="button"
                className="button"
                onClick={() => {
                  play(solution.moves);
                  setSolution(null);
                }}
              >
                Play it
              </button>
              <button
                type="button"
                className="button"
                onClick={() => {
                  const end = applyMoves(puzzle, session.state, solution.moves);
                  const made = [...session.made, ...solution.moves];
                  setSolution(null);
                  setSession((current) => ({ state: end, transition: { kind: 'jump', seq: current.transition.seq + 1 }, made }));
                }}
              >
                Jump to its end
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default function SandboxPage() {
  const [params, setParams] = useSearchParams();
  const wanted = params.get('puzzle') ?? '3x3';
  const [kit, setKit] = useState<PuzzleKit | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    let current = true;
    setKit(null);
    setProblem('');
    loadPuzzleKit(wanted).then(
      (loaded) => current && setKit(loaded),
      (error: unknown) => current && setProblem(error instanceof Error ? error.message : String(error)),
    );
    return () => {
      current = false;
    };
  }, [wanted]);

  return (
    <div className="page">
      <h1>Sandbox</h1>
      <p className="muted">Development builds only. Any puzzle of the shared core, to turn by hand.</p>
      <div className="sandbox-row">
        <label>
          Puzzle{' '}
          <select value={isCubeId(wanted) ? wanted : ''} onChange={(event) => setParams({ puzzle: event.target.value })}>
            {!isCubeId(wanted) && <option value="">(unknown)</option>}
            {CUBE_IDS.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
      </div>
      {problem && (
        <p className="notice" role="alert">
          {problem}
        </p>
      )}
      {!kit && !problem && <p className="muted">Loading the {wanted}…</p>}
      {/* Keyed so that a different puzzle starts from scratch. */}
      {kit && <Sandbox key={kit.puzzle.id} kit={kit} />}
    </div>
  );
}
