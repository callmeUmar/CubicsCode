/**
 * Replaying saved hand data through the detector, as the lab page runs it
 * (pipeline.ts: smoothing, both hands' grips, the roll), and scoring what it
 * makes against what was asked. Pure; `npm run hands:eval` (scripts/
 * hands-eval.ts) reads the files and prints the report.
 *
 * Two kinds of file:
 *  - a guided session (recordingSession.ts): each clip is scored from its ask
 *    to its end. A layer-turn clip is a hit if its move is made in it, missed
 *    if nothing is, the wrong way if only other moves are; every move nobody
 *    asked for (beyond the asked one in a clip, or any in a "not a twist"
 *    minute) is a false move.
 *  - a 30-second recording or fixture (recorder.ts): its moves, against its
 *    `expected` moves if it has them.
 */
import { LAYER_GRIP, TWIST, type GripSettings, type TwistSettings } from './config';
import { calibratedGrip, calibratedLayerGrip } from './calibration';
import { DEFAULT_FEEL, type Feel } from './feel';
import { LEFT_HANDED, RIGHT_HANDED, START, stepHands, type HandsState } from './pipeline';
import { IDENTITY } from './quat';
import type { HandsRecording } from './recorder';
import { CLIP_LABELS, clipFrames, isTwistLabel, type ClipLabel, type SessionFile } from './recordingSession';
import { TOO_SLOW } from './twist';
import type { HandsFrame } from './types';

/** A gap this long between frames (a pause, a dropped clip) starts everything afresh, as turning the camera off and on would. */
export const GAP_MS = 500;

export type MadeMove = 'R' | "R'" | 'R2';

export interface Made {
  readonly t: number;
  readonly move: MadeMove;
}

/** What to replay with. */
export interface Settings {
  readonly twist: TwistSettings;
  readonly grip: GripSettings;
  readonly layerGrip: GripSettings;
  readonly swapped: boolean;
  readonly smooth: boolean;
  readonly feel: Feel;
}

export const DEFAULT_SETTINGS: Settings = { twist: TWIST, grip: calibratedGrip(null), layerGrip: LAYER_GRIP, swapped: false, smooth: true, feel: DEFAULT_FEEL };

/**
 * The settings for a session: the detector's defaults now, with the session's own calibration of the grips and its hands
 * (as the page would run today); or, with `recorded`, exactly what the detector had while it was recorded.
 */
export function sessionSettings(file: SessionFile, recorded = false): Settings {
  const s = file.settings;
  if (recorded) return { twist: s.twist, grip: s.grip, layerGrip: s.layerGrip, swapped: s.swapped, smooth: s.smooth, feel: s.feel };
  return { ...DEFAULT_SETTINGS, grip: calibratedGrip(s.calibration), layerGrip: calibratedLayerGrip(s.calibration), swapped: s.swapped, smooth: s.smooth, feel: s.feel };
}

export interface Replayed {
  /** Moves made, a half turn replacing the move it doubled. */
  readonly made: readonly Made[];
  /** When a roll was too slow to count (the page's hint). */
  readonly slow: readonly number[];
}

/** Frames, in order, through the detector. */
export function replay(frames: Iterable<HandsFrame>, settings: Settings = DEFAULT_SETTINGS): Replayed {
  let state: HandsState = START;
  let lastT = -Infinity;
  const made: Made[] = [];
  const slow: number[] = [];
  for (const frame of frames) {
    if (frame.t - lastT > GAP_MS) state = START;
    lastT = frame.t;
    const stepped = stepHands(state, frame, {
      smooth: settings.smooth,
      feel: settings.feel,
      camera: IDENTITY,
      roles: settings.swapped ? LEFT_HANDED : RIGHT_HANDED,
      twist: settings.twist,
      grip: settings.grip,
      layerGrip: settings.layerGrip,
    });
    state = stepped.state;
    const outcome = stepped.outcome;
    if (outcome?.move && outcome.double && made.length > 0) made[made.length - 1] = { t: made[made.length - 1].t, move: 'R2' };
    else if (outcome?.move) made.push({ t: frame.t, move: outcome.move });
    else if (outcome?.reason === TOO_SLOW) slow.push(frame.t);
  }
  return { made, slow };
}

/** One label's results. */
export interface LabelScore {
  readonly label: ClipLabel;
  clips: number;
  /** The asked move made, and nothing else. */
  hits: number;
  /** The asked move made, with other moves besides. */
  hitsWithExtra: number;
  missed: number;
  wrongWay: number;
  /** Moves nobody asked for. */
  falseMoves: number;
  /** Rolls too slow to count (the page's hint). */
  slowHints: number;
  /** For "not a twist": how long, in minutes. */
  minutes: number;
}

export interface ClipResult {
  readonly label: ClipLabel;
  readonly n: number;
  readonly moves: readonly MadeMove[];
  readonly slowHints: number;
}

export interface SessionReport {
  readonly session: number;
  readonly finished: boolean;
  readonly labels: readonly LabelScore[];
  readonly total: { readonly twistClips: number; readonly hits: number; readonly missed: number; readonly wrongWay: number; readonly falseMoves: number; readonly minutes: number; readonly falseInMinutes: number };
  readonly clips: readonly ClipResult[];
}

/** A whole session through the detector, scored clip by clip. */
export function evaluateSession(file: SessionFile, settings: Settings = sessionSettings(file)): SessionReport {
  const frames = file.clips.flatMap(clipFrames);
  const { made, slow } = replay(frames, settings);
  const rows = new Map<ClipLabel, LabelScore>();
  for (const label of CLIP_LABELS) rows.set(label, { label, clips: 0, hits: 0, hitsWithExtra: 0, missed: 0, wrongWay: 0, falseMoves: 0, slowHints: 0, minutes: 0 });
  const clips: ClipResult[] = [];
  // A clip ends on the frame the next one's ask comes up on: a move or hint on that frame is counted once, in the earlier.
  const counted = new Set<number>();
  const within = (t: number, clip: (typeof file.clips)[number]) => t >= clip.readyAt && t <= clip.endAt;
  for (const clip of file.clips) {
    const inside = made.filter((m, i) => within(m.t, clip) && !counted.has(i) && counted.add(i)).map((m) => m.move);
    const slowHints = slow.filter((t, i) => within(t, clip) && !counted.has(-1 - i) && counted.add(-1 - i)).length;
    const row = rows.get(clip.label)!;
    row.clips++;
    row.slowHints += slowHints;
    if (isTwistLabel(clip.label)) {
      const asked = inside.filter((m) => m === clip.label).length;
      if (asked > 0) {
        if (inside.length === 1) row.hits++;
        else row.hitsWithExtra++;
        row.falseMoves += inside.length - 1;
      } else if (inside.length === 0) row.missed++;
      else {
        row.wrongWay++;
        row.falseMoves += inside.length;
      }
    } else {
      row.minutes += (clip.endAt - clip.readyAt) / 60_000;
      row.falseMoves += inside.length;
    }
    clips.push({ label: clip.label, n: clip.n, moves: inside, slowHints });
  }
  const labels = [...rows.values()].filter((row) => row.clips > 0);
  const twists = labels.filter((row) => isTwistLabel(row.label));
  const others = labels.filter((row) => !isTwistLabel(row.label));
  const sum = (list: readonly LabelScore[], key: keyof Omit<LabelScore, 'label'>) => list.reduce((a, row) => a + row[key], 0);
  return {
    session: file.session,
    finished: file.finished,
    labels,
    total: {
      twistClips: sum(twists, 'clips'),
      hits: sum(twists, 'hits') + sum(twists, 'hitsWithExtra'),
      missed: sum(twists, 'missed'),
      wrongWay: sum(twists, 'wrongWay'),
      falseMoves: sum(labels, 'falseMoves'),
      minutes: sum(others, 'minutes'),
      falseInMinutes: sum(others, 'falseMoves'),
    },
    clips,
  };
}

export interface RecordingReport {
  readonly moves: readonly MadeMove[];
  readonly slowHints: number;
  readonly expected: readonly string[] | null;
  /** Whether the moves are the expected ones (null: the file says nothing). */
  readonly asExpected: boolean | null;
  readonly seconds: number;
}

/** A 30-second recording (or a recorded fixture) through the detector. */
export function evaluateRecording(recording: HandsRecording, settings: Settings = DEFAULT_SETTINGS): RecordingReport {
  const { made, slow } = replay(recording.frames, settings);
  const moves = made.map((m) => m.move);
  const expected = recording.expected ?? null;
  const frames = recording.frames;
  return {
    moves,
    slowHints: slow.length,
    expected,
    asExpected: expected ? moves.join(' ') === expected.join(' ') : null,
    seconds: frames.length < 2 ? 0 : (frames[frames.length - 1].t - frames[0].t) / 1000,
  };
}
