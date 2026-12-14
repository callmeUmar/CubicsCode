/**
 * /lab/hands: hand mode's lab (docs/hand-mode-plan.md). The webcam, the
 * tracked hands drawn over it, whether each hand grips the imaginary cube,
 * the cube itself, which turns with the hold, and how fast it all runs.
 * Development builds only, or a build made with VITE_HANDMODE=1.
 *
 * Each tracked frame goes through pipeline.ts: smoothing, then each hand's
 * grip, then the cube following the gripping hands, as set by the sensitivity
 * and its two switches (feel.ts); turning the cube this way is never a move.
 * With both hands gripping, a real twist of the right hand is a layer turn
 * (twist.ts): R or R' as the user sees the cube, made as the engine's move
 * (moves.ts) through the same entry point as the move buttons and the keys
 * (freeCube.ts).
 *
 * "Record your hands" (recordingSession.ts) asks for layer turns and for a
 * minute each of anything but, and keeps each clip with what was asked, for
 * tuning the detector to the user's own hands. While it runs, no move is made.
 *
 * While the hand rolls, the layer is shown turning with it on the cube itself
 * (the live layer, twist.ts's layerPreview); when a move lands, its layer
 * lights up for a moment (the renderer's previewLayer and highlightLayer).
 *
 * The tracker runs in its own thread (tracker.worker.ts). It (the library, its
 * runtime and the model: about 10 MB to fetch the first time from a server
 * that compresses, 23 MB from one that does not) is loaded only when the
 * camera is turned on.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Cube3D, type Cube3DHandle } from '../components/Cube3D';
import { MoveButtons } from '../components/MoveButtons';
import { FACES, formatMove, parseMoves, type Face, type Move } from '../engine';
import { useMoveKeys } from '../session/useMoveKeys';
import { cameraUnavailable, describeCameraError, startCamera, stopCamera } from './camera';
import { GRIP, TWIST, type GripSettings, type TwistSettings } from './config';
import {
  CALIBRATION_STEPS,
  calibratedGrip,
  calibratedLayerGrip,
  calibrationProgress,
  calibrationResult,
  loadCalibration,
  saveCalibration,
  startCalibration,
  stepCalibration,
  type Calibration,
  type CalibrationState,
} from './calibration';
import { drawHands } from './drawHands';
import { loadFeel, positionOf, saveFeel, sensitivityAt, type Feel } from './feel';
import { useFreeCube } from './freeCube';
import { engineMove } from './moves';
import { START, stepHands, type HandsState, type Roles } from './pipeline';
import { loadSwapped, rolesFor, saveSwapped } from './roles';
import { IDENTITY, angleBetween, type Quat } from './quat';
import { DurationMeter, RateMeter } from './rate';
import { HandsRecorder } from './recorder';
import { CLIP_LABELS, RecordingSession, SESSION_COUNTS, SESSION_PLAN, type ClipLabel, type SessionView } from './recordingSession';
import { Clicker, loadClick, saveClick } from './sound';
import { TOO_SLOW, type TwistFeatures, type TwistOutcome, type TwistPhase } from './twist';
import { TwistPanel, type Detection } from './TwistPanel';
import type { TrackedFrame, TrackerClient } from './trackerClient';
import { STRAIGHT, describeAxis, shownCube, turnSinceHold, type ViewState } from './view';
import './handmode.css';

const PRIVACY = 'Hand tracking runs entirely in this browser: no camera image or video is ever stored or sent anywhere.';
/** How long a layer stays lit once its move lands (ms). */
const HIGHLIGHT_MS = 400;
/**
 * After a move, the live layer is left alone this long (ms): the move's own turn carries the layer on from where the
 * wrist had it, and the page's render of that move comes a frame or two after the move is made.
 */
const PREVIEW_HOLD_MS = 250;
/** How often the numbers on the page are refreshed. The drawing follows every tracked frame. */
const READOUT_MS = 250;
/** What the cube turns through when asked to keep turning (six times round brings it back). */
const TURNING = parseMoves("R U R' U'");
/** A new turn as each one ends (the renderer takes 180 ms for a turn), so the cube is redrawn about every screen frame. */
const TURN_EVERY_MS = 180;

type Phase = 'off' | 'starting' | 'running' | 'failed';

interface Loaded {
  readonly delegate: 'GPU' | 'CPU';
  /** From the click to a tracker ready to use. */
  readonly totalMs: number;
  /** Of that, the worker starting the runtime and the model (the rest is starting the worker and fetching the library). */
  readonly runtimeAndModelMs: number;
}

interface Summary {
  readonly mean: number;
  readonly max: number;
}

/** A hand's grip, for the page. */
interface GripReadout {
  readonly gripping: boolean;
  /** The other state is on its way (it needs a moment, so that it does not flicker). */
  readonly changing: boolean;
  readonly curl: number | null;
}

interface Readout {
  readonly resolution: string;
  readonly cameraFps: number | null;
  readonly trackedFps: number;
  readonly trackMs: Summary;
  readonly roundTripMs: Summary;
  readonly pageFps: number;
  readonly pageMs: Summary;
  readonly hands: string;
  /** The cube follows the rotating hand now. */
  readonly rotating: boolean;
  readonly grips: Readonly<Record<'Left' | 'Right', GripReadout>>;
  /** Since the hold began, on screen. */
  readonly turned: { readonly degrees: number; readonly how: string } | null;
  /** How far the cube turned from one tracked frame to the next while following, in degrees. */
  readonly wobble: Summary & { readonly count: number };
  readonly twistPhase: TwistPhase;
  readonly twist: TwistFeatures | null;
  readonly recorded: number;
  /** The live layer: how far the right layer would be shown turned (degrees). */
  readonly preview: number;
  /** The setup, while it runs. */
  readonly calibrating: { readonly ask: string; readonly progress: number } | null;
}

/** The detector's step, as the small indicator by the cube says it (`hand`: the layer hand, "right" or "left"). */
const readySays = (phase: TwistPhase, hand: string): { readonly text: string; readonly kind: string } =>
  ({
    idle: { text: `Curl three fingers of your ${hand} hand on the cube to turn a layer`, kind: 'idle' },
    arming: { text: 'Hold it still a moment…', kind: 'idle' },
    ready: { text: `Ready: roll your ${hand} wrist`, kind: 'ready' },
    twisting: { text: 'Rolling…', kind: 'twisting' },
    returning: { text: 'Bring the hand back', kind: 'idle' },
  })[phase];

/** A setup instruction written for the usual roles, with left and right swapped when the hands are. */
const forHands = (text: string, swapped: boolean) =>
  swapped ? text.replace(/\b(Left|left|Right|right)\b/g, (w) => ({ Left: 'Right', left: 'right', Right: 'Left', right: 'left' })[w as 'Left']) : text;

/** What the page says briefly after a twist: the move made, or why none was. */
interface Toast {
  readonly id: number;
  readonly text: string;
  readonly made: boolean;
}

/** How long the move notice stays up. */
const TOAST_MS = 1400;
/** Twists kept in the log. */
const LOG_LENGTH = 20;

/** One time the camera is on. Everything started for it is stopped through `stops`. */
interface Run {
  stopped: boolean;
  stream: MediaStream | null;
  readonly stops: (() => void)[];
}

/** The part of a video element that requestVideoFrameCallback adds, where the browser has it. */
type FrameCallbackVideo = HTMLVideoElement & {
  requestVideoFrameCallback?(callback: (now: number, metadata: { presentedFrames: number }) => void): number;
  cancelVideoFrameCallback?(handle: number): void;
};

const DEGREE = Math.PI / 180;
/** The slider's steps: 0 to SLIDER_STEPS is 1x to 10x, logarithmically. */
const SLIDER_STEPS = 1000;
const fixed = (n: number, digits = 1) => (Number.isFinite(n) ? n.toFixed(digits) : '–');
const times = ({ mean, max }: Summary) => `${fixed(mean)} ms on average, ${fixed(max)} ms at most`;
const timesOver = (s: number) => (s >= 9.95 ? '10×' : `${s.toFixed(1)}×`);

export default function LabHandsPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackerRef = useRef<Promise<TrackerClient> | null>(null);
  const leftRef = useRef(false);
  const runRef = useRef<Run | null>(null);
  const [phase, setPhase] = useState<Phase>('off');
  const [problem, setProblem] = useState<string | null>(null);
  const [mirrored, setMirrored] = useState(true);
  const mirroredRef = useRef(mirrored);
  mirroredRef.current = mirrored;
  const [smooth, setSmooth] = useState(true);
  const smoothRef = useRef(smooth);
  smoothRef.current = smooth;
  const [turning, setTurning] = useState(false);
  const { cube, move, double, undo, reset } = useFreeCube();
  useMoveKeys(move, double, undo);
  const cubeRef = useRef<Cube3DHandle>(null);
  /** The 3D camera in the default view: what "the face on the right" is measured against (moves.ts). */
  const defaultCameraRef = useRef<Quat | null>(null);
  const [calibration, setCalibration] = useState<Calibration | null>(() => loadCalibration());
  const [calibrationNotes, setCalibrationNotes] = useState<readonly string[]>([]);
  /** The setup, while it runs (stepped with every tracked frame). */
  const calibratingRef = useRef<CalibrationState | null>(null);
  const gripRef = useRef<GripSettings>(calibratedGrip(calibration));
  const layerGripRef = useRef<GripSettings>(calibratedLayerGrip(calibration));
  const [swapped, setSwappedState] = useState(() => loadSwapped());
  const rolesRef = useRef<Roles>(rolesFor(swapped));
  rolesRef.current = rolesFor(swapped);
  const [twistSettings, setTwistSettings] = useState<TwistSettings>(TWIST);
  const [click, setClickState] = useState(() => loadClick());
  const clickRef = useRef(click);
  clickRef.current = click;
  const clickerRef = useRef(new Clicker());
  const twistSettingsRef = useRef(twistSettings);
  twistSettingsRef.current = twistSettings;
  const [log, setLog] = useState<readonly Detection[]>([]);
  const [toast, setToast] = useState<Toast | null>(null);
  const recorderRef = useRef(new HandsRecorder());
  /** Guided recording: the session under way (or last stopped), what it shows, and whether its clips are saved. */
  const sessionRef = useRef<RecordingSession | null>(null);
  const [recording, setRecording] = useState<{ readonly view: SessionView; readonly now: number } | null>(null);
  const [sessionNumber, setSessionNumber] = useState<1 | 2>(1);
  const [sessionSaved, setSessionSaved] = useState<string | null>(null);
  const unsavedRef = useRef(false);
  const showSession = useCallback((now: number) => {
    const session = sessionRef.current;
    setRecording(session ? { view: session.view(), now } : null);
  }, []);

  // Keep the cube's layers turning (for measuring), through the same entry point as every other move.
  useEffect(() => {
    if (!turning) return;
    let next = 0;
    const timer = window.setInterval(() => move(TURNING[next++ % TURNING.length]), TURN_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [turning, move]);

  // The click's audio goes with the page.
  useEffect(() => {
    const clicker = clickerRef.current;
    return () => clicker.close();
  }, []);

  // The camera as the 3D view first shows the cube, before any dragging.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      defaultCameraRef.current ??= cubeRef.current?.cameraRotation() ?? null;
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // The move notice goes after a moment.
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast((current) => (current?.id === toast.id ? null : current)), TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);
  /** The cube's rotation and the hold it follows. Kept while the camera is off, so the cube stays where it was left. */
  const viewRef = useRef<ViewState>(STRAIGHT);
  /** The rotation last given to the 3D view. */
  const shownRef = useRef<Quat>(IDENTITY);
  const [feel, setFeelState] = useState<Feel>(() => loadFeel());
  const feelRef = useRef(feel);
  feelRef.current = feel;
  const setFeel = (next: Feel) => {
    setFeelState(next);
    saveFeel(next);
  };

  /** Show the cube as the view says it is at `now` (part way through a snap, say). */
  const show = useCallback((now: number) => {
    const shown = shownCube(viewRef.current, now);
    if (shown === shownRef.current) return;
    shownRef.current = shown;
    cubeRef.current?.setView(shown);
  }, []);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [readout, setReadout] = useState<Readout | null>(null);

  const stop = useCallback(() => {
    const run = runRef.current;
    runRef.current = null;
    if (run) {
      run.stopped = true;
      for (const stopping of run.stops) stopping();
      stopCamera(run.stream, videoRef.current);
      run.stream = null;
    }
    // A layer shown turned with the wrist goes back.
    for (const face of FACES) cubeRef.current?.previewLayer(face, 0);
    // The cube stays where it is (at the end of a snap, if one was under way); the next hold starts afresh.
    viewRef.current = { cube: viewRef.current.cube, hold: null, grip: null, snap: null };
    show(performance.now());
    const canvas = canvasRef.current;
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setPhase((phase) => (phase === 'failed' ? phase : 'off'));
    setReadout(null);
    // A recording waits for the camera to come back.
    if (sessionRef.current?.active) {
      sessionRef.current.pause();
      showSession(performance.now());
    }
  }, [show, showSession]);

  /** Close the tracker's worker; the next start makes a new one. */
  const dropTracker = () => {
    const tracker = trackerRef.current;
    trackerRef.current = null;
    tracker?.then((client) => client.close(), () => undefined);
  };

  // Leaving the page turns the camera off and stops the tracker's worker.
  useEffect(() => {
    leftRef.current = false;
    window.addEventListener('pagehide', stop);
    return () => {
      leftRef.current = true;
      window.removeEventListener('pagehide', stop);
      stop();
      dropTracker();
    };
  }, [stop]);

  /** The tracker, started on first use and kept while the page is open. */
  const loadTracker = (): Promise<TrackerClient> => {
    if (trackerRef.current) return trackerRef.current;
    const started = performance.now();
    const loading = import('./trackerClient')
      .then(({ startTracker }) => startTracker())
      .then((tracker) => {
        if (leftRef.current) tracker.close();
        else setLoaded({ delegate: tracker.delegate, totalMs: performance.now() - started, runtimeAndModelMs: tracker.loadMs });
        return tracker;
      });
    trackerRef.current = loading;
    // A tracker that failed to load is tried again on the next start.
    loading.catch(() => {
      if (trackerRef.current === loading) trackerRef.current = null;
    });
    return loading;
  };

  const start = async () => {
    const video = videoRef.current as FrameCallbackVideo;
    const canvas = canvasRef.current!;
    const unavailable = cameraUnavailable({ isSecureContext: window.isSecureContext, hasGetUserMedia: !!navigator.mediaDevices?.getUserMedia });
    if (unavailable) {
      setProblem(unavailable.message);
      setPhase('failed');
      return;
    }
    setProblem(null);
    setPhase('starting');
    const run: Run = { stopped: false, stream: null, stops: [] };
    runRef.current = run;
    const fail = (message: string) => {
      setProblem(message);
      setPhase('failed');
      if (runRef.current === run) stop();
    };

    // The tracker loads while the browser asks for the camera.
    const trackerReady = loadTracker();
    trackerReady.catch(() => undefined);
    try {
      run.stream = await startCamera(video);
    } catch (error) {
      fail(describeCameraError(error).message);
      return;
    }
    if (run.stopped) {
      // Turned off, or the page was left, while the camera was starting.
      stopCamera(run.stream, videoRef.current);
      return;
    }
    let tracker: TrackerClient;
    try {
      tracker = await trackerReady;
    } catch (error) {
      fail(`The hand tracker could not be loaded: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    if (run.stopped) return;
    setPhase('running');

    const ctx = canvas.getContext('2d')!;
    const tracked = new RateMeter();
    const trackTime = new DurationMeter();
    const roundTrip = new DurationMeter();
    const pageFrames = new RateMeter();
    const pageWork = new DurationMeter();
    const presented: { t: number; frames: number }[] = [];
    const wobble = new DurationMeter();
    /** Smoothing and the hold start afresh with each run; the cube's view carries over (viewRef). */
    let pipe: HandsState = START;
    /** The roles the state was built with: after "Swap hands", the grips and the roll start afresh. */
    let rolesSeen = rolesRef.current;
    let twistSeen: TwistFeatures | null = null;
    let previewSeen = 0;
    /** The engine's move the current twist made, for a half turn to double. */
    let lastHandMove: Move | null = null;
    /** The layer shown turned with the wrist now (the live layer), and until when to leave it to a move's own turn. */
    let layerShown: Face | null = null;
    let holdPreviewUntil = 0;
    let detections = 0;
    let hands = '–';
    let lastVideoTime = -1;
    /** A camera frame came while the tracker was busy: the newest one goes over as soon as it is free. */
    let skipped = false;

    const handOver = (t: number) => {
      const before = performance.now();
      const tracking = tracker.track(video, t);
      const handOffMs = performance.now() - before;
      tracking?.then((result) => onTracked(result, handOffMs), onTrackFailed);
    };

    const onTracked = (result: TrackedFrame, handOffMs: number) => {
      if (run.stopped) return;
      const before = performance.now();
      tracked.tick(before);
      trackTime.add(result.trackMs, before);
      roundTrip.add(result.roundTripMs, before);
      const previous = viewRef.current;
      if (rolesRef.current !== rolesSeen) {
        pipe = START;
        rolesSeen = rolesRef.current;
      }
      const stepped = stepHands({ ...pipe, view: previous }, result.frame, {
        smooth: smoothRef.current,
        feel: feelRef.current,
        camera: cubeRef.current?.cameraRotation() ?? IDENTITY,
        twist: twistSettingsRef.current,
        grip: gripRef.current,
        layerGrip: layerGripRef.current,
        roles: rolesRef.current,
      });
      pipe = stepped.state;
      viewRef.current = pipe.view;
      show(before);
      // A step of following: how far the cube moved, which at rest is its wobble.
      if (previous.grip && pipe.view.grip) wobble.add(angleBetween(previous.cube, pipe.view.cube) / DEGREE, before);
      const frame = stepped.frame;
      twistSeen = stepped.twist;
      previewSeen = stepped.preview;
      recorderRef.current.add(result.frame);
      showLayer(stepped.preview, before);
      const session = sessionRef.current;
      if (session?.step(result.frame)) {
        unsavedRef.current = true;
        showSession(performance.now());
      }
      if (calibratingRef.current) onCalibrating(stepped.state, stepped.twist?.twist ?? null, stepped.twist?.swing ?? null, frame.t);
      // While recording, the detector says nothing, so that the hands move as they would without it.
      else if (stepped.outcome && !session?.inProgress) onTwist(stepped.outcome);
      hands = frame.hands.length === 0 ? 'none' : frame.hands.map((hand) => `${hand.side.toLowerCase()} (${hand.sideScore.toFixed(2)})`).join(', ');
      drawHands(ctx, frame, tracker.bones, mirroredRef.current);
      pageWork.add(handOffMs + performance.now() - before, before);
      if (skipped) {
        // Without this, the tracker would sit idle until the camera's next frame (up to 33 ms).
        skipped = false;
        handOver(performance.now());
      }
    };

    /**
     * The live layer: the layer on the user's right shown turned by `degrees` (+ the way of R) on the cube itself, display
     * only. Not while recording or calibrating (the hands should move as they would without it), nor when it is not clear
     * which face is on the right.
     */
    const showLayer = (degrees: number, now: number) => {
      const shown3d = cubeRef.current;
      if (!shown3d || now < holdPreviewUntil) return;
      const off = degrees === 0 || sessionRef.current?.inProgress || calibratingRef.current !== null;
      const camera = shown3d.cameraRotation() ?? IDENTITY;
      const mapped = off ? null : engineMove('R', 1, shownRef.current, camera, defaultCameraRef.current ?? camera);
      const face = mapped?.move ? mapped.face : null;
      if (layerShown && layerShown !== face) shown3d.previewLayer(layerShown, 0);
      layerShown = face;
      // Clockwise, seen from outside the face, is a negative turn about its outward axis.
      if (face) shown3d.previewLayer(face, (-degrees * Math.PI) / 180);
    };

    /** A move landed: its layer lights up, and the live layer is left to the move's own turn for a moment. */
    const landed = (face: Face) => {
      holdPreviewUntil = performance.now() + PREVIEW_HOLD_MS;
      layerShown = null;
      cubeRef.current?.highlightLayer(face, HIGHLIGHT_MS);
    };

    /** One frame of the setup; at its end, the limits it found are kept and used. */
    const onCalibrating = (state: HandsState, twist: number | null, swing: number | null, t: number) => {
      const before = calibratingRef.current!;
      const roles = rolesRef.current;
      const now = stepCalibration(before, { t, rotatorCurl: state.grips[roles.rotator].curl, layerCurl: state.grips[roles.layer].curl, twist, swing });
      calibratingRef.current = now;
      // From the rolls on, the user's own grips count, so that their hand on the cube is seen as on it.
      if (before.step === 'grip' && now.step !== 'grip') {
        const provisional = calibrationResult(now).calibration;
        gripRef.current = calibratedGrip(provisional);
        layerGripRef.current = calibratedLayerGrip(provisional);
      }
      if (now.step === 'done') {
        const { calibration: found, notes } = calibrationResult(now);
        calibratingRef.current = null;
        saveCalibration(found);
        setCalibration(found);
        setCalibrationNotes(notes);
        gripRef.current = calibratedGrip(found);
        layerGripRef.current = calibratedLayerGrip(found);
      }
    };

    /** A twist ended: make its move (as the user sees the cube) or say why not, and log it. */
    const onTwist = (outcome: TwistOutcome) => {
      let made: string | null = null;
      let reason = outcome.reason;
      if (outcome.double) {
        // The twist went on to a half turn: the move just made becomes one, as the key "2" does.
        if (lastHandMove) {
          double();
          made = formatMove({ face: lastHandMove.face, turns: 2 });
          landed(lastHandMove.face);
          lastHandMove = null;
        } else {
          reason = 'no move to make a half turn of';
        }
      } else if (outcome.move) {
        const camera = cubeRef.current?.cameraRotation() ?? IDENTITY;
        const mapped = engineMove('R', outcome.move === 'R' ? 1 : 3, shownRef.current, camera, defaultCameraRef.current ?? camera);
        if (mapped.move) {
          move(mapped.move);
          made = formatMove(mapped.move);
          lastHandMove = mapped.move;
          landed(mapped.move.face);
        } else {
          reason = mapped.reason;
        }
      }
      if (made && clickRef.current) clickerRef.current.click();
      const id = ++detections;
      const at = new Date().toLocaleTimeString(undefined, { hour12: false }) + `.${String(new Date().getMilliseconds()).padStart(3, '0').slice(0, 1)}`;
      const handsMade = outcome.double && outcome.move ? `${outcome.move.replace("'", '')}2` : outcome.move;
      setLog((current) => [{ id, at, viewMove: handsMade, made, reason, peak: outcome.peak, swing: outcome.swing, ms: outcome.ms }, ...current].slice(0, LOG_LENGTH));
      setToast({
        id,
        made: made !== null,
        // A roll too slow to count says what to do about it, for anyone new to this.
        text: made ? (made === handsMade ? made : `${handsMade} (the cube's ${made})`) : reason === TOO_SLOW ? 'Twist a little quicker' : `No move: ${reason}`,
      });
    };

    const onTrackFailed = (error: unknown) => {
      if (run.stopped) return;
      dropTracker();
      fail(`Hand tracking stopped: ${error instanceof Error ? error.message : String(error)}`);
    };

    // Each new camera frame goes to the tracker; one that comes while it is busy waits for it, and only the newest.
    const onFrame = (now: number, metadata?: { presentedFrames: number }) => {
      if (run.stopped) return;
      requestFrame();
      if (metadata) {
        presented.push({ t: now, frames: metadata.presentedFrames });
        while (presented.length > 1 && now - presented[0].t > 1000) presented.shift();
      } else if (video.currentTime === lastVideoTime) {
        return; // no new frame since the last screen frame
      }
      lastVideoTime = video.currentTime;
      if (tracker.busy) skipped = true;
      else handOver(now);
    };
    let frameHandle = 0;
    const requestFrame = () => {
      frameHandle = video.requestVideoFrameCallback ? video.requestVideoFrameCallback(onFrame) : requestAnimationFrame((t) => onFrame(t));
    };
    requestFrame();
    run.stops.push(() => (video.cancelVideoFrameCallback ? video.cancelVideoFrameCallback(frameHandle) : cancelAnimationFrame(frameHandle)));

    // How often the page itself gets to draw: anything holding up the page shows here first.
    let pageHandle = 0;
    const onPageFrame = (t: number) => {
      pageFrames.tick(t);
      // A snap eases the cube at the screen's own rate, between tracked frames.
      show(t);
      pageHandle = requestAnimationFrame(onPageFrame);
    };
    pageHandle = requestAnimationFrame(onPageFrame);
    run.stops.push(() => cancelAnimationFrame(pageHandle));

    const readouts = window.setInterval(() => {
      const now = performance.now();
      const view = viewRef.current;
      const turned = turnSinceHold(view);
      const first = presented[0];
      const last = presented[presented.length - 1];
      setReadout({
        resolution: `${video.videoWidth} × ${video.videoHeight}`,
        cameraFps: first && last && last.t > first.t ? ((last.frames - first.frames) * 1000) / (last.t - first.t) : null,
        trackedFps: tracked.perSecond(now),
        trackMs: trackTime.summary(now),
        roundTripMs: roundTrip.summary(now),
        pageFps: pageFrames.perSecond(now),
        pageMs: pageWork.summary(now),
        hands,
        rotating: pipe.rotating,
        grips: {
          Left: { gripping: pipe.grips.Left.gripping, changing: pipe.grips.Left.changingSince !== null, curl: pipe.grips.Left.curl },
          Right: { gripping: pipe.grips.Right.gripping, changing: pipe.grips.Right.changingSince !== null, curl: pipe.grips.Right.curl },
        },
        turned: turned ? { degrees: turned.degrees, how: turned.axis ? describeAxis(turned.axis) : '' } : null,
        wobble: wobble.summary(now),
        twistPhase: pipe.twist.phase,
        preview: previewSeen,
        calibrating: calibratingRef.current
          ? {
              ask: calibratingRef.current.step === 'done' ? '' : forHands(CALIBRATION_STEPS[calibratingRef.current.step].ask, rolesRef.current.rotator === 'Right'),
              progress: calibrationProgress(calibratingRef.current, now),
            }
          : null,
        twist: twistSeen,
        recorded: recorderRef.current.seconds(),
      });
      if (sessionRef.current?.inProgress) showSession(now);
    }, READOUT_MS);
    run.stops.push(() => window.clearInterval(readouts));
  };

  /** Start the setup (the camera must be on). */
  const calibrate = () => {
    calibratingRef.current = startCalibration(performance.now());
    setCalibrationNotes([]);
  };
  const useDefaults = () => {
    calibratingRef.current = null;
    saveCalibration(null);
    setCalibration(null);
    setCalibrationNotes([]);
    gripRef.current = calibratedGrip(null);
    layerGripRef.current = calibratedLayerGrip(null);
  };
  const setSwapped = (next: boolean) => {
    setSwappedState(next);
    saveSwapped(next);
  };
  const setClick = (on: boolean) => {
    // Switching it on is a click, which lets the browser start the audio.
    if (on) clickerRef.current.prepare();
    setClickState(on);
    saveClick(on);
  };

  /** Start a guided recording (the camera must be on). */
  const startRecording = () => {
    const before = sessionRef.current;
    if (before && unsavedRef.current && before.clipCount > 0) {
      if (!window.confirm(`Session ${before.session} has ${before.clipCount} clips that are not saved. Start again and drop them?`)) return;
    }
    calibratingRef.current = null;
    sessionRef.current = new RecordingSession(sessionNumber, performance.now(), rolesRef.current.layer);
    unsavedRef.current = false;
    setSessionSaved(null);
    showSession(performance.now());
  };
  const sessionDo = (what: 'pause' | 'resume' | 'redo' | 'stop') => {
    const session = sessionRef.current;
    if (!session) return;
    const now = performance.now();
    if (what === 'pause') session.pause();
    else if (what === 'resume') session.resume(now);
    else if (what === 'redo') session.redo(now);
    else session.stop();
    unsavedRef.current = true;
    showSession(now);
  };
  const discardRecording = () => {
    const session = sessionRef.current;
    if (session && unsavedRef.current && session.clipCount > 0 && !window.confirm(`Drop the ${session.clipCount} clips of session ${session.session}?`)) return;
    sessionRef.current = null;
    unsavedRef.current = false;
    setSessionSaved(null);
    showSession(performance.now());
  };
  /** Save the session's clips (landmarks only) as a file the user keeps. */
  const saveSession = () => {
    const session = sessionRef.current;
    if (!session) return;
    const hands = swapped ? ' Hands swapped: the right hand turns the cube, the left turns layers.' : '';
    const savedAt = new Date();
    const file = session.file(
      { swapped, smooth, feel, calibration, grip: gripRef.current, layerGrip: layerGripRef.current, twist: twistSettings },
      `Session ${session.session}, guided recording on /lab/hands. Landmarks only, no image.${hands}`,
      savedAt,
    );
    const text = JSON.stringify(file);
    const name = `hands-session-${session.session}-${savedAt.toISOString().replace(/[:.]/g, '-')}.json`;
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
    unsavedRef.current = false;
    setSessionSaved(`Saved ${file.clips.length} clips${file.finished ? ' (the whole session)' : ''} as ${name}, ${(text.length / 1e6).toFixed(1)} MB.`);
  };

  // Leaving the page with clips not saved asks first.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (unsavedRef.current && (sessionRef.current?.clipCount ?? 0) > 0) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  const straighten = () => {
    viewRef.current = STRAIGHT;
    shownRef.current = IDENTITY;
    cubeRef.current?.setView(IDENTITY);
    cubeRef.current?.resetView();
  };

  /** Save the last 30 seconds of hand data (landmarks only) as a file the user keeps. */
  const saveRecording = () => {
    const hands = swapped ? ' Hands swapped: the right hand turns the cube, the left turns layers.' : '';
    const data = recorderRef.current.take(`Recorded on /lab/hands, ${new Date().toISOString()}. Landmarks only.${hands}`);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `hands-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const running = phase === 'running';
  const roles = rolesFor(swapped);
  const rotatorName = roles.rotator.toLowerCase();
  const layerName = roles.layer.toLowerCase();
  const following = readout?.rotating ?? false;
  const layerTurning = readout?.twistPhase === 'twisting' || readout?.twistPhase === 'returning';
  const layerOn = readout ? readout.grips[roles.layer].gripping : false;
  const status = !running
    ? 'Camera off'
    : readout?.twistPhase === 'twisting'
      ? 'Layer turn: rolling…'
      : readout?.twistPhase === 'returning'
        ? 'Layer turn: bring the hand back (or take it off the cube) before the next'
        : following
          ? `Turning the cube with your ${rotatorName} hand${layerOn ? `; your ${layerName} hand is on the cube: roll its wrist to turn a layer` : ''}`
          : layerOn
            ? `${roles.layer} hand on the cube: roll its wrist for R (top away) or R' (top towards you)`
            : `Grip with your ${rotatorName} hand to turn the cube; curl three fingers of your ${layerName} hand on it to turn layers`;
  const gripText = (grip: GripReadout | undefined, side: 'Left' | 'Right') => {
    const layerHand = side === roles.layer;
    if (!grip || grip.curl === null) return 'not in view';
    const on = layerHand ? 'on the cube' : 'gripping';
    const off = layerHand ? 'off the cube' : 'open';
    const word = grip.gripping ? (grip.changing ? `${on}, letting go` : on) : grip.changing ? `${off}, curling` : off;
    return `${word} (curl ${fixed(grip.curl, 2)}${layerHand ? ', middle, ring and little fingers' : ''})`;
  };
  const session = recording?.view ?? null;
  const recordingOn = session !== null && (session.stage === 'ready' || session.stage === 'go' || session.stage === 'paused');
  const sessionLeft = session && session.stageMs > 0 ? Math.max(0, Math.ceil((session.since + session.stageMs - (recording?.now ?? 0)) / 1000)) : 0;
  const labelName = (label: ClipLabel) => (label === 'grip' ? 'grip' : label === 'move' ? 'moving the hand' : label === 'rest' ? 'resting' : label === 'flick' ? 'flicks' : label);
  const roleOf = (side: 'Left' | 'Right') => (side === roles.rotator ? 'turns the cube' : 'turns layers');
  const limitsOf = (side: 'Left' | 'Right') => {
    const g = side === roles.rotator ? gripRef.current : layerGripRef.current;
    return `on at curl ${g.enterCurl}, off at ${g.exitCurl}`;
  };

  return (
    <div className="page hands-lab">
      <h1>Hands lab</h1>
      <p className="muted">
        Hand mode prototype, hand roles (M2.5). Your {rotatorName} hand turns the cube: while it grips, the cube follows its wrist; open it and the
        cube stays. Your {layerName} hand turns layers and never the cube: curl its middle, ring and little fingers as if on the cube (thumb and
        index free), then roll the wrist: the top of the hand away from you is R, towards you R', on round to about 180° R2. Backspace or Undo
        takes a move back. Development builds only.
      </p>

      <div className="hands-controls">
        {running || phase === 'starting' ? (
          <button type="button" className="button" onClick={stop}>
            Turn off camera
          </button>
        ) : (
          <button type="button" className="button primary" onClick={() => void start()}>
            Turn on camera
          </button>
        )}
        <p className="hands-privacy">{PRIVACY}</p>
      </div>
      <div className="hands-options">
        <label>
          <input type="checkbox" checked={swapped} disabled={readout?.calibrating != null || recordingOn} onChange={(event) => setSwapped(event.target.checked)} data-stat="swap" />{' '}
          Swap hands (left-handed): the right hand turns the cube and the left hand turns layers
        </label>
        <label>
          <input type="checkbox" checked={mirrored} onChange={(event) => setMirrored(event.target.checked)} /> Show the picture mirrored, like a mirror
        </label>
        <label>
          <input type="checkbox" checked={smooth} onChange={(event) => setSmooth(event.target.checked)} /> Smooth the hands before using them (a One
          Euro filter; switch off to compare)
        </label>
        <label>
          <input type="checkbox" checked={turning} onChange={(event) => setTurning(event.target.checked)} /> Keep the cube's layers turning, so that
          it is redrawn every frame (for measuring)
        </label>
      </div>

      {phase === 'starting' && <p className="muted" role="status">Starting the camera and loading the hand tracker…</p>}
      {problem && (
        <p className="notice" role="alert">
          {problem}
        </p>
      )}

      <div className="hands-views">
        <div className={`hands-stage${mirrored ? ' mirrored' : ''}${running ? ' live' : ''}`}>
          <video ref={videoRef} muted playsInline />
          <canvas ref={canvasRef} />
          {!running && <p className="hands-stage-empty">The camera is off.</p>}
          {session && (recordingOn || session.stage === 'done') && (
            <div className={`hands-calibrating hands-recording ${session.stage}`} role="status" data-stat="recording">
              {session.stage === 'done' ? (
                <p>Session {session.session} done: all {session.total} clips. Save it below.</p>
              ) : session.task ? (
                <>
                  <p className="hands-recording-step">
                    {session.stage === 'paused' ? 'Paused' : session.stage === 'ready' ? 'Get ready' : 'Go'} · {session.of > 1 ? `${session.n} of ${session.of} · ` : ''}
                    clip {session.index + 1} of {session.total}
                  </p>
                  <p className="hands-recording-title" data-stat="recording-title">
                    {forHands(session.task.title, swapped)}
                  </p>
                  <p className="hands-recording-ask">{forHands(session.task.ask, swapped)}</p>
                  {session.note && <p className="hands-recording-note">{session.note}</p>}
                  {session.stage !== 'paused' && (
                    <div className="hands-calibrating-bar">
                      <span
                        key={`${session.index}-${session.stage}-${session.since}`}
                        className="hands-recording-fill"
                        style={{ animationDuration: `${session.stageMs}ms` }}
                      />
                    </div>
                  )}
                  {session.stage === 'go' && session.stageMs > 10_000 && <p className="hands-recording-step">{sessionLeft} s left</p>}
                </>
              ) : null}
              <div className="hands-cube-buttons">
                {session.stage === 'paused' ? (
                  <button type="button" className="button small" onClick={() => sessionDo('resume')} disabled={!running}>
                    Resume
                  </button>
                ) : session.stage !== 'done' ? (
                  <button type="button" className="button small" onClick={() => sessionDo('pause')}>
                    Pause
                  </button>
                ) : null}
                <button type="button" className="button small" onClick={() => sessionDo('redo')} disabled={!running || session.clips === 0}>
                  Redo the last one
                </button>
                {session.stage !== 'done' && (
                  <button type="button" className="button small" onClick={() => sessionDo('stop')}>
                    Stop
                  </button>
                )}
              </div>
            </div>
          )}
          {readout?.calibrating && (
            <div className="hands-calibrating" role="status" data-stat="calibrating">
              <p>{readout.calibrating.ask}</p>
              <div className="hands-calibrating-bar">
                <span style={{ width: `${Math.round(readout.calibrating.progress * 100)}%` }} />
              </div>
              <button type="button" className="button small" onClick={() => (calibratingRef.current = null)}>
                Stop
              </button>
            </div>
          )}
        </div>
        <div className="hands-cube-column">
          <div className="hands-cube">
            <Cube3D ref={cubeRef} state={cube.state} transition={cube.transition} />
            {running && readout && !recordingOn && (
              <p className={`hands-ready ${readySays(readout.twistPhase, layerName).kind}`} data-stat="ready">
                {readySays(readout.twistPhase, layerName).text}
              </p>
            )}
            {toast && !recordingOn && (
              <p className={`hands-toast${toast.made ? '' : ' refused'}`} role="status" data-stat="toast" key={toast.id}>
                {toast.text}
              </p>
            )}
          </div>
          <div className="hands-cube-buttons">
            <button type="button" className="button small" onClick={straighten}>
              Straighten the cube
            </button>
            <button type="button" className="button small" onClick={undo} disabled={cube.made.length === 0}>
              Undo
            </button>
            <button type="button" className="button small" onClick={reset} disabled={cube.made.length === 0}>
              Solved again
            </button>
          </div>
          <p className="hands-moves" data-stat="moves">
            {cube.made.length === 0 ? 'No moves yet.' : `${cube.made.length} moves: ${cube.made.map(formatMove).join(' ')}`}
          </p>
          <MoveButtons onMove={move} disabled={false} />
          <fieldset className="hands-feel">
            <legend>How the cube turns in your hands</legend>
            <label className="hands-sensitivity">
              <span>
                Sensitivity <strong data-stat="sensitivity">{timesOver(feel.sensitivity)}</strong>
              </span>
              <input
                type="range"
                min={0}
                max={SLIDER_STEPS}
                step={1}
                value={Math.round(positionOf(feel.sensitivity) * SLIDER_STEPS)}
                onChange={(event) => setFeel({ ...feel, sensitivity: sensitivityAt(Number(event.target.value) / SLIDER_STEPS) })}
              />
            </label>
            <p className="hands-feel-note">1× turns it as far as your hands turn, like a real cube; 10× turns it ten times as far.</p>
            <label>
              <input type="checkbox" checked={feel.acceleration} onChange={(event) => setFeel({ ...feel, acceleration: event.target.checked })} />{' '}
              Acceleration: slow turns stay 1:1, fast ones go up to the sensitivity
            </label>
            <label>
              <input type="checkbox" checked={feel.snap} onChange={(event) => setFeel({ ...feel, snap: event.target.checked })} /> Snap straight
              when you let go
            </label>
            <label>
              <input type="checkbox" checked={click} onChange={(event) => setClick(event.target.checked)} /> A soft click when a move lands
            </label>
          </fieldset>
          <fieldset className="hands-feel" data-stat="calibration">
            <legend>Fitted to your hands</legend>
            {calibration ? (
              <p className="hands-feel-note">
                Calibrated {new Date(calibration.at).toLocaleString()}. The {rotatorName} hand grips at curl {calibration.enterCurl}, lets go at{' '}
                {calibration.exitCurl} (open {calibration.measured.openCurl ?? '–'}, gripping {calibration.measured.gripCurl ?? '–'}). The {layerName} hand is
                on the cube at {calibration.layerEnterCurl}, off at {calibration.layerExitCurl} (open {calibration.measured.layerOpenCurl ?? '–'}, on{' '}
                {calibration.measured.layerOnCurl ?? '–'}). Your rolls: R {calibration.measured.peakR}°, R' {calibration.measured.peakRPrime}°, up to{' '}
                {calibration.measured.maxSwing}° off their axis (a roll counts at {TWIST.twistDegrees}° for everyone; it is not fitted to your hands).
              </p>
            ) : (
              <p className="hands-feel-note">Not calibrated: the defaults are used (grips at curl {GRIP.enterCurl}, a roll counts at {TWIST.twistDegrees}°).</p>
            )}
            {calibrationNotes.map((note) => (
              <p key={note} className="hands-feel-note">
                {note}
              </p>
            ))}
            <div className="hands-cube-buttons">
              <button type="button" className="button small" onClick={calibrate} disabled={!running || !!readout?.calibrating || recordingOn}>
                {calibration ? 'Recalibrate' : 'Calibrate (15 s)'}
              </button>
              {calibration && (
                <button type="button" className="button small" onClick={useDefaults}>
                  Use the defaults
                </button>
              )}
            </div>
            {!running && <p className="hands-feel-note">Turn the camera on first.</p>}
          </fieldset>
          <fieldset className="hands-feel" data-stat="record">
            <legend>Record your hands, to tune the detector</legend>
            <p className="hands-feel-note">
              About 8 minutes. The page asks for {SESSION_COUNTS.R} R, {SESSION_COUNTS["R'"]} R' and {SESSION_COUNTS.R2} R2, one at a time ("Get ready", then
              "Go": one roll and back), then about a minute each of anything but a layer turn: adjusting your grip, moving your {layerName} hand about,
              resting, and index-finger flicks. Each clip is kept with what was asked. While it records, no move is made. Pause, or redo the last
              one, at any time.
            </p>
            <p className="hands-feel-note">
              Landmarks only (21 points per hand, as numbers), never an image; kept in this page until you save them as a file, and sent nowhere.
            </p>
            <div className="hands-session-choice" role="radiogroup" aria-label="Which session">
              {([1, 2] as const).map((n) => (
                <label key={n}>
                  <input type="radio" name="hands-session" checked={sessionNumber === n} disabled={recordingOn} onChange={() => setSessionNumber(n)} /> Session {n}
                  {n === 1 ? ' (to tune on)' : ' (to test on; record it separately, another time)'}
                </label>
              ))}
            </div>
            <div className="hands-cube-buttons">
              <button type="button" className="button small" onClick={startRecording} disabled={!running || recordingOn || !!readout?.calibrating} data-stat="record-start">
                Start session {sessionNumber} ({SESSION_PLAN.length} clips)
              </button>
              {session && session.clips > 0 && (
                <button type="button" className="button small primary" onClick={saveSession} data-stat="record-save">
                  Save session {session.session}
                </button>
              )}
              {session && !recordingOn && (
                <button type="button" className="button small" onClick={discardRecording}>
                  Discard
                </button>
              )}
            </div>
            {session && (
              <p className="hands-feel-note" data-stat="record-summary">
                Session {session.session}: {session.clips} of {session.total} clips (
                {CLIP_LABELS.map((label) => `${labelName(label)} ${session.recorded[label]}`).join(', ')}), {fixed(session.seconds, 0)} s of hand data
                {session.stage === 'stopped' ? '; stopped' : session.stage === 'done' ? '; done' : ''}.
              </p>
            )}
            {sessionSaved && <p className="hands-feel-note" data-stat="record-saved">{sessionSaved}</p>}
            {!running && <p className="hands-feel-note">Turn the camera on first.</p>}
          </fieldset>
        </div>
      </div>

      <div className={`hands-hold ${following ? 'holding' : layerTurning || layerOn ? 'layer' : 'not-holding'}`} role="status" data-stat="mode">
        {status}
      </div>

      <dl className="hands-readout">
        <div>
          <dt>
            Left hand (as you see your own hands): {roleOf('Left')}; {limitsOf('Left')}
          </dt>
          <dd data-stat="grip-left" data-role={roles.rotator === 'Left' ? 'rotator' : 'layer'}>
            {readout ? gripText(readout.grips.Left, 'Left') : '–'}
          </dd>
        </div>
        <div>
          <dt>
            Right hand: {roleOf('Right')}; {limitsOf('Right')}
          </dt>
          <dd data-stat="grip-right" data-role={roles.rotator === 'Right' ? 'rotator' : 'layer'}>
            {readout ? gripText(readout.grips.Right, 'Right') : '–'}
          </dd>
        </div>
        <div>
          <dt>Turned since you first gripped (the hold lasts while a hand grips)</dt>
          <dd data-stat="turned">{readout?.turned ? `${fixed(readout.turned.degrees, 0)}°${readout.turned.how ? `, mostly ${readout.turned.how}` : ''}` : '–'}</dd>
        </div>
        <div>
          <dt>Wobble: the cube's turn per tracked frame while it follows (hold still to read it)</dt>
          <dd data-stat="wobble">
            {readout && readout.wobble.count > 0 ? `${fixed(readout.wobble.mean, 2)}° on average, ${fixed(readout.wobble.max, 2)}° at most (last second)` : '–'}
          </dd>
        </div>
        <div>
          <dt>Camera</dt>
          <dd data-stat="camera">{readout ? `${readout.resolution}, ${readout.cameraFps === null ? '–' : fixed(readout.cameraFps)} frames/s` : '–'}</dd>
        </div>
        <div>
          <dt>Frames tracked</dt>
          <dd data-stat="tracked-fps">{readout ? `${fixed(readout.trackedFps)} /s` : '–'}</dd>
        </div>
        <div>
          <dt>Tracking time per frame (in the background thread)</dt>
          <dd data-stat="track-ms">{readout ? `${times(readout.trackMs)} (last second)` : '–'}</dd>
        </div>
        <div>
          <dt>From camera frame to its hands</dt>
          <dd data-stat="round-trip">{readout ? `${times(readout.roundTripMs)} (last second)` : '–'}</dd>
        </div>
        <div>
          <dt>Page frames</dt>
          <dd data-stat="page-fps">{readout ? `${fixed(readout.pageFps)} /s (the screen's own rate is the most it can be)` : '–'}</dd>
        </div>
        <div>
          <dt>Hand mode's work on the page, per tracked frame</dt>
          <dd data-stat="page-ms">{readout ? `${times(readout.pageMs)} (last second)` : '–'}</dd>
        </div>
        <div>
          <dt>Tracker</dt>
          <dd data-stat="tracker">
            {loaded
              ? `runs in a background thread, on the ${loaded.delegate === 'GPU' ? 'graphics card' : 'processor'}; ready ${fixed(loaded.totalMs / 1000, 2)} s after the click (runtime and model ${fixed(loaded.runtimeAndModelMs / 1000, 2)} s)`
              : 'not loaded yet'}
          </dd>
        </div>
        <div>
          <dt>Hands</dt>
          <dd data-stat="hands">{readout?.hands ?? '–'}</dd>
        </div>
      </dl>

      <TwistPanel
        phase={readout?.twistPhase ?? null}
        features={readout?.twist ?? null}
        settings={twistSettings}
        onSettings={setTwistSettings}
        log={log}
        recorded={readout?.recorded ?? 0}
        preview={readout?.preview ?? 0}
        onSave={saveRecording}
      />
    </div>
  );
}
