/**
 * `npm run hands:eval -- <file> [<file> ...]`: replays saved hand data from
 * /lab/hands through the layer-turn detector and reports what it made (see
 * src/handmode/evaluate.ts and the README, "Hand mode: replaying recorded
 * hands").
 *
 *   --recorded   replay a session with the settings it was recorded with,
 *                instead of the detector's defaults now
 *   --clips      list every clip's moves as well
 *
 * Both kinds of file are read: a guided session (hands-session-N-….json) and
 * a 30-second recording or fixture (hands-….json, fixtures/*.json made from
 * one). The files stay where they are; nothing is written.
 */
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { evaluateRecording, evaluateSession, sessionSettings, type LabelScore } from '../src/handmode/evaluate';
import type { HandsRecording } from '../src/handmode/recorder';
import { SESSION_FORMAT, isTwistLabel, parseSession } from '../src/handmode/recordingSession';

const args = process.argv.slice(2);
const recorded = args.includes('--recorded');
const listClips = args.includes('--clips');
const files = args.filter((a) => !a.startsWith('--'));
if (files.length === 0) {
  console.error('Usage: npm run hands:eval -- [--recorded] [--clips] <file> [<file> ...]');
  process.exit(2);
}

const NAMES: Record<string, string> = { grip: 'not a twist: adjusting the grip', move: 'not a twist: moving the hand', rest: 'not a twist: resting', flick: 'not a twist: flicks' };
const pad = (s: string | number, n: number) => String(s).padEnd(n);
const padStart = (s: string | number, n: number) => String(s).padStart(n);

function row(score: LabelScore): string {
  const name = pad(NAMES[score.label] ?? score.label, 34);
  if (isTwistLabel(score.label)) {
    return `  ${name}${padStart(score.clips, 6)}${padStart(score.hits + score.hitsWithExtra, 6)}${padStart(score.missed, 8)}${padStart(score.wrongWay, 11)}${padStart(score.falseMoves, 13)}${padStart(score.slowHints, 12)}`;
  }
  return `  ${name}${padStart(`${score.minutes.toFixed(1)} min`, 6)}${padStart('', 6)}${padStart('', 8)}${padStart('', 11)}${padStart(score.falseMoves, 13)}${padStart(score.slowHints, 12)}`;
}

let failed = false;
for (const path of files) {
  let text: string;
  try {
    text = readFileSync(path, 'utf8');
  } catch (error) {
    console.error(`${path}: cannot be read (${error instanceof Error ? error.message : String(error)})`);
    failed = true;
    continue;
  }
  const format = (() => {
    try {
      return (JSON.parse(text) as { format?: string }).format;
    } catch {
      return undefined;
    }
  })();
  console.log(`\n${basename(path)}`);
  if (format === SESSION_FORMAT) {
    const file = parseSession(text);
    const report = evaluateSession(file, sessionSettings(file, recorded));
    console.log(`  Session ${file.session}, ${file.clips.length} clips${file.finished ? '' : ' (stopped before the end)'}; ${recorded ? 'the settings it was recorded with' : "the detector's defaults now"}.`);
    console.log(`  ${pad('', 34)}${padStart('clips', 6)}${padStart('hits', 6)}${padStart('missed', 8)}${padStart('wrong way', 11)}${padStart('false moves', 13)}${padStart('"quicker"', 12)}`);
    for (const score of report.labels) console.log(row(score));
    const t = report.total;
    console.log(
      `  In all: ${t.hits} of ${t.twistClips} layer turns made (${t.missed} missed, ${t.wrongWay} the wrong way); ${t.falseMoves} false moves, ${t.falseInMinutes} of them in ${t.minutes.toFixed(1)} minutes of no layer turns.`,
    );
    if (listClips) for (const clip of report.clips) console.log(`    ${clip.label} #${clip.n}: ${clip.moves.join(' ') || '–'}${clip.slowHints ? ` (${clip.slowHints}× "twist a little quicker")` : ''}`);
  } else if (format === 'cubecode-hands-1') {
    const report = evaluateRecording(JSON.parse(text) as HandsRecording);
    const verdict = report.asExpected === null ? '' : report.asExpected ? ' – as expected' : ` – expected ${report.expected!.join(' ') || 'none'}`;
    console.log(`  ${report.seconds.toFixed(1)} s: ${report.moves.join(' ') || 'no moves'}${verdict}${report.slowHints ? `; ${report.slowHints}× "twist a little quicker"` : ''}`);
    if (report.asExpected === false) failed = true;
  } else {
    console.error(`  not a hand recording (no "format" of ${SESSION_FORMAT} or cubecode-hands-1)`);
    failed = true;
  }
}
process.exit(failed ? 1 : 0);
