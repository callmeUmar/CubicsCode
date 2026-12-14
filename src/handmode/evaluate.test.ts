import { describe, expect, it } from 'vitest';
import { GRIP, LAYER_GRIP, TWIST } from './config';
import { DEFAULT_FEEL } from './feel';
import { DEFAULT_SETTINGS, evaluateRecording, evaluateSession, replay, sessionSettings } from './evaluate';
import { recording } from './recorder';
import { RecordingSession, sessionPlan, type ClipLabel, type RecordedSettings, type SessionFile } from './recordingSession';
import { aboutX, aboutY, compose, syntheticFrame } from './testing/syntheticHands';
import type { HandsFrame } from './types';

const FRAME_MS = 1000 / 30;
const ease = (p: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, p)));

/** Both hands on the cube; the right wrist rolled by `degrees` (+ is R). */
const hands = (t: number, degrees: number): HandsFrame =>
  syntheticFrame(
    t,
    { side: 'Right', at: { x: 0.38, y: 0.6 }, turn: compose(aboutX(degrees), aboutY(-90)), curl: 0.8, indexCurl: 0 },
    { side: 'Left', at: { x: 0.62, y: 0.6 }, turn: aboutY(90), curl: 0.8 },
  );

/** A roll to `degrees` and back: out in `outMs`, held, back. `at` ms is time into it. */
const rollAt = (at: number, degrees: number, outMs = 300) =>
  at < 0 ? 0 : at < outMs ? degrees * ease(at / outMs) : at < outMs + 300 ? degrees : at < 2 * outMs + 300 ? degrees * (1 - ease((at - outMs - 300) / outMs)) : 0;

const SETTINGS: RecordedSettings = { swapped: false, smooth: true, feel: DEFAULT_FEEL, calibration: null, grip: GRIP, layerGrip: LAYER_GRIP, twist: { ...TWIST, twistDegrees: 100 } };

const counts = (partial: Partial<Record<ClipLabel, number>>): Record<ClipLabel, number> => ({ R: 0, "R'": 0, R2: 0, grip: 0, move: 0, rest: 0, flick: 0, ...partial });

/**
 * A whole guided session recorded from stand-in hands. `does` says, for each clip (label and number), what the right wrist
 * does after "Go": a roll to so many degrees and back (out in `ms`), or nothing.
 */
function session(plan: Partial<Record<ClipLabel, number>>, does: (label: ClipLabel, n: number) => { degrees: number; ms?: number; after?: number } | null): SessionFile {
  const recorder = new RecordingSession(1, 0, 'Right', sessionPlan(counts(plan)));
  for (let t = 0; recorder.view().stage !== 'done'; t += FRAME_MS) {
    const view = recorder.view();
    const action = view.stage === 'go' && view.task ? does(view.task.label, view.n) : null;
    const degrees = action ? rollAt(t - view.since - (action.after ?? 400), action.degrees, action.ms) : 0;
    recorder.step(hands(t, degrees));
  }
  return recorder.file(SETTINGS, 'stand-in hands');
}

describe('replaying recorded hands through the detector', () => {
  it('scores a session clip by clip: the asked moves made are hits, and nothing is made while nothing is asked', () => {
    const file = session({ R: 2, "R'": 2, R2: 1, rest: 1 }, (label) => (label === 'R' ? { degrees: 110 } : label === "R'" ? { degrees: -110 } : label === 'R2' ? { degrees: 200, ms: 450 } : null));
    const report = evaluateSession(file);
    expect(report.clips.map((c) => `${c.label}#${c.n}: ${c.moves.join(' ')}`)).toEqual(['R#1: R', 'R#2: R', "R'#1: R'", "R'#2: R'", 'R2#1: R2', 'rest#1: ']);
    expect(report.total).toMatchObject({ twistClips: 5, hits: 5, missed: 0, wrongWay: 0, falseMoves: 0, falseInMinutes: 0 });
    expect(report.total.minutes).toBeGreaterThan(1);
    expect(report.labels.map((row) => row.label)).toEqual(['R', "R'", 'R2', 'rest']);
  });

  it('tells missed moves, moves the wrong way and false moves apart', () => {
    // R #1 rolled the wrong way; R #2 too little; the resting minute has a roll in it.
    const file = session({ R: 2, rest: 1 }, (label, n) => (label === 'R' ? { degrees: n === 1 ? -110 : 30 } : { degrees: 110, after: 20_000 }));
    const report = evaluateSession(file);
    const [r, rest] = report.labels;
    expect(r).toMatchObject({ label: 'R', clips: 2, hits: 0, missed: 1, wrongWay: 1, falseMoves: 1 });
    expect(rest).toMatchObject({ label: 'rest', falseMoves: 1 });
    expect(report.total).toMatchObject({ hits: 0, missed: 1, wrongWay: 1, falseMoves: 2, falseInMinutes: 1 });
  });

  it('counts the rolls too slow to count, where the page would say to twist a little quicker', () => {
    const file = session({ R: 1 }, () => ({ degrees: 110, ms: 1400 }));
    const report = evaluateSession(file);
    expect(report.labels[0]).toMatchObject({ missed: 1, slowHints: 1 });
  });

  it('replays with the detector\'s defaults now, or with the settings the session was recorded with', () => {
    // A roll of 110 degrees: enough for the defaults (55, measured), not for the 100 it was recorded with.
    const file = session({ R: 1 }, () => ({ degrees: 110 }));
    expect(sessionSettings(file).twist).toBe(TWIST);
    expect(sessionSettings(file, true).twist).toEqual(SETTINGS.twist);
    expect(evaluateSession(file).total.hits).toBe(1);
    expect(evaluateSession(file, sessionSettings(file, true)).total.missed).toBe(1);
  });

  it('starts afresh after a gap in the frames, as after a pause', () => {
    // A roll begun just before a gap of a second, and ended after it: no move.
    const frames = [
      ...Array.from({ length: 20 }, (_, i) => hands(i * FRAME_MS, 0)),
      ...Array.from({ length: 4 }, (_, i) => hands((20 + i) * FRAME_MS, 10 * i)),
      ...Array.from({ length: 20 }, (_, i) => hands(2000 + i * FRAME_MS, 90)),
    ];
    expect(replay(frames).made).toEqual([]);
    expect(replay(frames.slice(0, 24).concat(Array.from({ length: 10 }, (_, i) => hands((24 + i) * FRAME_MS, 40 + 15 * i)))).made.map((m) => m.move)).toEqual(['R']);
  });

  it('checks a 30-second recording against the moves it expects', () => {
    const frames = Array.from({ length: 60 }, (_, i) => hands(i * FRAME_MS, rollAt(i * FRAME_MS - 500, 110)));
    expect(evaluateRecording(recording(frames, 'an R', ['R']))).toMatchObject({ moves: ['R'], asExpected: true });
    expect(evaluateRecording(recording(frames, 'an R', ["R'"]))).toMatchObject({ moves: ['R'], asExpected: false });
    expect(evaluateRecording(recording(frames, 'no expectation'))).toMatchObject({ asExpected: null, expected: null });
    expect(evaluateRecording(recording(frames, ''), DEFAULT_SETTINGS).seconds).toBeCloseTo(59 * FRAME_MS / 1000, 3);
  });
});
