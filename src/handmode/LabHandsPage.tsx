/**
 * /lab/hands: hand mode's first spike (milestone M0, docs/hand-mode-plan.md).
 * The webcam, the tracked hands drawn over it, whether the user is holding the
 * imaginary cube, and how fast it all runs. Development builds only, or a build
 * made with VITE_HANDMODE=1.
 *
 * The tracker (the library, its runtime and the model: about 10 MB to fetch the
 * first time from a server that compresses, 23 MB from one that does not) is
 * loaded only when the camera is turned on.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { cameraUnavailable, describeCameraError, startCamera, stopCamera } from './camera';
import { NOT_HOLDING, measureHold, stepClutch, type ClutchState, type HoldMeasure } from './clutch';
import { CLUTCH } from './config';
import { drawHands } from './drawHands';
import { DurationMeter, RateMeter } from './rate';
import type { Tracker } from './tracker';
import './handmode.css';

const PRIVACY = 'Hand tracking runs entirely in this browser: no camera image or video is ever stored or sent anywhere.';
/** How often the numbers on the page are refreshed. The drawing follows every frame. */
const READOUT_MS = 250;

type Phase = 'off' | 'starting' | 'running' | 'failed';

interface Loaded {
  readonly delegate: 'GPU' | 'CPU';
  /** From the click to a tracker ready to use. */
  readonly totalMs: number;
  /** Of that, starting the runtime and the model (the rest is fetching the library). */
  readonly runtimeAndModelMs: number;
}

interface Readout {
  readonly resolution: string;
  readonly cameraFps: number | null;
  readonly trackedFps: number;
  readonly trackMs: { readonly mean: number; readonly max: number };
  readonly hands: string;
  readonly clutch: ClutchState;
  readonly measure: HoldMeasure | null;
}

/** The part of a video element that requestVideoFrameCallback adds, where the browser has it. */
type FrameCallbackVideo = HTMLVideoElement & {
  requestVideoFrameCallback?(callback: (now: number, metadata: { presentedFrames: number }) => void): number;
  cancelVideoFrameCallback?(handle: number): void;
};

const fixed = (n: number, digits = 1) => (Number.isFinite(n) ? n.toFixed(digits) : '–');

export default function LabHandsPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const trackerRef = useRef<Tracker | null>(null);
  const runRef = useRef<{ stream: MediaStream | null; handle: number | null; stopped: boolean }>({ stream: null, handle: null, stopped: true });
  const [phase, setPhase] = useState<Phase>('off');
  const [problem, setProblem] = useState<string | null>(null);
  const [mirrored, setMirrored] = useState(true);
  const mirroredRef = useRef(mirrored);
  mirroredRef.current = mirrored;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [readout, setReadout] = useState<Readout | null>(null);

  const stop = useCallback(() => {
    const run = runRef.current;
    run.stopped = true;
    const video = videoRef.current as FrameCallbackVideo | null;
    if (run.handle !== null) {
      if (video?.cancelVideoFrameCallback) video.cancelVideoFrameCallback(run.handle);
      else cancelAnimationFrame(run.handle);
    }
    run.handle = null;
    stopCamera(run.stream, video);
    run.stream = null;
    const canvas = canvasRef.current;
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setPhase((phase) => (phase === 'failed' ? phase : 'off'));
    setReadout(null);
  }, []);

  // Leaving the page turns the camera off and frees the tracker.
  useEffect(() => {
    window.addEventListener('pagehide', stop);
    return () => {
      window.removeEventListener('pagehide', stop);
      stop();
      trackerRef.current?.close();
      trackerRef.current = null;
    };
  }, [stop]);

  const loadTracker = async (): Promise<Tracker> => {
    if (trackerRef.current) return trackerRef.current;
    const started = performance.now();
    const { createTracker } = await import('./tracker');
    const tracker = await createTracker();
    trackerRef.current = tracker;
    setLoaded({ delegate: tracker.delegate, totalMs: performance.now() - started, runtimeAndModelMs: tracker.loadMs });
    return tracker;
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
    const run = runRef.current;
    run.stopped = false;

    // The tracker loads while the browser asks for the camera.
    const trackerReady = loadTracker();
    trackerReady.catch(() => undefined);
    try {
      run.stream = await startCamera(video);
    } catch (error) {
      setProblem(describeCameraError(error).message);
      setPhase('failed');
      run.stopped = true;
      return;
    }
    let tracker: Tracker;
    try {
      tracker = await trackerReady;
    } catch (error) {
      stopCamera(run.stream, video);
      run.stream = null;
      run.stopped = true;
      setProblem(`The hand tracker could not be loaded: ${error instanceof Error ? error.message : String(error)}`);
      setPhase('failed');
      return;
    }
    if (run.stopped) return; // turned off, or the page was left, while loading
    setPhase('running');

    const ctx = canvas.getContext('2d')!;
    const tracked = new RateMeter();
    const presented: { t: number; frames: number }[] = [];
    const trackTime = new DurationMeter();
    let clutch: ClutchState = NOT_HOLDING;
    let measure: HoldMeasure | null = null;
    let lastReadout = 0;
    let lastVideoTime = -1;

    const onFrame = (now: number, metadata?: { presentedFrames: number }) => {
      if (run.stopped) return;
      if (metadata || video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        const { frame, ms } = tracker.track(video, now);
        tracked.tick(now);
        trackTime.add(ms, now);
        if (metadata) {
          presented.push({ t: now, frames: metadata.presentedFrames });
          while (presented.length > 1 && now - presented[0].t > 1000) presented.shift();
        }
        const measured = measureHold(frame);
        clutch = stepClutch(clutch, measured, frame.t);
        measure = 'reason' in measured ? null : measured;
        drawHands(ctx, frame, tracker.bones, mirroredRef.current);
        if (now - lastReadout >= READOUT_MS) {
          lastReadout = now;
          const first = presented[0];
          const last = presented[presented.length - 1];
          setReadout({
            resolution: `${video.videoWidth} × ${video.videoHeight}`,
            cameraFps: first && last && last.t > first.t ? ((last.frames - first.frames) * 1000) / (last.t - first.t) : null,
            trackedFps: tracked.perSecond(now),
            trackMs: trackTime.summary(now),
            hands: frame.hands.length === 0 ? 'none' : frame.hands.map((hand) => `${hand.side.toLowerCase()} (${hand.sideScore.toFixed(2)})`).join(', '),
            clutch,
            measure,
          });
        }
      }
      run.handle = video.requestVideoFrameCallback ? video.requestVideoFrameCallback(onFrame) : requestAnimationFrame((t) => onFrame(t));
    };
    run.handle = video.requestVideoFrameCallback ? video.requestVideoFrameCallback(onFrame) : requestAnimationFrame((t) => onFrame(t));
  };

  const running = phase === 'running';
  const holding = readout?.clutch.holding ?? false;
  const limits = CLUTCH.enter;

  return (
    <div className="page hands-lab">
      <h1>Hands lab</h1>
      <p className="muted">
        Hand mode prototype, milestone M0: the camera, the tracked hands, and whether you are holding the cube. Development builds only.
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
      <label className="hands-mirror">
        <input type="checkbox" checked={mirrored} onChange={(event) => setMirrored(event.target.checked)} /> Show the picture mirrored, like a mirror
      </label>

      {phase === 'starting' && <p className="muted" role="status">Starting the camera and loading the hand tracker…</p>}
      {problem && (
        <p className="notice" role="alert">
          {problem}
        </p>
      )}

      <div className={`hands-stage${mirrored ? ' mirrored' : ''}${running ? ' live' : ''}`}>
        <video ref={videoRef} muted playsInline />
        <canvas ref={canvasRef} />
        {!running && <p className="hands-stage-empty">The camera is off.</p>}
      </div>

      <div className={`hands-hold ${holding ? 'holding' : 'not-holding'}`} role="status" data-stat="holding">
        {!running ? 'Camera off' : holding ? 'Holding' : `Not holding: ${readout?.clutch.reason ?? '…'}`}
      </div>

      <dl className="hands-readout">
        <div>
          <dt>Camera</dt>
          <dd data-stat="camera">{readout ? `${readout.resolution}, ${readout.cameraFps === null ? '–' : fixed(readout.cameraFps)} frames/s` : '–'}</dd>
        </div>
        <div>
          <dt>Frames tracked</dt>
          <dd data-stat="tracked-fps">{readout ? `${fixed(readout.trackedFps)} /s` : '–'}</dd>
        </div>
        <div>
          <dt>Tracking time per frame</dt>
          <dd data-stat="track-ms">{readout ? `${fixed(readout.trackMs.mean)} ms on average, ${fixed(readout.trackMs.max)} ms at most (last second)` : '–'}</dd>
        </div>
        <div>
          <dt>Tracker</dt>
          <dd data-stat="tracker">
            {loaded ? `runs on the ${loaded.delegate === 'GPU' ? 'graphics card' : 'processor'}; ready ${fixed(loaded.totalMs / 1000, 2)} s after the click (runtime and model ${fixed(loaded.runtimeAndModelMs / 1000, 2)} s)` : 'not loaded yet'}
          </dd>
        </div>
        <div>
          <dt>Hands</dt>
          <dd data-stat="hands">{readout?.hands ?? '–'}</dd>
        </div>
        <div>
          <dt>Palms facing each other</dt>
          <dd data-stat="facing">{readout?.measure ? `${fixed(readout.measure.facing, 2)} (needs ${limits.minFacing} or more; 1 is exactly opposite)` : '–'}</dd>
        </div>
        <div>
          <dt>Palms pointing at the other hand</dt>
          <dd data-stat="toward">{readout?.measure ? `${fixed(readout.measure.toward, 2)} (needs ${limits.minToward} or more)` : '–'}</dd>
        </div>
        <div>
          <dt>Gap between palms</dt>
          <dd data-stat="gap">{readout?.measure ? `${fixed(readout.measure.gap, 2)} hand lengths (needs ${limits.minGap} to ${limits.maxGap})` : '–'}</dd>
        </div>
      </dl>
    </div>
  );
}
