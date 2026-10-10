import { useEffect, useRef, useState } from 'react';
import { formatMove, formatMoves, simplifyMoves, type Move } from '../engine';
import type { SessionState } from '../session/session';

interface Props {
  session: SessionState;
  /** Whether this solve's algorithm has already been saved. */
  saved: boolean;
  /** Play moves on the cube. With independent moves, `targets` says which cube each one is for. */
  onReplay(moves: readonly Move[], targets?: readonly number[]): void;
  /** Keep the algorithm in the problem's saved list. Leave it out where there is nowhere to save to. */
  onSave?(rawMoves: string, simplifiedMoves: string): void;
  /** For a problem with several stages: their titles. The turns are then also listed stage by stage. */
  stageTitles?: readonly string[];
  /** For cubes with their own moves: their names. The turns are then listed cube by cube. */
  cubeLabels?: readonly string[];
}

/** Copy text to the clipboard. Resolves to false if the browser will not allow it. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // The clipboard API is missing on pages not served over https (for example
    // the dev server opened from a phone), so fall back to the older way.
    return copyWithSelection(text);
  }
}

function copyWithSelection(text: string): boolean {
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.appendChild(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
  }
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * The user's own moves after a solve: every turn as it was made, or the same
 * sequence simplified, with buttons to copy it, replay it on the cube and save it.
 */
export function AlgorithmPanel({ session, saved, onReplay, onSave, stageTitles = [], cubeLabels = [] }: Props) {
  const [simplified, setSimplified] = useState(false);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(copyTimer.current), []);

  // With independent moves the turns are sorted by cube: each cube's own turns, in the order they
  // were made on it. Otherwise there is one list, in the order the turns were made.
  const byCube = cubeLabels.length > 1 && session.moves.some((timed) => timed.cube !== undefined);
  const groups = (byCube ? cubeLabels : [null]).map((label, cube) => {
    const turns = (byCube ? session.moves.filter((timed) => timed.cube === cube) : session.moves).map((timed) => timed.move);
    return { label, cube, raw: turns, simple: simplifyMoves(turns) };
  });
  const shownGroups = groups.map((group) => ({ ...group, moves: simplified ? group.simple : group.raw }));
  const raw = groups.flatMap((group) => group.raw);
  const simple = groups.flatMap((group) => group.simple);
  const shown = shownGroups.flatMap((group) => group.moves);
  const targets = byCube ? shownGroups.flatMap((group) => group.moves.map(() => group.cube)) : undefined;
  const asText = (lists: typeof shownGroups | { label: string | null; moves: readonly Move[] }[]) =>
    lists.map((group) => (group.label ? `${group.label}: ${formatMoves(group.moves)}` : formatMoves(group.moves))).join('\n');
  const counted = session.result?.moves ?? 0;

  const replayingOwn = session.replay?.source === 'own';
  const busy = session.status === 'replaying';
  const played = replayingOwn ? session.replay!.index : 0;

  let summary: string;
  if (simplified) {
    summary =
      simple.length === raw.length
        ? `Simplified: ${plural(simple.length, 'move')}. Nothing could be merged or cancelled.`
        : `Simplified: ${plural(simple.length, 'move')}, from ${plural(raw.length, 'turn')}.`;
  } else {
    summary =
      raw.length === counted
        ? `Every turn you made: ${plural(raw.length, 'move')}.`
        : `Every turn you made: ${plural(raw.length, 'turn')}, counted as ${plural(counted, 'move')}.`;
  }

  const copy = async () => {
    setCopyState((await copyText(asText(shownGroups))) ? 'copied' : 'failed');
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopyState('idle'), 2000);
  };

  const toggleSimplified = () => {
    setSimplified(!simplified);
    // "Copied" referred to the other version.
    setCopyState('idle');
  };

  return (
    <div className="algorithm" id="algorithm-panel" role="region" aria-labelledby="algorithm-heading">
      <h3 id="algorithm-heading">Your algorithm</h3>
      <p className="muted">{summary}</p>
      {shownGroups.map((group, g) => {
        // Where this group's moves begin in the whole list, for marking what a replay has played.
        const offset = shownGroups.slice(0, g).reduce((sum, earlier) => sum + earlier.moves.length, 0);
        const what = simplified ? 'Your moves, simplified' : 'Your moves';
        return (
          <p key={g} className="moves replay" aria-label={group.label ? `${what}, ${group.label}` : what}>
            {group.label && <span className="reference-label">{group.label}</span>}
            {group.moves.map((move, i) => (
              <span
                key={i}
                className={replayingOwn && offset + i < played ? 'played' : undefined}
                aria-current={replayingOwn && offset + i === played - 1 ? 'step' : undefined}
              >
                {formatMove(move)}
              </span>
            ))}
            {group.label && group.moves.length === 0 && <span className="muted">no turns</span>}
          </p>
        );
      })}
      {stageTitles.length > 1 && (
        <ol className="by-stage" aria-label="Every turn you made, stage by stage">
          {stageTitles.map((title, stage) => {
            const turns = session.moves.filter((timed) => timed.stage === stage).map((timed) => timed.move);
            return (
              <li key={stage}>
                <span className="reference-label">
                  Stage {stage + 1}: {title}
                </span>
                <span className="moves">{turns.length > 0 ? formatMoves(turns) : 'no turns'}</span>
                <span className="muted">{plural(turns.length, 'turn')}</span>
              </li>
            );
          })}
        </ol>
      )}
      <div className="button-row">
        <button
          type="button"
          className="button small"
          aria-pressed={simplified}
          disabled={busy}
          onClick={toggleSimplified}
        >
          {simplified ? 'Show every turn' : 'Simplify'}
        </button>
        <button type="button" className="button small" onClick={copy}>
          {copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Copy failed' : 'Copy'}
        </button>
        <button type="button" className="button small" disabled={busy} onClick={() => onReplay(shown, targets)}>
          {busy && replayingOwn ? 'Replaying…' : 'Replay on cube'}
        </button>
        {onSave && (
          <button
            type="button"
            className="button small"
            disabled={saved}
            onClick={() => onSave(asText(groups.map((g) => ({ label: g.label, moves: g.raw }))), asText(groups.map((g) => ({ label: g.label, moves: g.simple }))))}
          >
            {saved ? 'Saved' : 'Save'}
          </button>
        )}
      </div>
    </div>
  );
}
