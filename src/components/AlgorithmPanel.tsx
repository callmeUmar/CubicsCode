import { useEffect, useRef, useState } from 'react';
import { formatMove, formatMoves, simplifyMoves, type Move } from '../engine';
import type { SessionState } from '../session/session';

interface Props {
  session: SessionState;
  /** Whether this solve's algorithm has already been saved. */
  saved: boolean;
  onReplay(moves: readonly Move[]): void;
  /** Keep the algorithm in the problem's saved list. Leave it out where there is nowhere to save to. */
  onSave?(rawMoves: string, simplifiedMoves: string): void;
  /** For a problem with several stages: their titles. The turns are then also listed stage by stage. */
  stageTitles?: readonly string[];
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
export function AlgorithmPanel({ session, saved, onReplay, onSave, stageTitles = [] }: Props) {
  const [simplified, setSimplified] = useState(false);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(copyTimer.current), []);

  const raw = session.moves.map((m) => m.move);
  const simple = simplifyMoves(raw);
  const shown = simplified ? simple : raw;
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
    setCopyState((await copyText(formatMoves(shown))) ? 'copied' : 'failed');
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
      <p className="moves replay" aria-label={simplified ? 'Your moves, simplified' : 'Your moves'}>
        {shown.map((move, i) => (
          <span
            key={i}
            className={replayingOwn && i < played ? 'played' : undefined}
            aria-current={replayingOwn && i === played - 1 ? 'step' : undefined}
          >
            {formatMove(move)}
          </span>
        ))}
      </p>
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
        <button type="button" className="button small" disabled={busy} onClick={() => onReplay(shown)}>
          {busy && replayingOwn ? 'Replaying…' : 'Replay on cube'}
        </button>
        {onSave && (
          <button
            type="button"
            className="button small"
            disabled={saved}
            onClick={() => onSave(formatMoves(raw), formatMoves(simple))}
          >
            {saved ? 'Saved' : 'Save'}
          </button>
        )}
      </div>
    </div>
  );
}
