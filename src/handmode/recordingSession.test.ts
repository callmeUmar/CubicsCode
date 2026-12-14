import { describe, expect, it } from 'vitest';
import { GRIP, LAYER_GRIP, TWIST } from './config';
import {
  CLIP_LABELS,
  DOUBLE_MS,
  OTHER_MS,
  OTHER_READY_MS,
  READY_MS,
  RESTART_READY_MS,
  RecordingSession,
  SESSION_PLAN,
  TWIST_MS,
  clipFrames,
  packFrame,
  parseSession,
  sessionPlan,
  unpackFrame,
  type ClipLabel,
  type RecordedSettings,
  type SessionFile,
} from './recordingSession';
import { syntheticFrame } from './testing/syntheticHands';
import type { HandsFrame } from './types';

const SETTINGS: RecordedSettings = {
  swapped: false,
  smooth: true,
  feel: { sensitivity: 1, acceleration: false, snap: true },
  calibration: null,
  grip: GRIP,
  layerGrip: LAYER_GRIP,
  twist: TWIST,
};

/** Both hands in view (the right one turns layers), or only the left. */
const both = (t: number): HandsFrame => syntheticFrame(t, { side: 'Right', at: { x: 0.4, y: 0.6 } }, { side: 'Left', at: { x: 0.6, y: 0.6 } });
const leftOnly = (t: number): HandsFrame => syntheticFrame(t, { side: 'Left', at: { x: 0.6, y: 0.6 } });

const FRAME_MS = 33;

/** Frames every 33 ms from `from` up to `to`; returns the time after the last. */
function feed(session: RecordingSession, from: number, to: number, frame: (t: number) => HandsFrame = both): number {
  let t = from;
  for (; t <= to; t += FRAME_MS) session.step(frame(t));
  return t;
}

const counts = (partial: Partial<Record<ClipLabel, number>>): Record<ClipLabel, number> => ({ R: 0, "R'": 0, R2: 0, grip: 0, move: 0, rest: 0, flick: 0, ...partial });

describe('the recording session: what it asks for', () => {
  it('asks for 20 R, 20 R\' and 10 R2, then a minute each of grip, moving the hand, resting and flicks, in that order', () => {
    const labels = SESSION_PLAN.map((task) => task.label);
    expect(labels).toEqual([
      ...Array(20).fill('R'),
      ...Array(20).fill("R'"),
      ...Array(10).fill('R2'),
      'grip',
      'move',
      'rest',
      'flick',
    ]);
    for (const task of SESSION_PLAN) {
      expect(task.ask.length).toBeGreaterThan(20);
      if (task.label === 'R' || task.label === "R'") expect([task.readyMs, task.goMs]).toEqual([READY_MS, TWIST_MS]);
      else if (task.label === 'R2') expect([task.readyMs, task.goMs]).toEqual([READY_MS, DOUBLE_MS]);
      else expect([task.readyMs, task.goMs]).toEqual([OTHER_READY_MS, OTHER_MS]);
    }
    // About seven and a half minutes of asking, without pauses.
    const ms = SESSION_PLAN.reduce((sum, task) => sum + task.readyMs + task.goMs, 0);
    expect(ms / 60_000).toBeGreaterThan(7);
    expect(ms / 60_000).toBeLessThan(8);
  });

  it('says which way to roll for R and R\', and asks for no layer turn in the rest', () => {
    const ask = (label: ClipLabel) => SESSION_PLAN.find((task) => task.label === label)!.ask;
    expect(ask('R')).toMatch(/away from you/);
    expect(ask("R'")).toMatch(/towards you/);
    expect(ask('R2')).toMatch(/half a turn/);
    for (const label of ['grip', 'move', 'rest', 'flick'] as const) expect(ask(label)).toMatch(/No layer turns|without rolling the wrist/);
  });
});

describe('the recording session: clips', () => {
  it('gets the hands ready first, then each clip is the ask and its "go", saved with its label and number', () => {
    const plan = sessionPlan(counts({ R: 2, "R'": 1 }));
    const session = new RecordingSession(1, 0, 'Right', plan);
    expect(session.view()).toMatchObject({ stage: 'ready', index: 0, total: 3, n: 1, of: 2, stageMs: RESTART_READY_MS });
    // The first ask stays up longer, while the hands get back on the cube.
    let t = feed(session, 0, RESTART_READY_MS - 40);
    expect(session.view().stage).toBe('ready');
    t = feed(session, t, RESTART_READY_MS + 10);
    expect(session.view()).toMatchObject({ stage: 'go', stageMs: TWIST_MS });
    t = feed(session, t, RESTART_READY_MS + TWIST_MS + 20);
    expect(session.view()).toMatchObject({ stage: 'ready', index: 1, n: 2, of: 2, stageMs: READY_MS, clips: 1 });
    t = feed(session, t, t + READY_MS + TWIST_MS + 40);
    expect(session.view()).toMatchObject({ index: 2, n: 1, of: 1, task: { label: "R'" } });
    feed(session, t, t + READY_MS + TWIST_MS + 40);
    const view = session.view();
    expect(view.stage).toBe('done');
    expect(view.task).toBeNull();
    expect(view.recorded).toEqual(counts({ R: 2, "R'": 1 }));

    const file = session.file(SETTINGS, 'test', new Date('2026-12-06T10:00:00Z'));
    expect(file.finished).toBe(true);
    expect(file.clips.map((clip) => [clip.label, clip.n])).toEqual([
      ['R', 1],
      ['R', 2],
      ["R'", 1],
    ]);
    for (const clip of file.clips) {
      expect(clip.readyAt).toBeLessThan(clip.goAt);
      expect(clip.goAt).toBeLessThan(clip.endAt);
      expect(clip.inView).toBe(1);
      // From the ask to the end, every frame, in order.
      expect(clip.frames[0].t).toBeGreaterThanOrEqual(clip.readyAt);
      expect(clip.frames[clip.frames.length - 1].t).toBe(clip.endAt);
      expect(clip.frames.length).toBeGreaterThan((clip.endAt - clip.readyAt) / FRAME_MS - 2);
    }
    // Clips follow on from each other: no frame is lost between them.
    expect(file.clips[1].frames[0].t - file.clips[0].endAt).toBe(FRAME_MS);
  });

  it('asks for a layer turn again if the layer hand was out of view for most of it', () => {
    const session = new RecordingSession(1, 0, 'Right', sessionPlan(counts({ R: 1 })));
    let t = feed(session, 0, RESTART_READY_MS + 10);
    t = feed(session, t, RESTART_READY_MS + TWIST_MS + 20, leftOnly);
    expect(session.view()).toMatchObject({ stage: 'ready', index: 0, clips: 0, note: 'Your right hand was out of view: that one again' });
    t = feed(session, t, t + READY_MS + 10);
    // The note goes once the clip is under way again.
    expect(session.view()).toMatchObject({ stage: 'go', note: null });
    feed(session, t, t + TWIST_MS + 40);
    expect(session.view().stage).toBe('done');
  });

  it('with the hands swapped, the left hand is the one that must be in view', () => {
    const session = new RecordingSession(1, 0, 'Left', sessionPlan(counts({ R: 1 })));
    feed(session, 0, RESTART_READY_MS + TWIST_MS + 40, leftOnly);
    expect(session.view().stage).toBe('done');
    expect(session.file(SETTINGS, '').clips[0].inView).toBe(1);
  });

  it('keeps a minute of anything but a layer turn even with the hand out of view now and then', () => {
    const session = new RecordingSession(2, 0, 'Right', sessionPlan(counts({ rest: 1 })));
    expect(session.view()).toMatchObject({ stageMs: OTHER_READY_MS, task: { label: 'rest' } });
    let t = feed(session, 0, OTHER_READY_MS + 10);
    t = feed(session, t, OTHER_READY_MS + OTHER_MS / 2, leftOnly);
    feed(session, t, OTHER_READY_MS + OTHER_MS + 100);
    const [clip] = session.file(SETTINGS, '').clips;
    expect(clip.label).toBe('rest');
    expect(clip.inView).toBeGreaterThan(0.45);
    expect(clip.inView).toBeLessThan(0.55);
  });
});

describe('the recording session: pause, redo, stop', () => {
  it('pausing drops the clip under way; nothing is kept while paused; resuming asks for it again', () => {
    const session = new RecordingSession(1, 0, 'Right', sessionPlan(counts({ R: 2 })));
    let t = feed(session, 0, RESTART_READY_MS + TWIST_MS + 20);
    t = feed(session, t, t + READY_MS + 500);
    expect(session.inProgress).toBe(true);
    session.pause();
    expect(session.active).toBe(false);
    expect(session.inProgress).toBe(true);
    expect(session.view()).toMatchObject({ stage: 'paused', index: 1, clips: 1 });
    expect(session.step(both(t))).toBe(false);
    t = feed(session, t, t + 5000);
    expect(session.view()).toMatchObject({ stage: 'paused', clips: 1 });
    session.resume(t);
    expect(session.view()).toMatchObject({ stage: 'ready', index: 1, stageMs: RESTART_READY_MS, since: t });
    t = feed(session, t, t + RESTART_READY_MS + TWIST_MS + 40);
    const clips = session.file(SETTINGS, '').clips;
    expect(clips.map((clip) => clip.n)).toEqual([1, 2]);
    // The second clip starts at the resume, not before the pause.
    expect(clips[1].readyAt).toBeGreaterThan(clips[0].endAt + 5000);
  });

  it('"redo" drops the last clip and asks for it again, also once the session is done', () => {
    const session = new RecordingSession(1, 0, 'Right', sessionPlan(counts({ R: 1, "R'": 1 })));
    let t = feed(session, 0, RESTART_READY_MS + TWIST_MS + 20);
    t = feed(session, t, t + 300);
    session.redo(t);
    expect(session.view()).toMatchObject({ stage: 'ready', index: 0, clips: 0, task: { label: 'R' }, stageMs: RESTART_READY_MS });
    t = feed(session, t, t + RESTART_READY_MS + TWIST_MS + 40);
    t = feed(session, t, t + READY_MS + TWIST_MS + 40);
    expect(session.view().stage).toBe('done');
    session.redo(t);
    expect(session.view()).toMatchObject({ stage: 'ready', index: 1, clips: 1, task: { label: "R'" } });
    feed(session, t, t + RESTART_READY_MS + TWIST_MS + 40);
    expect(session.file(SETTINGS, '').clips.map((clip) => clip.label)).toEqual(['R', "R'"]);
  });

  it('"redo" before any clip starts the first one afresh; while paused it resumes', () => {
    const session = new RecordingSession(1, 0, 'Right', sessionPlan(counts({ R: 1 })));
    feed(session, 0, 1000);
    session.pause();
    session.redo(2000);
    expect(session.view()).toMatchObject({ stage: 'ready', index: 0, since: 2000 });
  });

  it('stopping keeps the clips so far, to save; the file says it is not finished', () => {
    const session = new RecordingSession(2, 0, 'Right', sessionPlan(counts({ R: 3 })));
    const t = feed(session, 0, RESTART_READY_MS + TWIST_MS + 20);
    feed(session, t, t + 400);
    session.stop();
    expect(session.active).toBe(false);
    expect(session.inProgress).toBe(false);
    expect(session.view().stage).toBe('stopped');
    session.redo(t + 1000);
    session.resume(t + 1000);
    expect(session.view().stage).toBe('stopped');
    const file = session.file(SETTINGS, 'stopped early');
    expect(file).toMatchObject({ session: 2, finished: false, description: 'stopped early', settings: SETTINGS });
    expect(file.clips).toHaveLength(1);
  });

  it('says only "something changed" when the stage or the clip does', () => {
    const session = new RecordingSession(1, 0, 'Right', sessionPlan(counts({ R: 1 })));
    const changes: number[] = [];
    for (let t = 0; t <= RESTART_READY_MS + TWIST_MS + 40; t += FRAME_MS) if (session.step(both(t))) changes.push(t);
    expect(changes).toHaveLength(2);
  });
});

describe('the session file', () => {
  it('packs landmarks to 4 decimals and unpacks them as the tracker gave them', () => {
    const frame = syntheticFrame(12.3456, { side: 'Left', at: { x: 0.123456789, y: 0.5 } });
    const packed = packFrame(frame);
    expect(packed.t).toBe(12.3);
    expect(packed.hands[0].image).toHaveLength(63);
    expect(packed.hands[0].world).toHaveLength(63);
    expect(packed.hands[0].image[0]).toBe(Math.round(frame.hands[0].image[0].x * 1e4) / 1e4);
    const back = unpackFrame(packed);
    expect(back.width).toBe(frame.width);
    expect(back.hands[0].side).toBe('Left');
    back.hands[0].world.forEach((p, i) => {
      expect(Math.abs(p.x - frame.hands[0].world[i].x)).toBeLessThanOrEqual(0.00005);
      expect(Math.abs(p.y - frame.hands[0].world[i].y)).toBeLessThanOrEqual(0.00005);
      expect(Math.abs(p.z - frame.hands[0].world[i].z)).toBeLessThanOrEqual(0.00005);
    });
  });

  it('is landmarks only: nothing in it but times, sizes, sides and numbers', () => {
    const packed = packFrame(both(10));
    expect(Object.keys(packed).sort()).toEqual(['h', 'hands', 't', 'w']);
    expect(Object.keys(packed.hands[0]).sort()).toEqual(['image', 'score', 'side', 'world']);
  });

  it('reads back as written, every frame as the tracker gave it', () => {
    const session = new RecordingSession(1, 0, 'Right', sessionPlan(counts({ R: 1, flick: 1 })));
    feed(session, 0, RESTART_READY_MS + TWIST_MS + READY_MS + 10);
    session.stop();
    const file = session.file(SETTINGS, 'round trip');
    const read = parseSession(JSON.stringify(file));
    expect(read).toEqual(file);
    const frames = clipFrames(read.clips[0]);
    expect(frames[0].hands).toHaveLength(2);
    expect(frames[0].hands[0].image).toHaveLength(21);
  });

  it('a whole session of two hands at 30 frames a second comes to roughly 20 MB', () => {
    const frame = JSON.stringify(packFrame(both(123456.7))).length;
    const seconds = SESSION_PLAN.reduce((sum, task) => sum + task.readyMs + task.goMs, 0) / 1000;
    const mb = (frame * 30 * seconds) / 1e6;
    expect(mb).toBeGreaterThan(10);
    expect(mb).toBeLessThan(30);
  });

  it('refuses what is not a session, saying what is wrong', () => {
    const session = new RecordingSession(1, 0, 'Right', sessionPlan(counts({ R: 1 })));
    feed(session, 0, RESTART_READY_MS + TWIST_MS + 40);
    const good = session.file(SETTINGS, '');
    const broken = (change: (file: SessionFile & Record<string, unknown>) => unknown) => {
      const copy = JSON.parse(JSON.stringify(good));
      change(copy);
      return () => parseSession(JSON.stringify(copy));
    };
    expect(() => parseSession('{')).toThrow(/not JSON/);
    expect(broken((f) => ((f as { format: string }).format = 'cubecode-hands-1'))).toThrow(/not a cubecode-hands-session-1 file/);
    expect(broken((f) => ((f.clips[0] as { label: string }).label = 'U'))).toThrow(/clip 1: unknown label "U"/);
    expect(broken((f) => ((f.clips[0] as { goAt: number }).goAt = f.clips[0].endAt + 1))).toThrow(/clip 1: its times are out of order/);
    expect(broken((f) => ((f.clips[0].frames[3] as { t: number }).t = 0))).toThrow(/clip 1, frame 4: its time is missing or goes back/);
    expect(broken((f) => (f.clips[0].frames[2].hands[0].image as number[]).pop())).toThrow(/clip 1, frame 3: a hand without its 21 points/);
    expect(broken((f) => ((f.clips[0].frames[2].hands[0] as { side: string }).side = 'Up'))).toThrow(/a hand with no side/);
    expect(broken((f) => delete (f as Record<string, unknown>).settings)).toThrow(/no settings/);
  });

  it('knows every label', () => {
    expect(CLIP_LABELS).toEqual(['R', "R'", 'R2', 'grip', 'move', 'rest', 'flick']);
  });
});
