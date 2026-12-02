/**
 * The hand tracker: Google MediaPipe's Hand Landmarker, run in this browser.
 *
 * Its WebAssembly runtime and its model are files of this app (the `?url`
 * imports below), fetched from the site itself, never from a third party. The
 * bundler copies them into a build only when hand mode is in it.
 */
import { HandLandmarker } from '@mediapipe/tasks-vision';
import wasmLoaderUrl from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import wasmBinaryUrl from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';
import modelUrl from './assets/hand_landmarker.task?url';
import { TRACKER } from './config';
import { toHandsFrame } from './frames';
import type { HandsFrame } from './types';

export interface Tracker {
  /** Whether the graphics card or the processor runs the model. */
  readonly delegate: 'GPU' | 'CPU';
  /** Milliseconds from asking for the tracker to having it: fetching and starting the runtime and the model. */
  readonly loadMs: number;
  /** The tracker's skeleton: which landmarks are joined by a bone. */
  readonly bones: readonly (readonly [number, number])[];
  /** Track one video frame. `ms` is how long tracking took. */
  track(video: HTMLVideoElement, t: number): { readonly frame: HandsFrame; readonly ms: number };
  close(): void;
}

export async function createTracker(settings = TRACKER): Promise<Tracker> {
  const started = performance.now();
  const fileset = { wasmLoaderPath: wasmLoaderUrl, wasmBinaryPath: wasmBinaryUrl };
  const make = (delegate: 'GPU' | 'CPU') =>
    HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: modelUrl, delegate },
      runningMode: 'VIDEO',
      numHands: settings.numHands,
      minHandDetectionConfidence: settings.minHandDetectionConfidence,
      minHandPresenceConfidence: settings.minHandPresenceConfidence,
      minTrackingConfidence: settings.minTrackingConfidence,
    });

  let delegate = settings.delegate;
  let landmarker: HandLandmarker;
  try {
    landmarker = await make(delegate);
  } catch (error) {
    if (delegate === 'CPU') throw error;
    // No usable graphics card (or WebGL2): the processor can still do it, more slowly.
    delegate = 'CPU';
    landmarker = await make(delegate);
  }
  const loadMs = performance.now() - started;

  let last = -Infinity;
  return {
    delegate,
    loadMs,
    bones: HandLandmarker.HAND_CONNECTIONS.map(({ start, end }) => [start, end] as const),
    track(video, t) {
      // The tracker needs every timestamp to be later than the one before.
      const stamp = t > last ? t : last + 0.001;
      last = stamp;
      const before = performance.now();
      const result = landmarker.detectForVideo(video, stamp);
      const ms = performance.now() - before;
      return { frame: toHandsFrame(result, stamp, video.videoWidth, video.videoHeight), ms };
    },
    close: () => landmarker.close(),
  };
}
