/**
 * The page's side of the tracker worker (tracker.worker.ts): start it, hand it
 * one camera frame at a time, get the hands back.
 *
 * While a frame is being tracked, newer camera frames are skipped, not queued,
 * so the hands that come back are always those of a recent frame.
 */
import type { FromTracker, ToTracker, TrackerImage, TrackerInfo } from './trackerProtocol';
import type { HandsFrame } from './types';

export interface TrackedFrame {
  readonly frame: HandsFrame;
  /** How long tracking took, in the worker. */
  readonly trackMs: number;
  /** From handing the frame over to having its hands back: tracking, plus the trip to the worker and back. */
  readonly roundTripMs: number;
}

export interface TrackerClient extends TrackerInfo {
  /** True while a frame is being tracked. */
  readonly busy: boolean;
  /**
   * Hand the video's current frame to the tracker. Returns null, doing nothing,
   * while another frame is being tracked or once the tracker is closed. Rejects
   * if this frame could not be tracked, or if the worker stopped.
   */
  track(video: HTMLVideoElement, t: number): Promise<TrackedFrame> | null;
  /** Stop the worker. A frame still being tracked is never answered. */
  close(): void;
}

/** The part of a Worker the client uses: a real one, or a stand-in in tests. */
export type TrackerWorker = Pick<Worker, 'postMessage' | 'onmessage' | 'onerror' | 'terminate'>;

/** Take the video's current frame, to hand it over. */
export type GrabFrame = (video: HTMLVideoElement) => TrackerImage | Promise<TrackerImage>;

/** A frame handed over and not answered yet. */
interface Pending {
  resolve(result: TrackedFrame): void;
  reject(error: Error): void;
  /** When it was handed over. */
  readonly handedOver: number;
}

const asError = (error: unknown) => (error instanceof Error ? error : new Error(String(error)));

/**
 * The client for a worker that has just been started. Resolves when the
 * worker's tracker is ready; rejects if it cannot be loaded.
 */
export function connectTracker(worker: TrackerWorker, grab: GrabFrame, now: () => number = () => performance.now()): Promise<TrackerClient> {
  return new Promise<TrackerClient>((resolveStart, rejectStart) => {
    let ready = false;
    let closed = false;
    let pending: Pending | null = null;

    const close = () => {
      closed = true;
      pending = null;
      worker.terminate();
    };

    worker.onmessage = (event: MessageEvent<FromTracker>) => {
      const message = event.data;
      if (message.type === 'ready') {
        ready = true;
        const { delegate, loadMs, bones } = message;
        resolveStart({
          delegate,
          loadMs,
          bones,
          get busy() {
            return pending !== null;
          },
          track(video, t) {
            if (closed || pending) return null;
            let settle!: Pick<Pending, 'resolve' | 'reject'>;
            const result = new Promise<TrackedFrame>((resolve, reject) => {
              settle = { resolve, reject };
            });
            const current: Pending = { ...settle, handedOver: now() };
            pending = current;
            const handOver = async () => {
              const image = await grab(video);
              if (pending !== current) {
                // Closed while the frame was being taken.
                image.close();
                return;
              }
              const frame: ToTracker = { type: 'frame', image, t, width: video.videoWidth, height: video.videoHeight };
              worker.postMessage(frame, [image]);
            };
            handOver().catch((error: unknown) => {
              if (pending !== current) return;
              pending = null;
              current.reject(asError(error));
            });
            return result;
          },
          close,
        });
      } else if (message.type === 'failed') {
        close();
        rejectStart(new Error(message.message));
      } else {
        const answered = pending;
        pending = null;
        if (message.type === 'tracked') answered?.resolve({ frame: message.frame, trackMs: message.ms, roundTripMs: now() - answered.handedOver });
        else answered?.reject(new Error(message.message));
      }
    };

    worker.onerror = (event: ErrorEvent) => {
      // The worker itself broke (or its script could not be loaded): nothing more will come from it.
      const error = new Error(event.message ? `The hand tracker stopped: ${event.message}` : 'The hand tracker stopped.');
      const answered = pending;
      close();
      if (!ready) rejectStart(error);
      answered?.reject(error);
    };
  });
}

/**
 * Take the video's current frame. A VideoFrame refers to the camera's own
 * frame without copying it; a browser without VideoFrame makes a copy.
 */
export const grabFrame: GrabFrame = (video) => (typeof VideoFrame === 'function' ? new VideoFrame(video) : createImageBitmap(video));

/** Start the tracker in its own thread. Resolves when it is ready. */
export function startTracker(): Promise<TrackerClient> {
  const worker = new Worker(new URL('./tracker.worker.ts', import.meta.url), { type: 'module' });
  return connectTracker(worker, grabFrame);
}
