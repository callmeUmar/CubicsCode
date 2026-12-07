/**
 * Fixtures for the layer-turn detector (spec, section 8): sequences of hands
 * with the moves the detector must make in them. Two kinds, in
 * src/handmode/fixtures/:
 *
 *   recordings  the owner's own, saved from the lab page (recorder.ts):
 *               the tracker's frames as they came, plus the expected moves
 *   scripts     synthetic ones, until there are recordings: a few lines of
 *               what each hand does, made into frames here (stand-in hands
 *               with shake), so that the files stay small
 *
 * Only tests import this.
 */
import type { HandsRecording } from '../recorder';
import type { HandsFrame, Side } from '../types';
import { NO_TURN, aboutX, aboutY, aboutZ, compose, seededNormal, shaken, syntheticFrame, type HandPose, type Matrix } from './syntheticHands';

/**
 * One line of a script. `grip` curls all four fingers (the hand that turns the
 * cube gripping it); `onCube` curls the middle, ring and little fingers and
 * leaves the index free (the layer hand on the cube). Turns are about the
 * camera's own axes (x: the user's left-right, so +x rolls the top of a hand
 * away; y: up-down; z: towards the screen, a steering wheel), eased, after the
 * hand's turn so far.
 */
export type ScriptStep =
  | { readonly hold: number }
  | { readonly grip: Side }
  | { readonly onCube: Side }
  | { readonly open: Side }
  | { readonly turn: Side; readonly axis: 'x' | 'y' | 'z'; readonly degrees: number; readonly frames: number }
  | { readonly together: 'x' | 'y' | 'z'; readonly degrees: number; readonly frames: number }
  | { readonly shift: Side; readonly dx: number; readonly dy: number; readonly frames: number }
  | { readonly away: Side }
  | { readonly back: Side };

export interface HandsScript {
  readonly format: 'cubecode-hands-script-1';
  readonly description: string;
  /** The view-relative moves the detector must make, in order (empty: none at all). */
  readonly expected: readonly string[];
  /** Where nothing may even look like a roll under way (a change of hands, say). */
  readonly neverTwisting?: boolean;
  /** The whole cube must turn here (the hand that turns it did); otherwise it must not. */
  readonly cubeTurns?: boolean;
  /** "Swap hands" on: the right hand turns the cube, the left hand turns layers. */
  readonly swapped?: boolean;
  /** Shake on every landmark, in millimetres (default 2, the level recorded from the real tracker). */
  readonly shakeMm?: number;
  readonly seed?: number;
  readonly steps: readonly ScriptStep[];
}

export type Fixture =
  | HandsScript
  | (HandsRecording & { readonly expected: readonly string[]; readonly neverTwisting?: boolean; readonly cubeTurns?: boolean; readonly swapped?: boolean });

const FRAME_MS = 1000 / 30;
const GRIPPED = 0.8;
const AXES = { x: aboutX, y: aboutY, z: aboutZ } as const;
const ease = (p: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, p)));

interface HandNow {
  turn: Matrix;
  curl: number;
  /** The index finger's curl, if not the others'. */
  indexCurl?: number;
  at: { x: number; y: number };
  inView: boolean;
}

/** The frames of a fixture: a recording's own, or a script's made here. */
export function fixtureFrames(fixture: Fixture): readonly HandsFrame[] {
  if (fixture.format === 'cubecode-hands-1') return fixture.frames;
  const normal = seededNormal(fixture.seed ?? 1);
  const shake = (fixture.shakeMm ?? 2) / 1000;
  const hands: Record<Side, HandNow> = {
    Right: { turn: NO_TURN, curl: 0, at: { x: 0.38, y: 0.6 }, inView: true },
    Left: { turn: NO_TURN, curl: 0, at: { x: 0.62, y: 0.6 }, inView: true },
  };
  const frames: HandsFrame[] = [];
  const push = () => {
    const poses: HandPose[] = (['Right', 'Left'] as const)
      .filter((side) => hands[side].inView)
      .map((side) => ({
        side,
        at: hands[side].at,
        turn: compose(hands[side].turn, aboutY(side === 'Right' ? -90 : 90)),
        curl: hands[side].curl,
        indexCurl: hands[side].indexCurl,
      }));
    frames.push(shaken(syntheticFrame(frames.length * FRAME_MS, ...poses), shake, normal));
  };
  for (const step of fixture.steps) {
    if ('hold' in step) for (let k = 0; k < step.hold; k++) push();
    else if ('grip' in step) hands[step.grip] = { ...hands[step.grip], curl: GRIPPED, indexCurl: undefined };
    else if ('onCube' in step) hands[step.onCube] = { ...hands[step.onCube], curl: GRIPPED, indexCurl: 0 };
    else if ('open' in step) hands[step.open] = { ...hands[step.open], curl: 0, indexCurl: undefined };
    else if ('away' in step) hands[step.away].inView = false;
    else if ('back' in step) hands[step.back].inView = true;
    else if ('turn' in step || 'together' in step) {
      const sides: Side[] = 'turn' in step ? [step.turn] : ['Right', 'Left'];
      const axis = 'turn' in step ? step.axis : step.together;
      const from = sides.map((side) => hands[side].turn);
      for (let k = 1; k <= step.frames; k++) {
        sides.forEach((side, i) => (hands[side].turn = compose(AXES[axis](step.degrees * ease(k / step.frames)), from[i])));
        push();
      }
    } else if ('shift' in step) {
      const from = { ...hands[step.shift].at };
      for (let k = 1; k <= step.frames; k++) {
        const p = ease(k / step.frames);
        hands[step.shift].at = { x: from.x + step.dx * p, y: from.y + step.dy * p };
        push();
      }
    }
  }
  return frames;
}

/** Every fixture in src/handmode/fixtures/, by file name. */
export function allFixtures(): readonly { readonly name: string; readonly fixture: Fixture }[] {
  const files = import.meta.glob<Fixture>('../fixtures/*.json', { eager: true, import: 'default' });
  return Object.entries(files)
    .map(([path, fixture]) => ({ name: path.replace(/^.*\//, ''), fixture }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
