/** The messages between the page and the tracker worker (tracker.worker.ts). */
import type { HandsFrame } from './types';

/** A video frame handed to the worker. It is transferred, not copied, and the worker closes it. */
export type TrackerImage = VideoFrame | ImageBitmap;

export interface TrackerInfo {
  /** Whether the graphics card or the processor runs the model. */
  readonly delegate: 'GPU' | 'CPU';
  /** Milliseconds the worker took to fetch and start the runtime and the model. */
  readonly loadMs: number;
  /** The tracker's skeleton: which landmarks are joined by a bone. */
  readonly bones: readonly (readonly [number, number])[];
}

export type ToTracker = { readonly type: 'frame'; readonly image: TrackerImage; readonly t: number; readonly width: number; readonly height: number };

export type FromTracker =
  | ({ readonly type: 'ready' } & TrackerInfo)
  | { readonly type: 'failed'; readonly message: string }
  | { readonly type: 'tracked'; readonly frame: HandsFrame; readonly ms: number }
  | { readonly type: 'trackFailed'; readonly message: string };
