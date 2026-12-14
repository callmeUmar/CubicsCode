/**
 * Guided recording ("learn from real hands", step 1): the page asks for one
 * thing at a time and keeps each clip of hand data with what was asked, so
 * that the twist detector can be tuned, or trained, on the user's own hands.
 *
 *   20 R, 20 R', 10 R2   each a short clip: "get ready" (the ask comes up),
 *                        then "go" (one roll of the layer hand, and back)
 *   4 × about a minute   of hands on the cube doing anything but a layer turn:
 *                        adjusting the grip, moving the layer hand about,
 *                        resting, index-finger flicks
 *
 * Landmarks only (21 points per hand, as the tracker gave them), never an
 * image; kept in memory, and written to a file only when the user saves it.
 * Pure, apart from the session's own buffer. Time is the frames' own clock
 * (performance.now()), so the session moves on with the frames it records.
 */
import type { GripSettings, TwistSettings } from './config';
import type { Calibration } from './calibration';
import type { Feel } from './feel';
import type { HandsFrame, Point, Side, TrackedHand } from './types';

/** What a clip holds: a layer turn, or a stretch of anything but one. */
export type TwistLabel = 'R' | "R'" | 'R2';
export type OtherLabel = 'grip' | 'move' | 'rest' | 'flick';
export type ClipLabel = TwistLabel | OtherLabel;

export const TWIST_LABELS: readonly TwistLabel[] = ['R', "R'", 'R2'];
export const OTHER_LABELS: readonly OtherLabel[] = ['grip', 'move', 'rest', 'flick'];
export const CLIP_LABELS: readonly ClipLabel[] = [...TWIST_LABELS, ...OTHER_LABELS];

export const isTwistLabel = (label: ClipLabel): label is TwistLabel => (TWIST_LABELS as readonly string[]).includes(label);

/** One thing the page asks for. "Left" and "right" are for the usual roles (the page swaps them when the hands are). */
export interface SessionTask {
  readonly label: ClipLabel;
  /** Shown big. */
  readonly title: string;
  readonly ask: string;
  /** "Get ready": the ask is up, nothing yet (ms). */
  readonly readyMs: number;
  /** "Go": the clip's main part (ms). */
  readonly goMs: number;
}

/** The ask, before each layer turn (ms): long enough to read a word and get the hand ready. */
export const READY_MS = 1500;
/** One roll and back (ms). A half turn gets a little longer. */
export const TWIST_MS = 2500;
export const DOUBLE_MS = 3000;
/** Each stretch of anything but a layer turn (ms), and the time to read what it asks first. */
export const OTHER_MS = 60_000;
export const OTHER_READY_MS = 5000;
/** After starting, resuming or redoing, the hands need a moment to get back on the cube (ms). */
export const RESTART_READY_MS = 3000;
/** A layer-turn clip in which the layer hand was in view for less than this share of its "go" frames is asked for again. */
export const MIN_IN_VIEW = 0.5;

const TASKS: Readonly<Record<ClipLabel, Omit<SessionTask, 'label' | 'readyMs' | 'goMs'>>> = {
  R: { title: 'R', ask: 'Roll your right wrist once, top of the hand away from you, then back' },
  "R'": { title: "R'", ask: 'Roll your right wrist once, top of the hand towards you, then back' },
  R2: { title: 'R2', ask: 'Roll your right wrist on round, about half a turn (either way), then back' },
  grip: {
    title: 'Adjust your grip',
    ask: 'Shift your fingers on the cube, let go and take hold again, with either hand, as you would between moves. No layer turns',
  },
  move: {
    title: 'Move your right hand about',
    ask: 'Slide your right hand along the cube, lift it off and put it back, reach round to another face. No layer turns',
  },
  rest: {
    title: 'Rest',
    ask: 'Rest your hands, on the cube or lowered but still in view, relaxed, as if thinking about the next move. No layer turns',
  },
  flick: {
    title: 'Index-finger flicks',
    ask: 'Flick your right index finger across the top of the cube, again and again, without rolling the wrist',
  },
};

/** How many of each are asked for. */
export const SESSION_COUNTS: Readonly<Record<ClipLabel, number>> = { R: 20, "R'": 20, R2: 10, grip: 1, move: 1, rest: 1, flick: 1 };

/** Everything the session asks for, in order: each label's clips together, layer turns first. */
export function sessionPlan(counts: Readonly<Record<ClipLabel, number>> = SESSION_COUNTS): readonly SessionTask[] {
  const plan: SessionTask[] = [];
  for (const label of CLIP_LABELS) {
    const twist = isTwistLabel(label);
    const task: SessionTask = {
      label,
      ...TASKS[label],
      readyMs: twist ? READY_MS : OTHER_READY_MS,
      goMs: twist ? (label === 'R2' ? DOUBLE_MS : TWIST_MS) : OTHER_MS,
    };
    for (let i = 0; i < counts[label]; i++) plan.push(task);
  }
  return plan;
}

export const SESSION_PLAN = sessionPlan();

// ---------------------------------------------------------------------------
// The file: frames packed as flat lists of numbers, which keeps a whole
// session (about seven minutes of two hands) near 20 MB rather than 50.

/** A hand as saved: the 21 points as x, y, z, x, y, z, … (63 numbers each). */
export interface PackedHand {
  readonly side: Side;
  readonly score: number;
  readonly image: readonly number[];
  readonly world: readonly number[];
}

export interface PackedFrame {
  readonly t: number;
  readonly w: number;
  readonly h: number;
  readonly hands: readonly PackedHand[];
}

/** Landmarks to 4 decimals: a tenth of a millimetre for the hand in metres, under a pixel for the image. */
const DIGITS = 4;

const roundTo = (digits: number) => {
  const k = 10 ** digits;
  return (n: number) => Math.round(n * k) / k;
};
const r4 = roundTo(DIGITS);
const r3 = roundTo(3);

const flat = (points: readonly Point[]): number[] => {
  const out: number[] = [];
  for (const p of points) out.push(r4(p.x), r4(p.y), r4(p.z));
  return out;
};

const unflat = (numbers: readonly number[]): Point[] => {
  const out: Point[] = [];
  for (let i = 0; i < numbers.length; i += 3) out.push({ x: numbers[i], y: numbers[i + 1], z: numbers[i + 2] });
  return out;
};

export function packFrame(frame: HandsFrame): PackedFrame {
  return {
    t: Math.round(frame.t * 10) / 10,
    w: frame.width,
    h: frame.height,
    hands: frame.hands.map((hand) => ({ side: hand.side, score: r3(hand.sideScore), image: flat(hand.image), world: flat(hand.world) })),
  };
}

export function unpackFrame(frame: PackedFrame): HandsFrame {
  return {
    t: frame.t,
    width: frame.w,
    height: frame.h,
    hands: frame.hands.map((hand): TrackedHand => ({ side: hand.side, sideScore: hand.score, image: unflat(hand.image), world: unflat(hand.world) })),
  };
}

/** One clip: what was asked, when, and the frames from the ask to the end. */
export interface SessionClip {
  readonly label: ClipLabel;
  /** Its number among the clips of its label, from 1. */
  readonly n: number;
  /** When the ask came up, when "go" came, and when the clip ended (ms, the frames' clock). */
  readonly readyAt: number;
  readonly goAt: number;
  readonly endAt: number;
  /** The share of the "go" frames in which the layer hand was in view (0 to 1). */
  readonly inView: number;
  readonly frames: readonly PackedFrame[];
}

/** What the detector was set to while the session was recorded, so that a replay can start from the same place. */
export interface RecordedSettings {
  readonly swapped: boolean;
  readonly smooth: boolean;
  readonly feel: Feel;
  readonly calibration: Calibration | null;
  readonly grip: GripSettings;
  readonly layerGrip: GripSettings;
  readonly twist: TwistSettings;
}

export const SESSION_FORMAT = 'cubecode-hands-session-1';

export interface SessionFile {
  readonly format: typeof SESSION_FORMAT;
  /** Which of the user's sessions (one to tune or train on, one to test on). */
  readonly session: number;
  readonly description: string;
  readonly startedAt: string;
  readonly savedAt: string;
  /** Every clip asked for was recorded. */
  readonly finished: boolean;
  readonly settings: RecordedSettings;
  /** In the order recorded. */
  readonly clips: readonly SessionClip[];
}

// ---------------------------------------------------------------------------
// The session.

export type SessionStage = 'ready' | 'go' | 'paused' | 'stopped' | 'done';

/** What the page shows. */
export interface SessionView {
  readonly session: number;
  readonly stage: SessionStage;
  /** What is asked for now (null once done). */
  readonly task: SessionTask | null;
  /** Its place in the whole session, from 0, and the session's length. */
  readonly index: number;
  readonly total: number;
  /** Its number among its label's clips (from 1), and how many of them are asked for. */
  readonly n: number;
  readonly of: number;
  /** When the stage began, and how long it lasts (ms), for a progress bar. */
  readonly since: number;
  readonly stageMs: number;
  /** Why the last clip is being asked for again, if it is. */
  readonly note: string | null;
  /** Clips recorded of each label. */
  readonly recorded: Readonly<Record<ClipLabel, number>>;
  readonly clips: number;
  readonly frames: number;
  readonly seconds: number;
}

const zeroCounts = (): Record<ClipLabel, number> => ({ R: 0, "R'": 0, R2: 0, grip: 0, move: 0, rest: 0, flick: 0 });

export class RecordingSession {
  private readonly clips: SessionClip[] = [];
  private index = 0;
  private stage: SessionStage = 'ready';
  /** When the stage began; and when the clip under way was asked for, and its "go". */
  private since: number;
  private readyAt: number;
  private goAt = 0;
  private readyMs: number;
  private frames: PackedFrame[] = [];
  private goFrames = 0;
  private goInView = 0;
  private note: string | null = null;
  private readonly startedAt: string;

  /**
   * @param session which of the user's sessions this is
   * @param t now (the frames' clock)
   * @param layerSide the hand that turns layers (for "in view")
   */
  constructor(
    readonly session: number,
    t: number,
    private readonly layerSide: Side,
    private readonly plan: readonly SessionTask[] = SESSION_PLAN,
    startedAt: Date = new Date(),
  ) {
    this.since = t;
    this.readyAt = t;
    this.readyMs = Math.max(RESTART_READY_MS, plan[0]?.readyMs ?? 0);
    this.startedAt = startedAt.toISOString();
    if (plan.length === 0) this.stage = 'done';
  }

  /** Recording (not paused, stopped or done). */
  get active(): boolean {
    return this.stage === 'ready' || this.stage === 'go';
  }

  /** Recording or paused: the session is not over yet. */
  get inProgress(): boolean {
    return this.active || this.stage === 'paused';
  }

  get clipCount(): number {
    return this.clips.length;
  }

  /**
   * One more frame: kept in the clip under way, and the session moves on if its
   * time has come. Returns whether the stage or the task changed (for the page to
   * show it at once).
   */
  step(frame: HandsFrame): boolean {
    if (!this.active) return false;
    const task = this.plan[this.index];
    const t = frame.t;
    let changed = false;
    if (this.stage === 'ready' && t - this.since >= this.readyMs) {
      this.stage = 'go';
      this.since = t;
      this.goAt = t;
      this.note = null;
      changed = true;
    }
    this.frames.push(packFrame(frame));
    if (this.stage === 'go') {
      this.goFrames++;
      if (frame.hands.some((hand) => hand.side === this.layerSide)) this.goInView++;
      if (t - this.since >= task.goMs) {
        this.finishClip(task, t);
        changed = true;
      }
    }
    return changed;
  }

  private finishClip(task: SessionTask, t: number): void {
    const inView = this.goFrames === 0 ? 0 : this.goInView / this.goFrames;
    if (isTwistLabel(task.label) && inView < MIN_IN_VIEW) {
      // Not enough of the layer hand to learn from: the same again.
      this.restartClip(t, task.readyMs);
      this.note = `Your ${this.layerSide.toLowerCase()} hand was out of view: that one again`;
      return;
    }
    const n = this.clips.filter((clip) => clip.label === task.label).length + 1;
    this.clips.push({ label: task.label, n, readyAt: this.readyAt, goAt: this.goAt, endAt: t, inView: Math.round(inView * 1000) / 1000, frames: this.frames });
    this.index++;
    if (this.index >= this.plan.length) {
      this.stage = 'done';
      this.frames = [];
      return;
    }
    this.restartClip(t, this.plan[this.index].readyMs);
  }

  /** The clip under way starts afresh from its ask; what it had is dropped. */
  private restartClip(t: number, readyMs: number): void {
    this.stage = 'ready';
    this.since = t;
    this.readyAt = t;
    this.readyMs = readyMs;
    this.frames = [];
    this.goFrames = 0;
    this.goInView = 0;
  }

  /** Stop for now: the clip under way is dropped, and asked for again on resuming. */
  pause(): void {
    if (!this.active) return;
    this.stage = 'paused';
    this.frames = [];
    this.note = null;
  }

  resume(t: number): void {
    if (this.stage !== 'paused') return;
    this.restartClip(t, Math.max(RESTART_READY_MS, this.plan[this.index].readyMs));
  }

  /** The last clip was not as asked: drop it (and the one under way) and ask for it again. */
  redo(t: number): void {
    if (this.stage === 'stopped') return;
    if (this.clips.length > 0) {
      this.clips.pop();
      this.index = this.clips.length;
    }
    if (this.index >= this.plan.length) return;
    this.restartClip(t, Math.max(RESTART_READY_MS, this.plan[this.index].readyMs));
    this.note = null;
  }

  /** The end, before the session's own end: the clips so far are kept, to save. */
  stop(): void {
    if (this.stage === 'done') return;
    this.stage = 'stopped';
    this.frames = [];
    this.note = null;
  }

  view(): SessionView {
    const task = this.stage === 'done' ? null : (this.plan[this.index] ?? null);
    const recorded = zeroCounts();
    let frames = 0;
    let seconds = 0;
    for (const clip of this.clips) {
      recorded[clip.label]++;
      frames += clip.frames.length;
      seconds += (clip.endAt - clip.readyAt) / 1000;
    }
    const of = task ? this.plan.filter((each) => each.label === task.label).length : 0;
    return {
      session: this.session,
      stage: this.stage,
      task,
      index: this.index,
      total: this.plan.length,
      n: task ? recorded[task.label] + 1 : 0,
      of,
      since: this.since,
      stageMs: this.stage === 'ready' ? this.readyMs : this.stage === 'go' && task ? task.goMs : 0,
      note: this.note,
      recorded,
      clips: this.clips.length,
      frames,
      seconds,
    };
  }

  /** The clips so far, as the file to save. */
  file(settings: RecordedSettings, description: string, savedAt: Date = new Date()): SessionFile {
    return {
      format: SESSION_FORMAT,
      session: this.session,
      description,
      startedAt: this.startedAt,
      savedAt: savedAt.toISOString(),
      finished: this.stage === 'done',
      settings,
      clips: [...this.clips],
    };
  }
}

// ---------------------------------------------------------------------------
// Reading a saved session back (for tuning, training and testing).

const isNumberList = (value: unknown, length: number) => Array.isArray(value) && value.length === length && value.every((n) => typeof n === 'number' && Number.isFinite(n));

/** A saved session, checked; throws with what is wrong. */
export function parseSession(text: string): SessionFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Error(`not JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  const file = data as SessionFile;
  if (!file || typeof file !== 'object' || file.format !== SESSION_FORMAT) throw new Error(`not a ${SESSION_FORMAT} file`);
  if (typeof file.session !== 'number') throw new Error('no session number');
  if (!file.settings || typeof file.settings !== 'object') throw new Error('no settings');
  if (!Array.isArray(file.clips as unknown)) throw new Error('no clips');
  file.clips.forEach((clip, i) => {
    const where = `clip ${i + 1}`;
    if (!CLIP_LABELS.includes(clip.label)) throw new Error(`${where}: unknown label ${JSON.stringify(clip.label)}`);
    if (!(clip.readyAt <= clip.goAt && clip.goAt <= clip.endAt)) throw new Error(`${where}: its times are out of order`);
    if (!Array.isArray(clip.frames as unknown)) throw new Error(`${where}: no frames`);
    let last = -Infinity;
    clip.frames.forEach((frame, j) => {
      if (typeof frame.t !== 'number' || frame.t < last) throw new Error(`${where}, frame ${j + 1}: its time is missing or goes back`);
      last = frame.t;
      if (!Array.isArray(frame.hands as unknown)) throw new Error(`${where}, frame ${j + 1}: no hands`);
      for (const hand of frame.hands) {
        if (hand.side !== 'Left' && hand.side !== 'Right') throw new Error(`${where}, frame ${j + 1}: a hand with no side`);
        if (!isNumberList(hand.image, 63) || !isNumberList(hand.world, 63)) throw new Error(`${where}, frame ${j + 1}: a hand without its 21 points`);
      }
    });
  });
  return file;
}

/** A clip's frames as the tracker gave them (to the rounding). */
export const clipFrames = (clip: SessionClip): HandsFrame[] => clip.frames.map(unpackFrame);
