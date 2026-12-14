/**
 * The hand tracker's own thread. Tracking two hands takes about as long as a
 * camera frame lasts; here it never holds up the page, which stays free to draw
 * the cube and answer the user.
 *
 * The tracker starts loading as soon as the worker starts, and says "ready" or
 * "failed". After that, each frame the page hands over is tracked and closed,
 * and its hands are sent back. Frames are images in memory only: nothing is
 * kept or sent anywhere else.
 */
import { createTracker, type Tracker } from './tracker';
import type { FromTracker, ToTracker } from './trackerProtocol';

interface WorkerScope {
  onmessage: ((event: MessageEvent<ToTracker>) => void) | null;
  postMessage(message: FromTracker): void;
}
const scope = self as unknown as WorkerScope;
const describe = (error: unknown) => (error instanceof Error ? error.message : String(error));

let tracker: Tracker | null = null;

createTracker().then(
  (made) => {
    tracker = made;
    scope.postMessage({ type: 'ready', delegate: made.delegate, loadMs: made.loadMs, bones: made.bones });
  },
  (error: unknown) => scope.postMessage({ type: 'failed', message: describe(error) }),
);

scope.onmessage = (event) => {
  const { image, t, width, height } = event.data;
  try {
    if (!tracker) throw new Error('The hand tracker is not ready yet.');
    const { frame, ms } = tracker.track(image, t, width, height);
    scope.postMessage({ type: 'tracked', frame, ms });
  } catch (error) {
    scope.postMessage({ type: 'trackFailed', message: describe(error) });
  } finally {
    image.close();
  }
};
